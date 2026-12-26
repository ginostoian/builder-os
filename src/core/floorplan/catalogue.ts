/**
 * Everything that can go on a plan. To add something, add an entry: the palette, the canvas, thumbnails and
 * print all read this list. Never change or remove an `id`, because saved plans refer to it.
 *
 * Items are drawn around their own centre, with the back (the side that goes against a wall) at the top.
 */
import { box, line, oval, shape, type Shape } from "./shapes";

export const CATEGORIES = [
  { id: "doors", label: "Doors" },
  { id: "windows", label: "Windows" },
  { id: "bathroom", label: "Bathroom" },
  { id: "kitchen", label: "Kitchen" },
  { id: "living", label: "Living" },
  { id: "bedroom", label: "Bedroom" },
  { id: "building", label: "Building" },
] as const;
export type CategoryId = (typeof CATEGORIES)[number]["id"];

type Base = { id: string; label: string; category: CategoryId; keywords?: string };
/** Goes in a wall. Drawn along the wall: x from -w/2 to w/2, y across its thickness t. */
export type OpeningType = Base & { in: "wall"; w: number; draw: (w: number, t: number) => Shape[] };
/** Stands on the floor. `back` items turn to face away from the nearest wall. */
export type ItemType = Base & { in: "room"; w: number; d: number; back?: boolean; draw: (w: number, d: number) => Shape[] };

// ── Doors and windows ────────────────────────────────────────────────────────

/** One door leaf, hinged at `x`, opening down the page. `way` is 1 if it closes towards the right. */
const leaf = (x: number, w: number, t: number, way: 1 | -1): Shape[] => [
  { k: "rect", x: way === 1 ? x : x - 40, y: t / 2, w: 40, h: w, fill: "paper", stroke: "line", width: 12 },
  { k: "arc", x, y: t / 2, r: w, from: way === 1 ? 0 : 90, to: way === 1 ? 90 : 180, stroke: "soft", width: 10 },
];
const jambs = (w: number, t: number): Shape[] => [line([[-w / 2, -t / 2], [-w / 2, t / 2]]), line([[w / 2, -t / 2], [w / 2, t / 2]])];
const panes = (w: number, t: number, count: number): Shape[] => [
  box(-w / 2, -t / 2, w, t, 0, "line"),
  line([[-w / 2, 0], [w / 2, 0]]),
  ...Array.from({ length: count - 1 }, (_, i) => line([[-w / 2 + (w * (i + 1)) / count, -t / 2], [-w / 2 + (w * (i + 1)) / count, t / 2]])),
];
const zigzag = (w: number, t: number, from: number, way: 1 | -1, folds: number): Shape => {
  const step = w / folds / 2;
  return line(Array.from({ length: folds + 1 }, (_, i) => [from + way * step * i * 0.9, t / 2 + (i % 2 ? step * 1.7 : 0)] as [number, number]));
};

