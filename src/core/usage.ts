/**
 * How companies use Builder OS, for the website owner's admin area: the areas of the app, what counts as
 * using a feature, where each company is in its life with us, and who needs attention. Pure, so it's tested
 * without a database.
 */
import type { CompanyBucket } from "./metrics";
import type { Feature } from "./plans";

// ── Areas of the app ─────────────────────────────────────────────────────────

type AreaDef = { label: string; feature?: Feature };
export const AREAS = {
  dashboard: { label: "Dashboard" },
  pipeline: { label: "Pipeline", feature: "pipeline" },
  quotes: { label: "Quotes" },
  library: { label: "Service library" },
  floor_plans: { label: "Floor plans", feature: "floor_plans" },
  takeoffs: { label: "Takeoffs", feature: "takeoffs" },
  variations: { label: "Variations", feature: "variations" },
  projects: { label: "Projects", feature: "projects" },
  contracts: { label: "Contracts", feature: "contracts" },
  products: { label: "Product catalogue" },
  safety: { label: "Safety", feature: "projects" },
  calendar: { label: "Calendar", feature: "calendar" },
  payments: { label: "Payments and invoices", feature: "invoicing" },
  purchases: { label: "Purchases", feature: "costs" },
  clients: { label: "Clients" },
  team: { label: "Team", feature: "team" },
  reports: { label: "Reports", feature: "reports" },
  billing: { label: "Plan and billing" },
  settings: { label: "Settings" },
  site_app: { label: "Site app", feature: "site_app" },
} as const satisfies Record<string, AreaDef>;
export type Area = keyof typeof AREAS;
export const AREA_IDS = Object.keys(AREAS) as Area[];
export const isArea = (v: unknown): v is Area => typeof v === "string" && Object.hasOwn(AREAS, v);
export const areaFeature = (a: Area): Feature | undefined => (AREAS[a] as AreaDef).feature;

const SEGMENT: Record<string, Area> = { "floor-plans": "floor_plans", invoices: "payments" };

/** Which part of the app a page is in: never which quote, client or job. Null for anything else. */
export function areaOf(pathname: string): Area | null {
  const [root, section, sub] = pathname.split("/").filter(Boolean);
  if (root === "m") return "site_app";
  if (root !== "app") return null;
  if (!section) return "dashboard";
  if (section === "settings") return sub === "billing" ? "billing" : "settings";
  const area = SEGMENT[section] ?? section;
  return isArea(area) && area !== "dashboard" && area !== "site_app" && area !== "billing" ? area : null;
}

// ── Features, from the records a company has made ────────────────────────────

/** Counted from real records by `app_platform_feature_use` (example data left out). */
export const USES = {
  client: "Clients added",
  service: "Library services",
  bundle: "Bundles",
  floor_plan: "Floor plans",
  kitchen: "Kitchens planned",
  takeoff: "Takeoffs",
  quote: "Quotes started",
  quote_sent: "Quotes sent",
  quote_viewed: "Quotes opened by clients",
  quote_accepted: "Quotes accepted",
  variation: "Variations",
  invoice: "Invoices",
  invoice_paid: "Invoices paid",
  project: "Projects",
  contract: "Contracts written",
  contract_sent: "Contracts sent",
  contract_signed: "Contracts signed",
  product: "Catalogue products",
  basket: "Catalogue baskets saved",
  diary: "Site diary entries",
  file: "Project files",
  snag: "Snags",
  handover: "Job sign-offs",
  safety: "Safety documents",
  check_in: "Site check-ins",
  worker: "Workers without a login",
  cost: "Costs and purchase orders",
  lead: "Leads",
  automation: "Email automations",
  survey: "Survey bookings",
  xero: "Xero connected",
  quickbooks: "QuickBooks connected",
} as const;
export type Use = keyof typeof USES;
export const USE_IDS = Object.keys(USES) as Use[];
export type UseRow = { orgId: string; use: Use; total: number; last30: number; firstAt: Date; lastAt: Date };

/** The path from signing up to being paid. Each step counts companies that got at least that far in records. */
export const JOURNEY: { id: Use; label: string }[] = [
  { id: "client", label: "Added a client" },
  { id: "quote", label: "Started a quote" },
  { id: "quote_sent", label: "Sent a quote" },
  { id: "quote_viewed", label: "Client opened it" },
  { id: "quote_accepted", label: "Client accepted" },
  { id: "invoice", label: "Raised an invoice" },
  { id: "invoice_paid", label: "Got paid" },
];

const DAY = 86_400_000;
export const daysBetween = (a: Date, b: Date) => (b.getTime() - a.getTime()) / DAY;

export function median(values: number[]): number | null {
  if (!values.length) return null;
  const s = [...values].sort((a, b) => a - b);
  const m = s.length >> 1;
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
}

export type UseIndex = Map<string, Map<Use, UseRow>>;
export function indexUses(rows: UseRow[]): UseIndex {
  const out: UseIndex = new Map();
  for (const r of rows) {
    const mine = out.get(r.orgId) ?? new Map<Use, UseRow>();
    mine.set(r.use, r);
    out.set(r.orgId, mine);
  }
  return out;
}

/** The step the most companies fell at: they did the one before, but not this. */
export function biggestDrop(steps: JourneyStep[]): { id: JourneyStep["id"]; lost: number } | null {
  let worst: { id: JourneyStep["id"]; lost: number } | null = null;
  for (let i = 1; i < steps.length; i++) {
    const lost = steps[i - 1].companies - steps[i].companies;
    if (lost > (worst?.lost ?? 0)) worst = { id: steps[i].id, lost };
  }
  return worst;
}

