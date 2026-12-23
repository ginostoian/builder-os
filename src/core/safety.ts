/**
 * Site safety paperwork: risk assessment and method statement (RAMS) and the construction phase plan (CPP)
 * that CDM 2015 asks for on every construction project, including work in someone's home.
 *
 * The library below is a starting point in plain English. It can't know the site: the person issuing a
 * document has to check it, change it and own it, and the screens say so.
 */
import { z } from "zod";
import { TEXT } from "./limits";
import { id, singleLine } from "./schemas";

export const SAFETY_KINDS = ["rams", "cpp"] as const;
export type SafetyKind = (typeof SAFETY_KINDS)[number];
export const SAFETY_LABEL: Record<SafetyKind, string> = { rams: "Risk assessment & method statement", cpp: "Construction phase plan" };
export const SAFETY_SHORT: Record<SafetyKind, string> = { rams: "RAMS", cpp: "Phase plan" };

const optionalText = (max: number) => z.string().max(max).transform((s) => s.replace(/\r\n?/g, "\n").trim());
const score = z.number().int().min(1).max(5);

export const MAX_HAZARDS = 60;

export const safetyContent = z.strictObject({
  v: z.literal(1),
  sections: z.array(z.strictObject({ key: z.string().regex(/^[a-z_]{1,40}$/), title: singleLine(TEXT.name), body: optionalText(6_000) })).max(20),
  hazards: z
    .array(
      z.strictObject({
        title: singleLine(TEXT.line),
        who: optionalText(TEXT.line),
        likelihood: score,
        severity: score,
        /** What's done about it, one per line. */
        controls: optionalText(4_000),
        residualLikelihood: score,
        residualSeverity: score,
      }),
    )
    .max(MAX_HAZARDS),
  /** How the work is done, in order. */
  steps: z.array(singleLine(1_000)).max(60),
  ppe: z.array(singleLine(TEXT.name)).max(30),
});
export type SafetyContent = z.output<typeof safetyContent>;
export type SafetyHazard = SafetyContent["hazards"][number];

/** A version the team reads and signs. Frozen when it's issued. */
export type SafetySnapshot = {
  v: 1;
  kind: SafetyKind;
  title: string;
  version: number;
  company: string;
  project: { name: string; siteAddress: string | null; client: string };
  issuedBy: string;
  content: SafetyContent;
};

export const safetyCreateInput = z.strictObject({
  projectId: id,
  kind: z.enum(SAFETY_KINDS),
  job: z.string().max(40),
  /** Start from one we wrote for another job instead of a template. */
  copyFrom: id.optional(),
});
export const safetySaveInput = z.strictObject({ documentId: id, title: singleLine(TEXT.name), content: safetyContent });

export const safetySignInput = z.strictObject({
  issueId: id,
  /** True when it's the phone's owner; false when someone else signs on their phone. */
  self: z.boolean(),
  fullName: singleLine(TEXT.name),
  company: singleLine(TEXT.name).optional(),
  agree: z.literal(true),
});

export type RiskBand = "low" | "medium" | "high";
export const riskScore = (likelihood: number, severity: number) => likelihood * severity;
export function riskBand(scoreValue: number): RiskBand {
  return scoreValue <= 5 ? "low" : scoreValue <= 12 ? "medium" : "high";
}

/** What still has to be filled in before a document can be issued. */
export function issueProblems(kind: SafetyKind, c: SafetyContent): string[] {
  const out: string[] = [];
  for (const s of c.sections) if (!s.body && REQUIRED[kind].includes(s.key)) out.push(`Fill in “${s.title}”.`);
  if (c.hazards.length === 0) out.push("Add at least one hazard.");
  const bare = c.hazards.filter((h) => !h.controls);
  if (bare.length) out.push(`Say what you're doing about: ${bare.map((h) => h.title.toLowerCase()).join(", ")}.`);
  const high = c.hazards.filter((h) => riskBand(riskScore(h.residualLikelihood, h.residualSeverity)) === "high");
  if (high.length) out.push(`Still high risk after your controls: ${high.map((h) => h.title.toLowerCase()).join(", ")}. Do more before anyone starts.`);
  if (kind === "rams" && c.steps.length === 0) out.push("Write the steps of the work.");
  return out;
}