export const OPENINGS: OpeningType[] = [
  { id: "door", label: "Door", category: "doors", in: "wall", w: 838, draw: (w, t) => [...jambs(w, t), ...leaf(-w / 2, w, t, 1)] },
  { id: "door-front", label: "Front door", category: "doors", in: "wall", w: 940, keywords: "external entrance", draw: (w, t) => [...jambs(w, t), line([[-w / 2, -t / 2], [w / 2, -t / 2]]), ...leaf(-w / 2, w, t, 1)] },
  { id: "door-double", label: "Double doors", category: "doors", in: "wall", w: 1500, keywords: "french pair", draw: (w, t) => [...jambs(w, t), ...leaf(-w / 2, w / 2, t, 1), ...leaf(w / 2, w / 2, t, -1)] },
  { id: "door-pocket", label: "Pocket door", category: "doors", in: "wall", w: 838, keywords: "sliding hidden", draw: (w, t) => [...jambs(w, t), box(-w / 2 - w * 0.55, -20, w * 1.1, 40, 0, "dash")] },
  { id: "door-sliding", label: "Sliding doors", category: "doors", in: "wall", w: 2400, keywords: "patio garden", draw: (w, t) => [...jambs(w, t), box(-w / 2, -t / 4, w * 0.54, t / 4, 0, "line"), box(-w * 0.04, 0, w * 0.54, t / 4, 0, "line")] },
  { id: "door-bifold", label: "Bifold doors", category: "doors", in: "wall", w: 3000, keywords: "folding patio garden", draw: (w, t) => [...jambs(w, t), line([[-w / 2, t / 2], [w / 2, t / 2]], "soft"), zigzag(w, t, -w / 2, 1, 6)] },
  { id: "door-garage", label: "Garage door", category: "doors", in: "wall", w: 2400, draw: (w, t) => [...jambs(w, t), box(-w / 2, -30, w, 60, 0, "dash")] },
  { id: "opening", label: "Open doorway", category: "doors", in: "wall", w: 1000, keywords: "arch gap", draw: (w, t) => [...jambs(w, t), line([[-w / 2, -t / 2], [w / 2, -t / 2]], "dash"), line([[-w / 2, t / 2], [w / 2, t / 2]], "dash")] },
  { id: "window", label: "Window", category: "windows", in: "wall", w: 1200, draw: (w, t) => panes(w, t, 1) },
  { id: "window-double", label: "Two-pane window", category: "windows", in: "wall", w: 1800, draw: (w, t) => panes(w, t, 2) },
  { id: "window-triple", label: "Three-pane window", category: "windows", in: "wall", w: 2400, draw: (w, t) => panes(w, t, 3) },
  { id: "window-bay", label: "Bay window", category: "windows", in: "wall", w: 2400, draw: (w, t) => [...jambs(w, t), shape([[-w / 2, -t / 2], [-w / 2 + 500, -t / 2 - 600], [w / 2 - 500, -t / 2 - 600], [w / 2, -t / 2]], "line"), shape([[-w / 2 + 110, -t / 2], [-w / 2 + 545, -t / 2 - 510], [w / 2 - 545, -t / 2 - 510], [w / 2 - 110, -t / 2]], "line")] },
];

// ── Items ────────────────────────────────────────────────────────────────────

const L = (w: number) => -w / 2;
const unitBox = (w: number, d: number): Shape[] => [box(L(w), L(d), w, d)];
const front = (w: number, d: number): Shape => line([[L(w), d / 2 - 40], [w / 2, d / 2 - 40]], "soft");
const pillow = (x: number, y: number, w: number): Shape => box(x, y, w, 340, 70, "line");
const bed = (pillows: 1 | 2) => (w: number, d: number): Shape[] => [
  box(L(w), L(d), w, d, 40),
  ...(pillows === 1 ? [pillow(-w * 0.35, L(d) + 90, w * 0.7)] : [pillow(L(w) + w * 0.06, L(d) + 90, w * 0.41), pillow(w * 0.03, L(d) + 90, w * 0.41)]),
  line([[L(w), L(d) + 560], [w / 2, L(d) + 560]]),
  line([[L(w), L(d) + 760], [w / 2, L(d) + 560]], "soft"),
];
const sofa = (seats: number) => (w: number, d: number): Shape[] => {
  const arm = 180;
  const back = 220;
  const seat = (w - arm * 2) / seats;
  return [box(L(w), L(d), w, d, 90), ...Array.from({ length: seats }, (_, i) => box(L(w) + arm + seat * i, L(d) + back, seat, d - back - 30, 50, "line"))];
};
const seatAt = (x: number, y: number): Shape => box(x - 210, y - 210, 420, 420, 90);
const table = (along: number) => (w: number, d: number): Shape[] => [
  ...Array.from({ length: along }, (_, i) => L(w) + (w * (i + 0.5)) / along).flatMap((x) => [seatAt(x, L(d) + 130), seatAt(x, d / 2 - 130)]),
  box(L(w), L(d) + 260, w, d - 520, 30),
];
const swirl = (r: number, y = 0): Shape[] => [oval(0, y, r), oval(0, y, r * 0.22)];
const appliance = (w: number, d: number): Shape[] => [box(L(w), L(d), w, d, 20), front(w, d)];

