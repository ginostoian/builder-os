/**
 * Every unit and appliance, in the sizes UK suppliers sell. To add one, add an entry: the palette, the plan, the wall
 * views, the 3D view and the parts list all read this. Never rename or remove an `id`: saved plans refer to it.
 */
import type { LayoutId } from "./fronts";

export const GROUPS = [
  { id: "base", label: "Base units" },
  { id: "corner", label: "Corner units" },
  { id: "wall", label: "Wall units" },
  { id: "tall", label: "Tall units" },
  { id: "housing", label: "Built-in appliances" },
  { id: "appliance", label: "Freestanding appliances" },
  { id: "extra", label: "Panels and extras" },
] as const;
export type GroupId = (typeof GROUPS)[number]["id"];

/**
 * How it stands. base: on legs with a worktop over it. tall: on legs, no worktop. wall: hung up. floor: on the floor,
 * no legs. under: on the floor with the worktop over it.
 */
export type Mount = "base" | "tall" | "wall" | "floor" | "under";

export type UnitType = {
  id: string;
  label: string;
  group: GroupId;
  mount: Mount;
  w: number;
  widths: number[];
  d: number;
  depths?: number[];
  h: number;
  heights?: number[];
  layout?: LayoutId;
  layouts?: LayoutId[];
  /** L: an L-shaped corner unit. blind: one end runs behind the next run of units. */
  corner?: "L" | "blind";
  /** What the appliance is, for the 3D model and the parts list. Built-in ones sit behind or in the doors. */
  appliance?: string;
  /** Has no doors or cabinet of its own. */
  bare?: boolean;
  /** Can hold a sink or hob in the worktop. */
  top?: string;
  keywords?: string;
};

/** Cabinet plus door. */
const BASE_D = 580;
const WALL_D = 320;
const BASE_W = [150, 200, 300, 400, 450, 500, 600, 700, 800, 900, 1_000, 1_200];
const DRAWER_W = [300, 400, 450, 500, 600, 700, 800, 900, 1_000, 1_200];
const WALL_H = [290, 360, 575, 720, 900];
const TALL_H = [1_250, 1_970, 2_150];
const DOORS: LayoutId[] = ["doors", "drawer-doors", "drawers-2", "drawers-3", "drawers-4", "drawers-5", "pullout", "open"];

