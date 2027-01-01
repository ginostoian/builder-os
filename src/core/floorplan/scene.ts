/**
 * Turns a plan into shapes to draw, one layer at a time, bottom first. The editor's canvas, the thumbnails and the
 * print page all draw the same scene. To show something new (electrics, plumbing), add a layer.
 */
import { itemType, openingType } from "./catalogue";
import { add, angleOf, boxOf, formatArea, grow, inside, lerp, mul, normal, rotate, sub, type Box, type Pt } from "./geometry";
import type { Item, Opening, PlanDoc, Wall } from "./plan";
import { findRooms, type Room } from "./rooms";
import { shapesBox, type Shape } from "./shapes";
import { outline } from "@/core/kitchen/space";
import { kitchenPoints, kitchenShapes } from "@/core/kitchen/symbols";
import { insideLength, wallDir, wallOutline } from "./walls";

export type SceneInput = {
  doc: PlanDoc;
  rooms: Room[];
  /** Wall lengths. */
  dimensions: boolean;
  /** Millimetres per pixel, for things that keep their size on screen. */
  scale: number;
  /** While drawing, a free end is measured as if a corner were there. */
  drafting?: boolean;
};

export type Layer = { id: string; label: string; build: (s: SceneInput) => Shape[] };

export function openingShape(o: Opening, wall: Wall): Shape {
  const c = add(wall.a, mul(wallDir(wall), o.at));
  const shapes = openingType(o.type).draw(o.w, wall.t);
  return {
    k: "group",
    ...c,
    r: angleOf(sub(wall.b, wall.a)),
    shapes: [
      // Cut the wall, then draw the door or window in the gap.
      { k: "rect", x: -o.w / 2, y: -wall.t / 2 - 2, w: o.w, h: wall.t + 4, fill: "paper" },
      { k: "group", x: 0, y: 0, r: o.swap ? 180 : 0, flip: o.flip !== o.swap, shapes },
    ],
  };
}

export const itemShape = (i: Item): Shape => ({ k: "group", x: i.x, y: i.y, r: i.r, flip: i.flip, shapes: itemType(i.type).draw(i.w, i.d) });

export const itemCorners = (i: Item): Pt[] =>
  [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([x, y]) => add(i, rotate({ x: (x * i.w) / 2, y: (y * i.d) / 2 }, i.r)));

function wallShape(w: Wall, all: Wall[]): Shape {
  const pts = wallOutline(w, all);
  if (w.kind === "remove") return { k: "poly", pts, closed: true, stroke: "remove", width: 12, dash: [90, 60] };
  return { k: "poly", pts, closed: true, fill: w.kind === "new" ? "new" : "wall", stroke: w.kind === "new" ? "new" : "wall", width: 2 };
}

/** The nearest place to `at` where a few lines of text don't land on a kitchen unit. */
function clearOf(at: Pt, doc: PlanDoc, r: Room, scale: number): Pt {
  const units = doc.kitchen?.units.filter((u) => u.type !== "stool").map(outline) ?? [];
  const free = (p: Pt) => {
    const spots = [0, 18, 34].flatMap((y) => [-45, 0, 45].map((x) => ({ x: p.x + x * scale, y: p.y + y * scale })));
    return spots.every((q) => inside(q, r.outline) && !units.some((u) => inside(q, u)));
  };
  if (!units.length || free(at)) return at;
  for (let d = 100; d < 3_000; d += 100) for (const [x, y] of [[0, 1], [0, -1], [-1, 0], [1, 0]]) if (free({ x: at.x + x * d, y: at.y + y * d })) return { x: at.x + x * d, y: at.y + y * d };
  return at;
}

const roomText = (r: Room, scale: number, doc: PlanDoc): Shape[] => {
  const at = clearOf(r.label ?? r.centre, doc, r, scale);
  const b = boxOf(r.outline)!;
  const size = formatArea(r.area);
  // A rectangular room's length and width say more than its area, when there's space for both.
  const square = r.outline.length === 4 && Math.abs(b.w * b.h - r.area) < r.area * 0.01;
  const sides = square && b.w / scale > 96 && b.h / scale > 64 ? `${(b.w / 1000).toFixed(2)} × ${(b.h / 1000).toFixed(2)} m` : null;
  // No room for the words: leave them out rather than write over the walls.
  if (b.w / scale < 44 || b.h / scale < 26) return [];
  if (!r.label) return [{ k: "text", ...at, text: size, px: 11, tone: "muted", halo: true }, ...(sides ? [{ k: "text" as const, x: at.x, y: at.y + 14 * scale, text: sides, px: 11, tone: "muted" as const, halo: true }] : [])];
  return [
    { k: "text", ...at, text: r.label.text, px: 13, tone: "text", bold: true, halo: true },
    { k: "text", x: at.x, y: at.y + 15 * scale, text: size, px: 11, tone: "muted", halo: true },
    ...(sides ? [{ k: "text" as const, x: at.x, y: at.y + 29 * scale, text: sides, px: 11, tone: "muted" as const, halo: true }] : []),
  ];
};

