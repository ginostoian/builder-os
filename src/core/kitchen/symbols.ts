/** Units as seen from above, for the floor plan. Solid lines on the floor, dashed for what hangs on the wall. */
import { boxOf, type Box } from "@/core/floorplan/geometry";
import type { PlanDoc } from "@/core/floorplan/plan";
import { box, line, oval, type Shape } from "@/core/floorplan/shapes";
import { topType, unitType } from "./catalogue";
import type { Unit } from "./model";
import { edgesOf, footprint, outline } from "./space";
import { topRects } from "./tops";

const SINKS: Record<string, [number, number][]> = {
  // Each bowl: its middle and width, as a share of the unit.
  "sink-1": [[0, 0.66]],
  "sink-15": [[-0.16, 0.5], [0.27, 0.26]],
  "sink-2": [[-0.23, 0.4], [0.23, 0.4]],
  "sink-drainer": [[-0.2, 0.42]],
  "sink-belfast": [[0, 0.9]],
};
/** Bowls in the unit's own space, shared with the 3D view: middle, width and depth. */
export const bowls = (u: Unit) => (SINKS[u.top ?? ""] ?? []).map(([x, w]) => ({ x: x * u.w, w: w * u.w, y: u.top === "sink-belfast" ? 30 : 5, d: u.top === "sink-belfast" ? 430 : 390 }));
export const hobWidth = (u: Unit) => (u.top === "hob-gas-wide" ? 750 : (topType(u.top)?.w ?? 600) - 20);
/** Rings: where, and how big, as a share of the hob. */
export const rings = (u: Unit): { x: number; y: number; r: number }[] => {
  const w = hobWidth(u);
  const four = [-1, 1].flatMap((x) => [{ x: x * w * 0.27, y: -115, r: 90 }, { x: x * w * 0.27, y: 115, r: 75 }]);
  return u.top === "hob-gas-wide" ? [...four.map((c) => ({ ...c, r: 60 })), { x: 0, y: 0, r: 85 }] : u.top?.startsWith("hob-gas") ? four.map((c) => ({ ...c, r: 62 })) : four;
};

export function unitShapes(u: Unit): Shape[] {
  const t = unitType(u.type);
  const hung = t.mount === "wall";
  const out: Shape[] = [];
  const [L, T] = [-u.w / 2, -u.d / 2];
  if (u.type === "stool") return [oval(0, 0, u.w / 2, u.d / 2, "body")];
  if (t.corner === "L") {
    const [a, b] = footprint(u);
    const x = u.flip ? [b.x + b.w, a.x, b.x] : [b.x, a.x + a.w, b.x + b.w];
    out.push({ ...line([[x[0], a.y], [x[1], a.y], [x[1], a.y + a.h], [x[2], a.y + a.h], [x[2], u.d / 2], [x[0], u.d / 2]], hung ? "dash" : "body", true) });
  } else out.push(box(L, T, u.w, u.d, 0, hung ? "dash" : "body"));
  if (hung) return out;
  if (t.mount === "tall" || t.id.startsWith("fridge-")) out.push(line([[L, T], [u.w / 2, u.d / 2]], "soft"), line([[u.w / 2, T], [L, u.d / 2]], "soft"));
  else if (!t.bare && t.corner !== "L") out.push(line([[L, u.d / 2 - 20], [u.w / 2, u.d / 2 - 20]], "soft"));
  for (const b of bowls(u)) out.push(box(b.x - b.w / 2, b.y - b.d / 2, b.w, b.d, 50, "line"), oval(b.x, b.y, 22));
  if (u.top?.startsWith("sink")) out.push(oval(0, T + 55, 20));
  if (u.top === "sink-drainer") for (let i = 0; i < 5; i++) out.push(line([[u.w * (0.08 + i * 0.08), -170], [u.w * (0.08 + i * 0.08), 170]], "soft"));
  if (u.top?.startsWith("hob")) {
    const w = hobWidth(u);
    out.push(box(-w / 2, -250, w, 500, 20, "line"), ...rings(u).map((r) => oval(r.x, r.y, r.r)));
  }
  if (u.type === "range") out.push(...[-1, 0, 1].flatMap((x) => [oval(x * u.w * 0.3, -130, u.w * 0.09), oval(x * u.w * 0.3, 110, u.w * 0.09)]));
  if (u.type === "washer" || u.type === "dryer") out.push(oval(0, 0, 190));
  return out;
}

/** The whole kitchen on the plan: worktop edges, units on the floor, then what hangs above. */
export function kitchenShapes(doc: PlanDoc): Shape[] {
  const k = doc.kitchen;
  if (!k?.units.length) return [];
  const edges = edgesOf(doc);
  const order = (u: Unit) => (unitType(u.type).mount === "wall" ? 2 : u.type === "stool" ? 1 : 0);
  const group = (u: Unit, shapes: Shape[]): Shape => ({ k: "group", x: u.x, y: u.y, r: u.r, shapes });
  return [
    ...k.units.map((u) => group(u, topRects(doc, k, u, edges).map((r) => box(r.x, r.y, r.w, r.h)))),
    ...[...k.units].sort((a, b) => order(a) - order(b)).map((u) => group(u, unitShapes(u))),
  ];
}
export const kitchenPoints = (doc: PlanDoc) => doc.kitchen?.units.flatMap(outline) ?? [];
export const kitchenBox = (doc: PlanDoc): Box | null => boxOf(kitchenPoints(doc));