/**
 * CDM 2015, regulation 6: a project is notifiable to HSE (form F10) if it's planned to last more than 30
 * working days with more than 20 workers on site at the same time at any point, or to take more than 500
 * person-days.
 */
export function needsF10(p: { workingDays: number; mostAtOnce: number; averageOnSite: number }): boolean {
  return (p.workingDays > 30 && p.mostAtOnce > 20) || p.workingDays * p.averageOnSite > 500;
}

// ── The library ──────────────────────────────────────────────────────────────

type LibraryHazard = SafetyHazard & { key: string };
const h = (key: string, title: string, who: string, before: [number, number], after: [number, number], controls: string[]): LibraryHazard => ({
  key,
  title,
  who,
  likelihood: before[0],
  severity: before[1],
  residualLikelihood: after[0],
  residualSeverity: after[1],
  controls: controls.join("\n"),
});

export const HAZARD_LIBRARY: LibraryHazard[] = [
  h("height", "Falls from ladders, steps and platforms", "Our team, subcontractors", [3, 5], [1, 5], [
    "Work from the ground where we can. Use a podium, platform or tower before a ladder.",
    "Ladders and steps only for short, light jobs (up to about 30 minutes in one place), on firm level ground and secured or footed.",
    "Check ladders, steps and platforms before use each day. Take damaged ones off site.",
    "Mobile towers put up, changed and inspected by someone trained, following the maker's instructions.",
    "No reaching over the side, and no work at height outside in high wind, ice or heavy rain.",
  ]),
  h("scaffold", "Working on scaffold and roof edges", "Our team, subcontractors, people below", [3, 5], [1, 5], [
    "Scaffold designed and put up by a competent scaffolder. Handover certificate kept on site.",
    "Inspected before first use, every 7 days, and after bad weather. Reports kept.",
    "Nobody except the scaffolder changes it. Guard rails and toe boards stay in place.",
    "Edge protection to all open edges. Fragile surfaces and rooflights covered or fenced, and marked.",
    "Nothing thrown down. Loose materials secured at the end of each day.",
  ]),
  h("falling", "Tools and materials falling on people below", "Our team, occupiers, the public", [3, 4], [1, 4], [
    "Keep people out of the area below with barriers and signs.",
    "Toe boards, brick guards or netting where materials are stacked at height.",
    "Hard hats worn wherever something could fall.",
    "Use a hoist or lower materials by hand. Rubbish goes down an enclosed chute into a covered skip.",
  ]),
  h("lifting", "Lifting and carrying", "Our team, subcontractors", [4, 3], [2, 3], [
    "Deliveries dropped as close to the work as possible.",
    "Two people, or a trolley, sack barrow or board lifter, for baths, boilers, plasterboard, doors and stoves.",
    "Routes cleared before moving anything. Loads split where they can be.",
    "Swap heavy tasks round so nobody does them all day.",
  ]),
  h("silica", "Silica and other construction dust", "Our team, occupiers", [4, 4], [2, 3], [
    "Buy or cut to size off site to avoid cutting where we can.",
    "Water suppression or on-tool extraction (M or H class) when cutting, chasing, drilling or sanding stone, brick, concrete, mortar or tile.",
    "FFP3 masks, face-fit tested for the person wearing them and clean shaven, on top of the above and not instead of it.",
    "Never dry sweep. Vacuum with an M or H class machine.",
    "Seal the work area with sheeting and keep others out while cutting.",
  ]),
  h("wood_dust", "Wood dust", "Our team", [3, 3], [2, 2], [
    "Extraction on saws, sanders and routers.",
    "FFP3 masks when sanding or cutting MDF and hardwood.",
    "Cut outside where we can. Vacuum up; don't dry sweep.",
  ]),
  h("asbestos", "Asbestos", "Our team, occupiers", [3, 5], [1, 5], [
    "Ask the client for the asbestos information they have before starting.",
    "In any building from before 2000, get a refurbishment and demolition survey of the areas we're going to disturb, and read it before work starts.",
    "Everyone who could come across it has had asbestos awareness training.",
    "If anyone finds something suspicious: stop, keep out, don't sweep or bag it, tell the site lead, and have it tested.",
    "Only a licensed contractor removes licensable asbestos.",
  ]),
  h("electricity", "Electric shock and hidden cables", "Our team, occupiers", [3, 5], [1, 5], [
    "Isolate, lock off and prove dead before working on or near any circuit. Electrical work by a competent electrician.",
    "Find cables with a detector before drilling, chasing or cutting. Assume every cable is live.",
    "110V or battery tools. RCD on anything running from the house supply.",
    "Check leads and tools before use. Damaged ones taken out of use. PAT testing in date.",
    "Temporary cables kept off the floor and out of the wet.",
  ]),
  h("gas", "Gas leaks and carbon monoxide", "Our team, occupiers, neighbours", [2, 5], [1, 5], [
    "All gas work by a Gas Safe registered engineer. Registration checked for that type of work.",
    "Find the gas pipe route and the emergency control valve before starting. Everyone shown where it is.",
    "Don't cover or block flues and air vents while people are using appliances.",
    "If anyone smells gas: turn it off at the meter, open windows, no switches or flames, get out and ring 0800 111 999.",
  ]),
  h("structure", "Collapse when removing walls or altering structure", "Our team, occupiers, neighbours", [2, 5], [1, 5], [
    "Structural engineer's design and building control in place before any structural work.",
    "Check what the wall carries. No wall comes down until the site lead says so.",
    "Props and needles to the engineer's design or the maker's load tables, on firm footings, checked daily.",
    "Follow the order of work in the method statement. Keep others out of the area and the floors above and below.",
    "Stop and ring the engineer if anything moves, cracks or isn't as drawn.",
  ]),
  h("demolition", "Strip-out and demolition", "Our team, occupiers", [3, 4], [1, 4], [
    "Services isolated and capped, and proved dead, before strip-out.",
    "Work from the top down. Don't undercut or leave anything standing unsupported.",
    "Clear waste as we go. Don't overload floors with rubble.",
    "Goggles, gloves, hard hat, boots and dust controls throughout.",
  ]),
  h("excavation", "Digging: collapse, buried services and falls in", "Our team, occupiers, neighbours", [3, 5], [1, 5], [
    "Get service plans, scan with a CAT and genny, mark out, and hand dig near services.",
    "No one goes into an unsupported trench that could collapse. Support it, batter it back or step it.",
    "Inspected by a competent person at the start of every shift, and after rain or a fall of ground.",
    "Spoil, machines and materials kept back from the edge. Proper ladder in and out.",
    "Fenced off, and covered overnight. Neighbouring walls and foundations checked first.",
  ]),
  h("machinery", "Diggers, dumpers and delivery vehicles", "Our team, the public", [2, 5], [1, 5], [
    "Drivers trained and authorised. Checks done before use.",
    "Keep people and machines apart. Someone in charge of reversing and deliveries.",
    "Hi-vis for everyone near moving vehicles.",
    "Keys out when nobody's on it.",
  ]),
  h("tools", "Power tools and flying debris", "Our team", [3, 4], [1, 4], [
    "Right tool, right blade, guards in place. Only used by people who know how.",
    "Eye protection, and no loose clothing, near rotating tools.",
    "Unplug or take the battery out before changing blades or clearing a jam.",
  ]),
  h("noise", "Noise and vibration", "Our team, neighbours", [3, 3], [2, 2], [
    "Quieter, lower-vibration tools where we can. Keep them sharp and serviced.",
    "Ear protection for breaking, grinding, sawing and nailing.",
    "Limit trigger time on breakers and grinders, and swap people round.",
    "Tell neighbours before loud work and stick to agreed hours.",
  ]),
  h("hot", "Hot works: soldering, torches and grinding sparks", "Our team, occupiers, neighbours", [3, 5], [1, 5], [
    "Use press-fit or other cold methods where we can. No torch-on roofing next to timber or voids.",
    "Clear or cover anything that burns, including the other side of the wall.",
    "Extinguisher within reach and heat mat in place.",
    "Stop at least an hour before leaving, and check the area for smouldering before going home.",
  ]),
  h("fire", "Fire and getting out", "Everyone on site", [2, 5], [1, 5], [
    "Exits kept clear all day. Everyone shown the way out and where to meet.",
    "Extinguishers on site. Working smoke alarms, or a way to raise the alarm.",
    "Rubbish cleared daily. Skips kept away from the building.",
    "No smoking inside. Chargers not left on overnight. Gas bottles stored outside, upright.",
  ]),
  h("coshh", "Cement, adhesives, solvents and other chemicals", "Our team, occupiers", [3, 3], [2, 2], [
    "Safety data sheets on site for what we're using, and followed.",
    "Waterproof gloves and long sleeves with wet cement, plaster and grout. Wash it off skin straight away.",
    "Windows open or extraction running with solvents, foams and resins. No naked flames.",
    "Lids on. Stored upright, away from children and food. Never decanted into drinks bottles.",
  ]),
  h("lead", "Lead paint", "Our team, occupiers, especially children", [3, 4], [1, 4], [
    "Assume paint in homes from before the 1960s has lead in it until it's tested.",
    "No dry sanding, burning off or blasting. Wet methods or chemical stripper.",
    "FFP3 masks and disposable overalls. Wash hands before eating, drinking or smoking.",
    "Seal the room off, clean up with an H class vacuum, and keep children and pregnant women away.",
  ]),
  h("slips", "Slips, trips and untidy areas", "Our team, occupiers, visitors", [4, 3], [2, 2], [
    "Tidy as we go and a proper clear-up at the end of each day.",
    "Leads, hoses and materials kept off walkways and stairs.",
    "Spills cleaned up straight away. Good lighting on stairs and in work areas.",
    "Holes and missing floorboards covered, fixed down and marked.",
  ]),
  h("occupied", "People living in the home while we work", "Occupiers, children, visitors, pets", [3, 4], [1, 4], [
    "Agree with the client which areas are ours, and separate them with doors, sheeting or barriers.",
    "Children and pets kept out of the work area at all times.",
    "Tools, blades and chemicals locked away or taken home. Nothing left plugged in.",
    "Walkways to bathroom, kitchen and front door left clean, lit and clear each night.",
    "Tell them before the water, power, gas or heating goes off.",
  ]),
  h("public", "The public, neighbours and the pavement", "The public, neighbours", [2, 4], [1, 4], [
    "Site fenced or locked when we're not there.",
    "Skips and scaffold on the road or pavement licensed, lit and guarded.",
    "Deliveries away from school run times where we can. Someone watching the pavement when unloading.",
  ]),
  h("alone", "Working alone", "Our team", [2, 4], [1, 4], [
    "No high-risk work alone: height, live services, structure, digging or confined spaces.",
    "Check in and out on the site app. Agree a time to ring the office.",
    "Phone charged and with signal, or stay near someone.",
  ]),
  h("legionella", "Old pipework and stagnant water", "Our team, occupiers", [2, 3], [1, 3], [
    "Flush systems that have been standing before use, without making spray.",
    "Remove dead legs where we find them.",
  ]),
];