export const UNITS: UnitType[] = [
  { id: "base-door", label: "Base unit with doors", group: "base", mount: "base", w: 600, widths: BASE_W, d: BASE_D, depths: [320, 480, BASE_D], h: 720, layout: "doors", layouts: DOORS, keywords: "cupboard cabinet highline" },
  { id: "base-drawerline", label: "Drawer over doors", group: "base", mount: "base", w: 600, widths: DRAWER_W, d: BASE_D, h: 720, layout: "drawer-doors", layouts: DOORS, keywords: "cupboard drawerline" },
  { id: "base-drawers", label: "Three drawers", group: "base", mount: "base", w: 600, widths: DRAWER_W, d: BASE_D, h: 720, layout: "drawers-3", layouts: DOORS, keywords: "cutlery chest" },
  { id: "base-pan", label: "Two pan drawers", group: "base", mount: "base", w: 800, widths: DRAWER_W, d: BASE_D, h: 720, layout: "drawers-2", layouts: DOORS, keywords: "deep pots" },
  { id: "base-sink", label: "Sink unit", group: "base", mount: "base", w: 600, widths: [500, 600, 700, 800, 900, 1_000, 1_200], d: BASE_D, h: 720, layout: "doors", layouts: ["doors", "drawer-doors", "drawers-2"], top: "sink-1", keywords: "tap basin" },
  { id: "base-belfast", label: "Belfast sink unit", group: "base", mount: "base", w: 600, widths: [600, 800], d: BASE_D, h: 720, layout: "belfast", layouts: ["belfast"], top: "sink-belfast", keywords: "butler farmhouse ceramic tap" },
  { id: "base-hob", label: "Hob unit with drawers", group: "base", mount: "base", w: 600, widths: [600, 800, 900, 1_000], d: BASE_D, h: 720, layout: "drawers-2", layouts: DOORS, top: "hob-induction", keywords: "cooker induction gas" },
  { id: "base-pullout", label: "Pull-out unit", group: "base", mount: "base", w: 300, widths: [150, 200, 300, 400], d: BASE_D, h: 720, layout: "pullout", layouts: ["pullout", "doors"], keywords: "spice basket narrow tray towel" },
  { id: "base-bin", label: "Pull-out bins", group: "base", mount: "base", w: 500, widths: [300, 400, 450, 500, 600], d: BASE_D, h: 720, layout: "pullout", layouts: ["pullout"], keywords: "rubbish recycling waste" },
  { id: "base-wine", label: "Wine rack", group: "base", mount: "base", w: 300, widths: [150, 200, 300], d: BASE_D, h: 720, layout: "wine", layouts: ["wine"], keywords: "bottle" },
  { id: "base-open", label: "Open shelves", group: "base", mount: "base", w: 300, widths: BASE_W, d: BASE_D, depths: [320, BASE_D], h: 720, layout: "open", layouts: ["open", "doors"], keywords: "end" },
  { id: "base-slim", label: "Slim base unit", group: "base", mount: "base", w: 600, widths: BASE_W.filter((w) => w >= 300), d: WALL_D, h: 720, layout: "doors", layouts: ["doors", "open"], keywords: "shallow reduced depth" },

  { id: "corner-l", label: "L-shaped corner", group: "corner", mount: "base", w: 900, widths: [900], d: 900, h: 720, corner: "L", layout: "corner", layouts: ["corner"], keywords: "carousel" },
  { id: "corner-blind", label: "Blind corner", group: "corner", mount: "base", w: 1_000, widths: [900, 950, 1_000, 1_100, 1_200], d: BASE_D, h: 720, corner: "blind", layout: "doors", layouts: ["doors", "drawer-doors"], keywords: "magic le mans pull out" },
  { id: "corner-wall-l", label: "L-shaped wall corner", group: "corner", mount: "wall", w: 620, widths: [620], d: 620, h: 720, heights: [575, 720, 900], corner: "L", layout: "corner", layouts: ["corner"] },
  { id: "corner-wall-blind", label: "Blind wall corner", group: "corner", mount: "wall", w: 700, widths: [600, 700, 800, 900], d: WALL_D, h: 720, heights: [575, 720, 900], corner: "blind", layout: "doors", layouts: ["doors"] },

  { id: "wall-door", label: "Wall unit", group: "wall", mount: "wall", w: 600, widths: [150, 200, 300, 400, 450, 500, 600, 700, 800, 900, 1_000], d: WALL_D, h: 720, heights: WALL_H, layout: "doors", layouts: ["doors", "lift", "open"], keywords: "cupboard cabinet" },
  { id: "wall-glass", label: "Glass wall unit", group: "wall", mount: "wall", w: 500, widths: [300, 400, 500, 600, 800, 1_000], d: WALL_D, h: 720, heights: WALL_H, layout: "doors", layouts: ["doors", "lift"], keywords: "glazed display" },
  { id: "wall-lift", label: "Lift-up wall unit", group: "wall", mount: "wall", w: 800, widths: [500, 600, 800, 900, 1_000], d: WALL_D, h: 360, heights: WALL_H, layout: "lift", layouts: ["lift", "doors", "open"], keywords: "top box bridging bifold" },
  { id: "wall-open", label: "Open wall unit", group: "wall", mount: "wall", w: 300, widths: [150, 200, 300, 400, 500, 600, 800, 900, 1_000], d: WALL_D, h: 720, heights: WALL_H, layout: "open", layouts: ["open"], keywords: "shelf shelves" },
  { id: "wall-hood", label: "Wall unit with extractor", group: "wall", mount: "wall", w: 600, widths: [600, 800, 900], d: WALL_D, h: 720, heights: [575, 720, 900], layout: "doors", layouts: ["doors", "lift"], appliance: "hood-built", keywords: "cooker hood integrated canopy" },
  { id: "wall-micro", label: "Wall unit with microwave", group: "wall", mount: "wall", w: 600, widths: [600], d: 380, h: 720, heights: [720, 900], layout: "micro", layouts: ["micro"], appliance: "microwave" },
  { id: "wall-boiler", label: "Boiler cupboard", group: "wall", mount: "wall", w: 600, widths: [500, 600], d: 480, h: 900, heights: [720, 900], layout: "doors", layouts: ["doors"], keywords: "combi" },
  { id: "wall-wine", label: "Wall wine rack", group: "wall", mount: "wall", w: 150, widths: [150, 300], d: WALL_D, h: 720, heights: [575, 720, 900], layout: "wine", layouts: ["wine"] },
  { id: "shelf", label: "Floating shelf", group: "wall", mount: "wall", w: 900, widths: [300, 600, 900, 1_200, 1_500, 1_800], d: 220, h: 36, bare: true, keywords: "open" },

  { id: "tall-larder", label: "Larder", group: "tall", mount: "tall", w: 600, widths: [300, 400, 500, 600, 800, 1_000], d: BASE_D, depths: [320, BASE_D], h: 2_150, heights: TALL_H, layout: "tall-doors", layouts: ["tall-doors", "tall-door-drawers", "doors", "tall-pullout"], keywords: "pantry cupboard tall" },
  { id: "tall-pullout", label: "Pull-out larder", group: "tall", mount: "tall", w: 300, widths: [300, 400, 500], d: BASE_D, h: 2_150, heights: TALL_H, layout: "tall-pullout", layouts: ["tall-pullout"], keywords: "pantry" },
  { id: "tall-broom", label: "Broom cupboard", group: "tall", mount: "tall", w: 500, widths: [300, 400, 500, 600], d: BASE_D, h: 2_150, heights: TALL_H, layout: "doors", layouts: ["doors", "tall-doors"], keywords: "utility hoover ironing" },
  { id: "tall-pantry", label: "Double pantry", group: "tall", mount: "tall", w: 1_000, widths: [800, 1_000, 1_200], d: BASE_D, h: 2_150, heights: TALL_H, layout: "tall-door-drawers", layouts: ["tall-door-drawers", "tall-doors"], keywords: "larder breakfast dresser" },

  { id: "oven-single", label: "Single oven in a tall unit", group: "housing", mount: "tall", w: 600, widths: [600], d: BASE_D, h: 2_150, heights: [1_250, 1_970, 2_150], layout: "tall-oven", layouts: ["tall-oven"], appliance: "oven" },
  { id: "oven-double", label: "Oven and microwave tower", group: "housing", mount: "tall", w: 600, widths: [600], d: BASE_D, h: 2_150, heights: [1_970, 2_150], layout: "tall-oven-micro", layouts: ["tall-oven-micro"], appliance: "oven+microwave", keywords: "double compact combi" },
  { id: "oven-under", label: "Oven under the hob", group: "housing", mount: "base", w: 600, widths: [600], d: BASE_D, h: 720, layout: "oven-under", layouts: ["oven-under"], appliance: "oven", top: "hob-induction", keywords: "cooker single" },
  { id: "fridge-tall", label: "Built-in fridge freezer", group: "housing", mount: "tall", w: 600, widths: [600], d: BASE_D, h: 2_150, heights: [1_970, 2_150], layout: "tall-fridge", layouts: ["tall-fridge"], appliance: "fridge-freezer", keywords: "integrated" },
  { id: "dishwasher-built", label: "Built-in dishwasher", group: "housing", mount: "base", w: 600, widths: [450, 600], d: BASE_D, h: 720, layout: "door-one", layouts: ["door-one"], appliance: "dishwasher", keywords: "integrated" },
  { id: "washer-built", label: "Built-in washing machine", group: "housing", mount: "base", w: 600, widths: [600], d: BASE_D, h: 720, layout: "door-one", layouts: ["door-one"], appliance: "washing machine", keywords: "integrated laundry" },
  { id: "fridge-under", label: "Built-in undercounter fridge", group: "housing", mount: "base", w: 600, widths: [600], d: BASE_D, h: 720, layout: "door-one", layouts: ["door-one"], appliance: "undercounter fridge", keywords: "integrated freezer" },
  { id: "wine-cooler", label: "Wine cooler", group: "housing", mount: "base", w: 300, widths: [150, 300, 600], d: BASE_D, h: 720, bare: true, appliance: "wine cooler" },

  { id: "range", label: "Range cooker", group: "appliance", mount: "floor", w: 900, widths: [600, 900, 1_000, 1_100], d: 600, h: 910, bare: true, appliance: "range cooker", keywords: "oven hob stove" },
  { id: "fridge-free", label: "Fridge freezer", group: "appliance", mount: "floor", w: 600, widths: [550, 600, 700], d: 660, h: 1_860, bare: true, appliance: "fridge freezer" },
  { id: "fridge-us", label: "American fridge freezer", group: "appliance", mount: "floor", w: 910, widths: [830, 910], d: 720, h: 1_780, bare: true, appliance: "American fridge freezer", keywords: "side by side" },
  { id: "washer", label: "Washing machine", group: "appliance", mount: "under", w: 600, widths: [600], d: 600, h: 850, bare: true, appliance: "washing machine", keywords: "laundry" },
  { id: "dryer", label: "Tumble dryer", group: "appliance", mount: "under", w: 600, widths: [600], d: 600, h: 850, bare: true, appliance: "tumble dryer", keywords: "laundry" },
  { id: "dishwasher", label: "Dishwasher", group: "appliance", mount: "under", w: 600, widths: [450, 600], d: 600, h: 850, bare: true, appliance: "dishwasher" },
  { id: "hood", label: "Chimney extractor", group: "appliance", mount: "wall", w: 600, widths: [600, 700, 900, 1_000, 1_100], d: 500, h: 800, heights: [600, 800, 1_000], bare: true, appliance: "chimney extractor", keywords: "cooker hood" },
  { id: "hood-island", label: "Ceiling extractor", group: "appliance", mount: "wall", w: 900, widths: [900, 1_200], d: 500, h: 120, bare: true, appliance: "ceiling extractor", keywords: "cooker hood island" },

  { id: "filler", label: "Filler", group: "extra", mount: "base", w: 50, widths: [20, 50, 100], d: BASE_D, h: 720, layout: "fill", layouts: ["fill"], keywords: "gap scribe" },
  { id: "filler-wall", label: "Wall filler", group: "extra", mount: "wall", w: 50, widths: [20, 50, 100], d: WALL_D, h: 720, heights: WALL_H, layout: "fill", layouts: ["fill"], keywords: "gap scribe" },
  { id: "filler-tall", label: "Tall filler", group: "extra", mount: "tall", w: 50, widths: [20, 50, 100], d: BASE_D, h: 2_150, heights: TALL_H, layout: "fill", layouts: ["fill"], keywords: "gap scribe" },
  { id: "panel-tall", label: "Tall end panel", group: "extra", mount: "floor", w: 20, widths: [20], d: 650, h: 2_300, heights: [2_120, 2_300, 2_400], layout: "panel", keywords: "side decor" },
  { id: "panel-base", label: "Worktop end panel", group: "extra", mount: "under", w: 20, widths: [20, 40], d: 600, h: 870, layout: "panel", keywords: "side decor support waterfall" },
  { id: "worktop-gap", label: "Worktop over a gap", group: "extra", mount: "under", w: 600, widths: [300, 450, 600, 900, 1_200], d: BASE_D, h: 870, bare: true, keywords: "breakfast bar desk space" },
  { id: "stool", label: "Bar stool", group: "extra", mount: "floor", w: 420, widths: [420], d: 420, h: 680, bare: true, keywords: "seat breakfast" },
];