export type JourneyStep = { id: Use | "joined"; label: string; companies: number; share: number | null; medianDays: number | null };

/** How many of these companies reached each step, and the usual (median) days from joining to it. */
export function journey(companies: { id: string; createdAt: Date }[], uses: UseIndex): JourneyStep[] {
  const total = companies.length;
  return [
    { id: "joined", label: "Signed up", companies: total, share: total ? 1 : null, medianDays: null },
    ...JOURNEY.map((s) => {
      const days = companies.flatMap((c) => {
        const at = uses.get(c.id)?.get(s.id)?.firstAt;
        return at ? [Math.max(0, daysBetween(c.createdAt, at))] : [];
      });
      return { id: s.id, label: s.label, companies: days.length, share: total ? days.length / total : null, medianDays: median(days) };
    }),
  ];
}

// ── Where each company is ────────────────────────────────────────────────────

export const STAGES = {
  new: { label: "Just joined", hint: "Joined in the last 7 days, no quote sent yet" },
  stuck: { label: "No quote sent", hint: "Joined over 7 days ago and never sent a quote" },
  active: { label: "Active", hint: "Has sent a quote, and used it in the last 7 days" },
  slipping: { label: "Slipping", hint: "Has sent a quote, last used 8 to 30 days ago" },
  quiet: { label: "Gone quiet", hint: "Has sent a quote, not used for over 30 days" },
} as const;
export type Stage = keyof typeof STAGES;
export const STAGE_IDS = Object.keys(STAGES) as Stage[];

export function stageOf(c: { createdAt: Date; lastActiveAt: Date | null }, sentQuote: boolean, now: Date): Stage {
  if (!sentQuote) return daysBetween(c.createdAt, now) <= 7 ? "new" : "stuck";
  const idle = c.lastActiveAt ? daysBetween(c.lastActiveAt, now) : Infinity;
  return idle <= 7 ? "active" : idle <= 30 ? "slipping" : "quiet";
}

export type AttentionFacts = { id: string; name: string; bucket: CompanyBucket; stage: Stage; createdAt: Date; lastActiveAt: Date | null; trialEndsAt: Date | null; cancelAtPeriodEnd: boolean; mrrPence: number };
export type Attention = { companyId: string; name: string; urgency: 1 | 2 | 3; reason: string; action: string };

/** Who to get in touch with, most urgent first: one reason per company. */
export function needsAttention(companies: AttentionFacts[], shared: Map<string, string[]>, now: Date): Attention[] {
  const nameOf = new Map(companies.map((c) => [c.id, c.name]));
  const out: Attention[] = [];
  for (const c of companies) {
    const add = (urgency: Attention["urgency"], reason: string, action: string) => out.push({ companyId: c.id, name: c.name, urgency, reason, action });
    const idle = c.lastActiveAt ? Math.floor(daysBetween(c.lastActiveAt, now)) : null;
    const left = c.trialEndsAt ? Math.ceil(daysBetween(now, c.trialEndsAt)) : null;
    const paying = c.bucket === "paying" || c.bucket === "past_due";
    if (c.bucket === "past_due") add(1, "Their payment failed", "Ask them to update their card before they lose access");
    else if (paying && c.cancelAtPeriodEnd) add(1, "They've cancelled, and still have time left", "Ask what was missing");
    else if (paying && (idle === null || idle >= 14)) add(1, idle === null ? "Paying, but never seen using it" : `Paying, but not used for ${idle} days`, "Check in before they cancel");
    else if (c.bucket === "trial" && left !== null && left <= 4) {
      const when = left <= 1 ? "Trial ends within a day" : `Trial ends in ${left} days`;
      if (c.stage === "active") add(1, `${when}, and they're using it`, "Help them choose a plan");
      else add(2, `${when}, and they ${c.stage === "slipping" || c.stage === "quiet" ? "have stopped using it" : "haven't sent a quote"}`, "Offer to set it up with them");
    } else if ((shared.get(c.id)?.length ?? 0) > 0 && c.stage !== "active") {
      const other = shared.get(c.id)!.map((id) => nameOf.get(id)).filter(Boolean);
      if (other.length) add(3, `Same person is also in ${other.join(", ")}`, "It may be a duplicate made by accident at sign-up");
    } else if (c.stage === "stuck" && daysBetween(c.createdAt, now) <= 30) add(3, "Joined over a week ago and hasn't sent a quote", "Ask what's stopping them");
  }
  return out.sort((a, b) => a.urgency - b.urgency || a.name.localeCompare(b.name));
}

// ── Coming back ──────────────────────────────────────────────────────────────

export type CompanyWeek = { orgId: string; week: number; people: number };
export type Cohort = { month: string; companies: number; weeks: (number | null)[] };
export const COHORT_WEEKS = [1, 2, 3, 4, 8, 12] as const;

/**
 * Of the companies that joined each month, the share that used the app in week 1, 2, 3… after joining
 * (week 1 is days 7 to 13). Only companies that have had the whole week are counted; null if none have.
 */
export function cohorts(companies: { id: string; createdAt: Date }[], weeks: CompanyWeek[], months: string[], now: Date): Cohort[] {
  const active = new Set(weeks.map((w) => `${w.orgId}:${w.week}`));
  return months.map((month) => {
    const joined = companies.filter((c) => c.createdAt.toISOString().startsWith(month.slice(0, 7)));
    return {
      month,
      companies: joined.length,
      weeks: COHORT_WEEKS.map((w) => {
        const due = joined.filter((c) => daysBetween(c.createdAt, now) >= (w + 1) * 7);
        return due.length ? due.filter((c) => active.has(`${c.id}:${w}`)).length / due.length : null;
      }),
    };
  });
}