const HAZARD = new Map(HAZARD_LIBRARY.map((x) => [x.key, x]));

type JobTemplate = { key: string; label: string; hazards: string[]; steps: string[]; description: string; equipment: string };

const EVERY_JOB = ["asbestos", "electricity", "lifting", "slips", "fire", "occupied"];

export const SAFETY_JOBS: JobTemplate[] = [
  {
    key: "bathroom",
    label: "Bathroom refit",
    description: "Strip out and refit of a bathroom, including plumbing, electrics, plastering and tiling.",
    equipment: "Hand tools, battery drills, tile cutter with water suppression, M class vacuum, steps.",
    hazards: ["silica", "tools", "coshh", "legionella"],
    steps: ["Protect floors, stairs and the route in. Agree with the client when the water will be off.", "Isolate water and electrics. Prove dead. Cap pipework.", "Strip out suite and tiles, bagging waste as we go. Dust controls running.", "First fix plumbing and electrics. Pressure test before closing up.", "Board, plaster and tank wet areas.", "Tile, grout and seal.", "Second fix. Test electrics and plumbing.", "Clean down, show the client how things work, and hand over certificates."],
  },
  {
    key: "kitchen",
    label: "Kitchen refit",
    description: "Strip out and refit of a kitchen, including plumbing, electrics, gas, plastering and units.",
    equipment: "Hand tools, battery drills, circular saw with extraction, worktop jig and router, M class vacuum, steps.",
    hazards: ["silica", "wood_dust", "gas", "tools", "coshh"],
    steps: ["Protect floors and the route in. Set up a temporary kitchen area with the client.", "Isolate water, electrics and gas. Prove dead. Gas capped by a Gas Safe engineer.", "Strip out units, worktops and tiles. Clear waste daily.", "First fix plumbing, electrics and gas. Test before closing up.", "Plaster and floor preparation.", "Fit units and worktops. Cut outside or with extraction.", "Second fix. Test electrics, gas and plumbing.", "Clean down and hand over certificates and manuals."],
  },
  {
    key: "extension",
    label: "Extension",
    description: "Single or two-storey extension: groundworks, foundations, structure, roof, services and finishes.",
    equipment: "Mini digger, dumper, scaffold, mixer, lifting gear for steels, props, hand and power tools.",
    hazards: ["excavation", "machinery", "structure", "scaffold", "height", "falling", "silica", "tools", "noise", "coshh", "public", "gas"],
    steps: ["Fence the site. Set up welfare, storage and the way in for deliveries.", "Service plans checked, CAT scan done, routes marked.", "Dig foundations, supporting the sides where needed. Building control inspection before pouring.", "Foundations, drainage and slab.", "Walls up to plate from scaffold. Scaffold inspected weekly.", "Roof structure and covering, with edge protection.", "Weathertight, then propping and knock-through to the engineer's design.", "First fix, insulation, plaster, second fix.", "Test and commission. Clean down and hand over."],
  },
  {
    key: "loft",
    label: "Loft conversion",
    description: "Loft conversion: steels and floor, dormer or rooflights, stairs, insulation, services and finishes.",
    equipment: "Scaffold, hoist, lifting gear for steels, props, nail gun, hand and power tools.",
    hazards: ["structure", "scaffold", "height", "falling", "silica", "wood_dust", "tools", "noise", "public"],
    steps: ["Scaffold up and handed over. Skip and hoist in place, area below fenced.", "Crawl boards down. Nobody steps between joists.", "Steels lifted in and fixed to the engineer's design.", "New floor in before the roof is opened up.", "Dormer or rooflights formed. Temporary roof or sheeting every night.", "Stairs in, with guarding to the opening from the moment it's cut.", "Insulation, first fix, boarding and plaster.", "Second fix, fire doors and alarms. Test, clean and hand over."],
  },
  {
    key: "roof",
    label: "Roofing",
    description: "Stripping and re-covering a pitched or flat roof, including leadwork and guttering.",
    equipment: "Scaffold with edge protection, hoist, roof ladders, slate and tile cutters with water suppression.",
    hazards: ["scaffold", "falling", "silica", "hot", "public", "tools"],
    steps: ["Scaffold and edge protection up and handed over. Area below fenced.", "Check for fragile areas and cables. Mark and cover them.", "Strip in sections no bigger than we can cover the same day.", "Repair timbers. Membrane and battens.", "Tile, slate or flat roof covering.", "Leadwork, flashings and guttering.", "Final check, scaffold cleared of materials and struck by the scaffolder."],
  },
  {
    key: "rewire",
    label: "Rewire or electrical work",
    description: "Full or part rewire including new consumer unit, testing and certification.",
    equipment: "Insulated hand tools, approved voltage indicator, lock-off kit, wall chaser with extraction, steps.",
    hazards: ["silica", "height", "tools", "alone"],
    steps: ["Agree power-off times with the client. Set up temporary supply.", "Isolate, lock off, tag and prove dead.", "Lift floors and chase walls with extraction running. Cover holes the same day.", "Run new cables and back boxes. Dead tests.", "Fit consumer unit and accessories.", "Test, energise and label.", "Issue certificate and notify building control where needed."],
  },
  {
    key: "decorating",
    label: "Plastering and decorating",
    description: "Making good, plastering and decorating.",
    equipment: "Podium steps or hop-ups, mixer, sanders with extraction, brushes and rollers.",
    hazards: ["height", "lead", "silica", "coshh"],
    steps: ["Clear and protect the room.", "Test old paint for lead where the house is old enough.", "Prepare surfaces with extraction or wet methods.", "Board, skim and leave to dry with ventilation.", "Mist coat, prime and paint.", "Clean down and remove waste."],
  },
  {
    key: "general",
    label: "Something else",
    description: "",
    equipment: "",
    hazards: ["height", "silica", "tools", "coshh"],
    steps: ["Set up: protect the area and agree access with the client.", "Isolate services where needed and prove dead.", "Carry out the work.", "Test, clean down and hand over."],
  },
];