const byId = new Map(UNITS.map((u) => [u.id, u]));
/** Plans saved by a newer version may hold units this one doesn't know: show them as a plain base unit. */
export const unitType = (id: string): UnitType => byId.get(id) ?? { id, label: "Unit", group: "extra", mount: "base", w: 600, widths: [600], d: BASE_D, h: 720, layout: "fill" };
export const knownUnit = (id: string) => byId.has(id);

/** What can go in the worktop over a base unit. `w` is the smallest unit it fits. */
export const TOPS = [
  { id: "sink-1", label: "Single bowl sink", kind: "sink", w: 500 },
  { id: "sink-15", label: "One and a half bowl sink", kind: "sink", w: 600 },
  { id: "sink-2", label: "Double bowl sink", kind: "sink", w: 800 },
  { id: "sink-drainer", label: "Sink with drainer", kind: "sink", w: 1_000 },
  { id: "sink-belfast", label: "Belfast sink", kind: "sink", w: 600 },
  { id: "hob-induction", label: "Induction hob, 600 mm", kind: "hob", w: 600 },
  { id: "hob-induction-wide", label: "Induction hob, 800 mm", kind: "hob", w: 800 },
  { id: "hob-venting", label: "Venting induction hob, 800 mm", kind: "hob", w: 800 },
  { id: "hob-gas", label: "Gas hob, 600 mm", kind: "hob", w: 600 },
  { id: "hob-gas-wide", label: "Gas hob, 750 mm", kind: "hob", w: 800 },
] as const;
export type TopId = (typeof TOPS)[number]["id"];
export const topType = (id: string | undefined) => TOPS.find((t) => t.id === id);

export const TAPS = [
  { id: "swan", label: "Swan neck tap" },
  { id: "square", label: "Square tap" },
  { id: "bridge", label: "Bridge tap" },
  { id: "spray", label: "Pull-out spray tap" },
  { id: "boiling", label: "Boiling water tap" },
] as const;

/** What's behind the doors. */
export const INSIDES = [
  { id: "shelves", label: "Shelves" },
  { id: "drawers", label: "Internal drawers" },
  { id: "racks", label: "Pull-out racks" },
  { id: "bins", label: "Bins" },
  { id: "carousel", label: "Turning shelves" },
  { id: "empty", label: "Nothing" },
] as const;

export function searchUnits(query: string): UnitType[] {
  const words = query.toLowerCase().split(/\s+/).filter(Boolean);
  return UNITS.filter((u) => {
    const t = `${u.label} ${GROUPS.find((g) => g.id === u.group)!.label} ${u.keywords ?? ""}`.toLowerCase();
    return words.every((w) => t.includes(w));
  });
}