export const ITEMS: ItemType[] = [
  // Bathroom
  { id: "toilet", label: "Toilet", category: "bathroom", in: "room", back: true, w: 370, d: 660, keywords: "wc loo", draw: (w, d) => [box(L(w), L(d), w, d * 0.28, 25), oval(0, d * 0.13, w * 0.47, d * 0.37, "body"), oval(0, d * 0.15, w * 0.34, d * 0.27)] },
  { id: "toilet-hung", label: "Wall-hung toilet", category: "bathroom", in: "room", back: true, w: 370, d: 530, keywords: "wc loo", draw: (w, d) => [shape([[L(w), L(d)], [w / 2, L(d)], [w / 2, 0], [-w / 2, 0]]), oval(0, 0, w * 0.5, d * 0.5, "body"), oval(0, d * 0.05, w * 0.35, d * 0.35)] },
  { id: "bidet", label: "Bidet", category: "bathroom", in: "room", back: true, w: 370, d: 550, draw: (w, d) => [box(L(w), L(d), w, d, w * 0.45), oval(0, d * 0.05, w * 0.33, d * 0.33), oval(0, -d * 0.33, 22)] },
  { id: "basin", label: "Basin", category: "bathroom", in: "room", back: true, w: 550, d: 440, keywords: "sink", draw: (w, d) => [box(L(w), L(d), w, d, 90), oval(0, d * 0.08, w * 0.36, d * 0.3), oval(0, -d * 0.34, 24)] },
  { id: "vanity", label: "Vanity unit", category: "bathroom", in: "room", back: true, w: 800, d: 460, keywords: "sink basin", draw: (w, d) => [...unitBox(w, d), oval(0, d * 0.05, Math.min(w * 0.36, 260), d * 0.3), oval(0, -d * 0.36, 24), front(w, d)] },
  { id: "vanity-double", label: "Double vanity", category: "bathroom", in: "room", back: true, w: 1400, d: 460, keywords: "sink basin", draw: (w, d) => [...unitBox(w, d), ...[-1, 1].flatMap((s) => [oval((s * w) / 4, d * 0.05, w * 0.16, d * 0.3), oval((s * w) / 4, -d * 0.36, 24)]), front(w, d)] },
  { id: "bath", label: "Bath", category: "bathroom", in: "room", back: true, w: 1700, d: 700, keywords: "tub", draw: (w, d) => [box(L(w), L(d), w, d, 30), box(L(w) + 70, L(d) + 70, w - 140, d - 140, 200, "line"), oval(L(w) + 230, 0, 28)] },
  { id: "bath-free", label: "Freestanding bath", category: "bathroom", in: "room", w: 1600, d: 750, keywords: "tub", draw: (w, d) => [box(L(w), L(d), w, d, d / 2), box(L(w) + 70, L(d) + 70, w - 140, d - 140, d / 2 - 70, "line"), oval(0, 0, 28)] },
  { id: "shower", label: "Shower", category: "bathroom", in: "room", back: true, w: 900, d: 900, keywords: "tray enclosure", draw: (w, d) => [...unitBox(w, d), line([[L(w), L(d)], [w / 2, d / 2]], "soft"), line([[w / 2, L(d)], [L(w), d / 2]], "soft"), oval(0, 0, 55, 55, "body")] },
  { id: "shower-walkin", label: "Walk-in shower", category: "bathroom", in: "room", back: true, w: 1400, d: 900, keywords: "tray wet room", draw: (w, d) => [box(L(w), L(d), w, d, 0, "dash"), { k: "rect", x: L(w), y: d / 2 - 20, w: w * 0.65, h: 20, fill: "line" }, oval(L(w) + 300, 0, 110), box(w * 0.15, -35, w * 0.25, 70, 0, "line")] },
  { id: "shower-quadrant", label: "Corner shower", category: "bathroom", in: "room", back: true, w: 900, d: 900, keywords: "quadrant", draw: (w, d) => [shape([[L(w), L(d)], [w / 2, L(d)], [w / 2, -d * 0.02], [w * 0.42, d * 0.2], [w * 0.2, d * 0.42], [-w * 0.02, d / 2], [L(w), d / 2]]), oval(-w * 0.15, -d * 0.15, 55)] },
  { id: "towel-rail", label: "Towel radiator", category: "bathroom", in: "room", back: true, w: 500, d: 100, draw: (w, d) => [box(L(w), L(d), w, d, 20), line([[L(w), 0], [w / 2, 0]], "soft")] },

  // Kitchen
  { id: "unit", label: "Base unit", category: "kitchen", in: "room", back: true, w: 600, d: 600, keywords: "cabinet cupboard worktop", draw: (w, d) => [...unitBox(w, d), front(w, d)] },
  { id: "unit-drawers", label: "Drawer unit", category: "kitchen", in: "room", back: true, w: 600, d: 600, keywords: "cabinet", draw: (w, d) => [...unitBox(w, d), front(w, d), line([[-w * 0.15, d / 2 - 90], [w * 0.15, d / 2 - 90]])] },
  { id: "unit-corner", label: "Corner unit", category: "kitchen", in: "room", back: true, w: 900, d: 900, keywords: "cabinet", draw: (w, d) => [shape([[L(w), L(d)], [w / 2, L(d)], [w / 2, L(d) + 600], [L(w) + 600, L(d) + 600], [L(w) + 600, d / 2], [L(w), d / 2]])] },
  { id: "unit-tall", label: "Tall unit", category: "kitchen", in: "room", back: true, w: 600, d: 600, keywords: "larder cabinet", draw: (w, d) => [...unitBox(w, d), line([[L(w), L(d)], [w / 2, d / 2]]), line([[w / 2, L(d)], [L(w), d / 2]])] },
  { id: "unit-wall", label: "Wall unit", category: "kitchen", in: "room", back: true, w: 600, d: 300, keywords: "cabinet cupboard", draw: (w, d) => [box(L(w), L(d), w, d, 0, "dash")] },
  { id: "worktop", label: "Worktop", category: "kitchen", in: "room", back: true, w: 1800, d: 600, keywords: "run units cabinets", draw: (w, d) => [...unitBox(w, d), front(w, d), ...Array.from({ length: Math.max(0, Math.round(w / 600) - 1) }, (_, i, n = Math.round(w / 600)) => line([[L(w) + (w * (i + 1)) / n, L(d)], [L(w) + (w * (i + 1)) / n, d / 2]], "soft"))] },
  { id: "island", label: "Island", category: "kitchen", in: "room", w: 2000, d: 1000, draw: (w, d) => [box(L(w), L(d), w, d, 20), box(L(w) + 60, L(d) + 60, w - 120, d - 120, 0, "dash")] },
  { id: "sink", label: "Kitchen sink", category: "kitchen", in: "room", back: true, w: 1000, d: 600, draw: (w, d) => [...unitBox(w, d), box(L(w) + 70, L(d) + 110, w * 0.45, d - 200, 50, "line"), oval(L(w) + 70 + w * 0.225, 10, 28), ...[0, 1, 2, 3].map((i) => line([[w * 0.08 + i * w * 0.095, L(d) + 130], [w * 0.08 + i * w * 0.095, d / 2 - 110]], "soft"))] },
  { id: "hob", label: "Hob", category: "kitchen", in: "room", back: true, w: 600, d: 600, keywords: "cooker stove", draw: (w, d) => [...unitBox(w, d), box(L(w) + 25, L(d) + 60, w - 50, d - 120, 20, "line"), ...[-1, 1].flatMap((x) => [oval(x * w * 0.22, -d * 0.17, w * 0.13), oval(x * w * 0.22, d * 0.17, w * 0.11)])] },
  { id: "cooker", label: "Range cooker", category: "kitchen", in: "room", back: true, w: 900, d: 600, keywords: "oven stove", draw: (w, d) => [...appliance(w, d), ...[-1, 0, 1].flatMap((x) => [oval(x * w * 0.3, -d * 0.2, w * 0.1), oval(x * w * 0.3, d * 0.16, w * 0.1)])] },
  { id: "oven", label: "Built-in oven", category: "kitchen", in: "room", back: true, w: 600, d: 600, draw: (w, d) => [...appliance(w, d), box(L(w) + 80, L(d) + 90, w - 160, d - 220, 20, "line")] },
  { id: "fridge", label: "Fridge freezer", category: "kitchen", in: "room", back: true, w: 600, d: 650, draw: (w, d) => [...appliance(w, d), line([[0, L(d) + 90], [0, d / 2 - 130]], "soft"), line([[-90, L(d) + 150], [90, L(d) + 300]], "soft"), line([[90, L(d) + 150], [-90, L(d) + 300]], "soft")] },
  { id: "fridge-us", label: "American fridge", category: "kitchen", in: "room", back: true, w: 910, d: 720, draw: (w, d) => [...appliance(w, d), line([[0, L(d)], [0, d / 2]])] },
  { id: "dishwasher", label: "Dishwasher", category: "kitchen", in: "room", back: true, w: 600, d: 600, draw: (w, d) => [...appliance(w, d), box(L(w) + 90, L(d) + 90, w - 180, d - 230, 30, "line"), line([[-w * 0.2, 0], [w * 0.2, 0]], "soft"), line([[0, -d * 0.2], [0, d * 0.2]], "soft")] },
  { id: "washer", label: "Washing machine", category: "kitchen", in: "room", back: true, w: 600, d: 600, keywords: "dryer laundry utility", draw: (w, d) => [...appliance(w, d), ...swirl(w * 0.3, -20)] },

  // Living and dining
  { id: "sofa-2", label: "Two-seat sofa", category: "living", in: "room", back: true, w: 1600, d: 900, keywords: "couch settee", draw: sofa(2) },
  { id: "sofa-3", label: "Three-seat sofa", category: "living", in: "room", back: true, w: 2200, d: 900, keywords: "couch settee", draw: sofa(3) },
  { id: "sofa-corner", label: "Corner sofa", category: "living", in: "room", back: true, w: 2600, d: 2000, keywords: "couch l-shaped", draw: (w, d) => [shape([[L(w), L(d)], [w / 2, L(d)], [w / 2, L(d) + 950], [L(w) + 950, L(d) + 950], [L(w) + 950, d / 2], [L(w), d / 2]]), line([[L(w) + 220, d / 2], [L(w) + 220, L(d) + 220], [w / 2, L(d) + 220]]), line([[L(w) + 220, L(d) + 950], [L(w) + 950, L(d) + 950], [L(w) + 950, L(d) + 220]]), line([[(L(w) + 950 + w / 2) / 2, L(d) + 220], [(L(w) + 950 + w / 2) / 2, L(d) + 950]])] },
  { id: "armchair", label: "Armchair", category: "living", in: "room", back: true, w: 900, d: 850, draw: sofa(1) },
  { id: "coffee-table", label: "Coffee table", category: "living", in: "room", w: 1100, d: 600, draw: (w, d) => [box(L(w), L(d), w, d, 40), box(L(w) + 50, L(d) + 50, w - 100, d - 100, 20, "soft")] },
  { id: "tv", label: "TV unit", category: "living", in: "room", back: true, w: 1600, d: 400, keywords: "television media", draw: (w, d) => [...unitBox(w, d), { k: "rect", x: -w * 0.38, y: -30, w: w * 0.76, h: 50, fill: "line" }] },
  { id: "bookcase", label: "Bookcase", category: "living", in: "room", back: true, w: 900, d: 300, keywords: "shelves storage", draw: (w, d) => [...unitBox(w, d), line([[L(w), L(d)], [w / 2, d / 2]], "soft")] },
  { id: "table-4", label: "Table for 4", category: "living", in: "room", w: 1200, d: 1320, keywords: "dining", draw: table(2) },
  { id: "table-6", label: "Table for 6", category: "living", in: "room", w: 1800, d: 1420, keywords: "dining", draw: table(3) },
  { id: "table-round", label: "Round table", category: "living", in: "room", w: 1600, d: 1600, keywords: "dining", draw: (w, d) => [seatAt(0, L(d) + 210), seatAt(0, d / 2 - 210), seatAt(L(w) + 210, 0), seatAt(w / 2 - 210, 0), oval(0, 0, w * 0.34, d * 0.34, "body")] },
  { id: "chair", label: "Chair", category: "living", in: "room", w: 450, d: 480, keywords: "dining seat", draw: (w, d) => [box(L(w), L(d), w, d, 60), box(L(w), L(d), w, 80, 40, "line")] },
  { id: "desk", label: "Desk", category: "living", in: "room", back: true, w: 1400, d: 1100, keywords: "office study", draw: (w, d) => [box(L(w), L(d), w, 700, 20), box(-w * 0.18, L(d) + 90, w * 0.36, 60, 0, "line"), seatAt(0, d / 2 - 210)] },
  { id: "piano", label: "Upright piano", category: "living", in: "room", back: true, w: 1500, d: 600, draw: (w, d) => [box(L(w), L(d), w, d), box(L(w) + 60, d / 2 - 230, w - 120, 170, 0, "line")] },

  // Bedroom
  { id: "bed-single", label: "Single bed", category: "bedroom", in: "room", back: true, w: 950, d: 2000, draw: bed(1) },
  { id: "bed-double", label: "Double bed", category: "bedroom", in: "room", back: true, w: 1400, d: 2000, draw: bed(2) },
  { id: "bed-king", label: "King-size bed", category: "bedroom", in: "room", back: true, w: 1550, d: 2100, draw: bed(2) },
  { id: "bedside", label: "Bedside table", category: "bedroom", in: "room", back: true, w: 450, d: 400, draw: (w, d) => [box(L(w), L(d), w, d, 20), oval(0, 0, 110)] },
  { id: "wardrobe", label: "Wardrobe", category: "bedroom", in: "room", back: true, w: 1500, d: 600, keywords: "closet storage", draw: (w, d) => [...unitBox(w, d), line([[L(w) + 40, 0], [w / 2 - 40, 0]]), ...Array.from({ length: Math.max(2, Math.round(w / 170)) }, (_, i, n = Math.max(2, Math.round(w / 170))) => line([[L(w) + (w * (i + 0.5)) / n, -200], [L(w) + (w * (i + 0.5)) / n + 30, 200]], "soft"))] },
  { id: "drawers", label: "Chest of drawers", category: "bedroom", in: "room", back: true, w: 900, d: 450, keywords: "dresser", draw: (w, d) => [...unitBox(w, d), front(w, d), line([[0, L(d)], [0, d / 2]], "soft")] },
  { id: "cot", label: "Cot", category: "bedroom", in: "room", back: true, w: 700, d: 1300, keywords: "baby nursery", draw: (w, d) => [box(L(w), L(d), w, d, 30), box(L(w) + 50, L(d) + 50, w - 100, d - 100, 20, "line")] },

  // Building
  { id: "stairs", label: "Stairs", category: "building", in: "room", w: 860, d: 2900, keywords: "staircase steps", draw: (w, d) => { const n = Math.max(2, Math.round(d / 223)); return [...unitBox(w, d), ...Array.from({ length: n - 1 }, (_, i) => line([[L(w), L(d) + (d * (i + 1)) / n], [w / 2, L(d) + (d * (i + 1)) / n]], "soft")), line([[0, d / 2 - 120], [0, L(d) + 150]]), line([[-110, L(d) + 300], [0, L(d) + 150], [110, L(d) + 300]])]; } },
  { id: "chimney", label: "Chimney breast", category: "building", in: "room", back: true, w: 1400, d: 400, keywords: "fireplace", draw: (w, d) => [{ k: "poly", closed: true, fill: "wall", pts: [[L(w), L(d)], [w / 2, L(d)], [w / 2, d / 2], [w * 0.28, d / 2], [w * 0.22, -d * 0.2], [-w * 0.22, -d * 0.2], [-w * 0.28, d / 2], [L(w), d / 2]].map(([x, y]) => ({ x, y })) }] },
  { id: "column", label: "Column", category: "building", in: "room", w: 300, d: 300, keywords: "post pier steel", draw: (w, d) => [{ k: "rect", x: L(w), y: L(d), w, h: d, fill: "wall" }] },
  { id: "radiator", label: "Radiator", category: "building", in: "room", back: true, w: 1000, d: 110, draw: (w, d) => [box(L(w), L(d), w, d, 10), ...Array.from({ length: Math.max(2, Math.round(w / 100)) }, (_, i, n = Math.max(2, Math.round(w / 100))) => line([[L(w) + (w * (i + 0.5)) / n, L(d) + 20], [L(w) + (w * (i + 0.5)) / n, d / 2 - 20]], "soft"))] },
  { id: "boiler", label: "Boiler", category: "building", in: "room", back: true, w: 450, d: 350, keywords: "heating combi", draw: (w, d) => [box(L(w), L(d), w, d, 20), oval(0, 0, 90), line([[-40, 40], [0, -50], [40, 40]])] },
  { id: "cylinder", label: "Hot water cylinder", category: "building", in: "room", back: true, w: 550, d: 550, keywords: "tank heating", draw: (w, d) => [oval(0, 0, w / 2, d / 2, "body"), oval(0, 0, w * 0.36, d * 0.36)] },
  { id: "rooflight", label: "Rooflight", category: "building", in: "room", w: 1000, d: 1000, keywords: "skylight velux lantern", draw: (w, d) => [box(L(w), L(d), w, d, 0, "dash"), line([[L(w), L(d)], [w / 2, d / 2]], "dash"), line([[w / 2, L(d)], [L(w), d / 2]], "dash")] },
];

export type CatalogueEntry = OpeningType | ItemType;
export const CATALOGUE: CatalogueEntry[] = [...OPENINGS, ...ITEMS];

const openingById = new Map(OPENINGS.map((o) => [o.id, o]));
const itemById = new Map(ITEMS.map((i) => [i.id, i]));
export const catalogueEntry = (id: string): CatalogueEntry | undefined => openingById.get(id) ?? itemById.get(id);
/** Plans saved by a newer version may hold things this one doesn't know: draw them as plain boxes. */
export const openingType = (id: string): OpeningType => openingById.get(id) ?? { id, label: "Opening", category: "doors", in: "wall", w: 900, draw: (w, t) => jambs(w, t) };
export const itemType = (id: string): ItemType => itemById.get(id) ?? { id, label: "Item", category: "building", in: "room", w: 600, d: 600, draw: unitBox };

export function searchCatalogue(query: string): CatalogueEntry[] {
  const words = query.toLowerCase().split(/\s+/).filter(Boolean);
  return CATALOGUE.filter((e) => {
    const text = `${e.label} ${e.category} ${e.keywords ?? ""}`.toLowerCase();
    return words.every((w) => text.includes(w));
  });
}