const PPE = ["Safety boots", "Gloves suited to the task", "Eye protection", "Hard hat where something could fall or you could hit your head", "FFP3 mask when making dust (face-fit tested)", "Ear protection with loud tools", "Hi-vis near vehicles"];

const REQUIRED: Record<SafetyKind, string[]> = { rams: ["description", "emergency"], cpp: ["description", "people", "emergency", "welfare"] };
/** Sections that belong to one site: not carried over when a document is copied to another job. */
const SITE_ONLY = new Set(["description", "people", "dates", "emergency", "existing", "welfare"]);

type Seed = { company: string; client: string; lead: string | null; startOn: string | null; dueOn: string | null };

/** A new document, filled in as far as we honestly can. */
export function newSafetyContent(kind: SafetyKind, jobKey: string, seed: Seed): SafetyContent {
  const job = SAFETY_JOBS.find((j) => j.key === jobKey) ?? SAFETY_JOBS[SAFETY_JOBS.length - 1];
  const keys = [...new Set([...job.hazards, ...EVERY_JOB])];
  const hazards = keys.map((k) => {
    const { title, who, likelihood, severity, controls, residualLikelihood, residualSeverity } = HAZARD.get(k)!;
    return { title, who, likelihood, severity, controls, residualLikelihood, residualSeverity };
  });
  const s = (key: string, title: string, body = "") => ({ key, title, body });
  if (kind === "rams")
    return {
      v: 1,
      sections: [
        s("description", "The work", job.description),
        s("equipment", "Tools and equipment", job.equipment),
        s("competence", "Training and tickets", "Everyone is trained or experienced for the work they're doing. Cards and certificates are in date and kept by the office. Anyone new to site is shown round before they start."),
        s("emergency", "First aid and emergencies"),
      ],
      hazards,
      steps: job.steps,
      ppe: PPE,
    };
  return {
    v: 1,
    sections: [
      s("description", "The project", job.description),
      s("people", "Who's responsible", [`Client: ${seed.client}`, "Principal designer (if more than one contractor): ", `Principal contractor / contractor: ${seed.company}`, `Site lead: ${seed.lead ?? ""}`].join("\n")),
      s("dates", "Dates", [seed.startOn && `Start on site: ${seed.startOn}`, seed.dueOn && `Planned finish: ${seed.dueOn}`].filter(Boolean).join("\n")),
      s("existing", "What we know about the building", "Age of the building:\nAsbestos information or survey:\nWhere the gas, water and electricity turn off:\nParty walls and neighbours:"),
      s("management", "How we run the site", "The site lead is in charge of safety day to day. Trades are booked so they don't put each other at risk. Everyone reads and signs the risk assessment for their work before starting, and raises anything unsafe straight away. Anyone can stop the job."),
      s("rules", "Site rules", "Sign in and out.\nBoots on site, and the protective gear in the risk assessment.\nNo alcohol or drugs. No smoking inside.\nKeep exits, stairs and walkways clear.\nTidy up at the end of every day and lock up.\nReport every accident and near miss."),
      s("welfare", "Toilets, washing and breaks"),
      s("emergency", "First aid, fire and emergencies"),
    ],
    hazards,
    steps: [],
    ppe: PPE,
  };
}

/** Carry a document over to another job: keep the hazards and rules, start the site's own details again. */
export function copySafetyContent(kind: SafetyKind, from: SafetyContent, seed: Seed): SafetyContent {
  const fresh = new Map(newSafetyContent(kind, "general", seed).sections.map((x) => [x.key, x.body]));
  return { ...from, sections: from.sections.map((x) => (SITE_ONLY.has(x.key) ? { ...x, body: fresh.get(x.key) ?? "" } : x)) };
}

/** Hints shown under sections we can't fill in for them. */
export const SECTION_HINT: Record<string, string> = {
  description: "What you're doing, where, and roughly how long it takes.",
  emergency: "Who the first aider is, where the first aid kit is, the nearest A&E with its postcode, how the alarm is raised and where to meet.",
  welfare: "What everyone uses for a toilet, hot and cold water, and somewhere to eat and rest. If it's the client's bathroom, say they've agreed.",
  people: "In someone's own home, the client's legal duties pass to you. Name the principal designer if there's more than one contractor.",
  existing: "What you've been told, and what you've checked yourself.",
  competence: "Tickets this job needs, such as Gas Safe, IPAF, PASMA or asbestos awareness.",
};