function dimension(w: Wall, s: SceneInput, middle: Pt): Shape[] {
  const len = insideLength(w, s.doc.walls, s.drafting);
  const text = (len / 1000).toFixed(2);
  if (len / s.scale < 34) return [];
  const mid = lerp(w.a, w.b, 0.5);
  let n = normal(wallDir(w));
  // Walls between two rooms: the rooms' own sizes say it, without writing over the furniture.
  const reach = mul(n, w.t / 2 + 20);
  const beside = (p: Pt) => s.rooms.some((r) => inside(p, r.outline));
  if (beside(add(mid, reach)) && beside(sub(mid, reach))) return [];
  // On the outside, away from the middle of the plan.
  if (n.x * (mid.x - middle.x) + n.y * (mid.y - middle.y) < 0) n = mul(n, -1);
  const at = add(mid, mul(n, w.t / 2 + 11 * s.scale));
  let r = angleOf(sub(w.b, w.a));
  if (r > 90 || r <= -90) r += 180;
  return [{ k: "text", ...at, text, px: 11, tone: "muted", r, halo: true }];
}

export const LAYERS: Layer[] = [
  { id: "rooms", label: "Rooms", build: ({ rooms }) => rooms.map((r) => ({ k: "poly", pts: r.outline, closed: true, fill: "room" })) },
  { id: "removed", label: "Walls to remove", build: ({ doc }) => doc.walls.filter((w) => w.kind === "remove").map((w) => wallShape(w, doc.walls)) },
  { id: "walls", label: "Walls", build: ({ doc }) => [...doc.walls].filter((w) => w.kind !== "remove").sort((a, b) => Number(a.kind === "new") - Number(b.kind === "new")).map((w) => wallShape(w, doc.walls)) },
  { id: "openings", label: "Doors and windows", build: ({ doc }) => doc.openings.flatMap((o) => { const w = doc.walls.find((x) => x.id === o.wallId); return w ? [openingShape(o, w)] : []; }) },
  { id: "items", label: "Items", build: ({ doc }) => doc.items.map(itemShape) },
  { id: "kitchen", label: "Kitchen units", build: ({ doc }) => kitchenShapes(doc) },
  {
    id: "dimensions",
    label: "Dimensions",
    build: (s) => {
      if (!s.dimensions) return [];
      const b = boxOf(s.doc.walls.flatMap((w) => [w.a, w.b]));
      return b ? s.doc.walls.filter((w) => w.kind !== "remove").flatMap((w) => dimension(w, s, { x: b.x + b.w / 2, y: b.y + b.h / 2 })) : [];
    },
  },
  {
    id: "labels",
    label: "Names",
    build: ({ doc, rooms, scale }) => {
      const used = new Set(rooms.map((r) => r.label?.id));
      return [...rooms.flatMap((r) => roomText(r, scale, doc)), ...doc.labels.filter((l) => !used.has(l.id)).map((l): Shape => ({ k: "text", x: l.x, y: l.y, text: l.text, px: 13, tone: "text", bold: true, halo: true }))];
    },
  },
];

export function buildScene(input: Omit<SceneInput, "rooms"> & { rooms?: Room[] }): Shape[] {
  const full: SceneInput = { ...input, rooms: input.rooms ?? findRooms(input.doc) };
  return LAYERS.flatMap((l) => l.build(full));
}

/** Everything on the plan, with room for door swings. Null when it's empty. */
export function planBounds(doc: PlanDoc): Box | null {
  const pts: Pt[] = [
    ...doc.walls.flatMap((w) => wallOutline(w, doc.walls)),
    ...doc.items.flatMap(itemCorners),
    ...kitchenPoints(doc),
    ...doc.labels.map((l) => ({ x: l.x, y: l.y })),
    ...doc.openings.flatMap((o) => {
      const w = doc.walls.find((x) => x.id === o.wallId);
      if (!w) return [];
      // The symbol's own reach, turned to match the wall.
      const b = shapesBox(openingType(o.type).draw(o.w, w.t));
      const c = add(w.a, mul(wallDir(w), o.at));
      return [b.y, b.y + b.h].map((y) => add(c, mul(normal(wallDir(w)), o.swap ? -y : y)));
    }),
  ];
  const b = boxOf(pts);
  return b && grow(b, 50);
}
