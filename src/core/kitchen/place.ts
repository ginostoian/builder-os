/** Changes to a kitchen: adding, moving and copying units. Each returns a new kitchen and leaves the old one alone. */
import { add, dist, rotate, round, sub, turn, type Pt } from "@/core/floorplan/geometry";
import { newKey, type PlanDoc } from "@/core/floorplan/plan";
import { findRooms } from "@/core/floorplan/rooms";
import { wallOutline } from "@/core/floorplan/walls";
import { topType, unitType } from "./catalogue";
import { LOOKS, CARCASSES } from "./finishes";
import { DEFAULT_HEIGHTS, KITCHEN_LIMITS, type Kitchen, type Unit } from "./model";
import { against, along, clash, corners, edgeBehind, edgesOf, footprint, freeAlong, outline, overlaps, spanOf, turnOf, worktopTop, type Edge } from "./space";

/** How close to a wall a unit jumps to it. */
const REACH = 450;
/** How close to a neighbour or corner it slides up to it. */
const TOUCH = 130;
/** Rounding to whole millimetres can lose this much. Any tighter and it really doesn't fit. */
export const SNUG = 1.5;

export function emptyKitchen(look = LOOKS[0]): Kitchen {
  return {
    units: [],
    style: { fronts: look.fronts, handle: look.handle, worktop: look.worktop, splash: look.splash, floor: look.floor, walls: look.walls, carcass: CARCASSES[0], lights: true, ends: true },
    heights: { ...DEFAULT_HEIGHTS },
  };
}
export const kitchenOf = (doc: PlanDoc): Kitchen => doc.kitchen ?? emptyKitchen();
export const hasKitchen = (doc: PlanDoc) => (doc.kitchen?.units.length ?? 0) > 0;
export const withUnits = (k: Kitchen, units: Unit[]): Kitchen => ({ ...k, units });

export function newUnit(k: Kitchen, type: string, ceiling = 2_400): Unit {
  const t = unitType(type);
  const u: Unit = { id: newKey(), type, x: 0, y: 0, r: 0, w: t.w, d: t.d, h: t.h, flip: false };
  if (t.top) u.top = t.top;
  if (t.top?.startsWith("sink")) u.tap = "swan";
  if (type === "wall-glass") u.glass = true;
  if (type === "base-bin") u.inside = "bins";
  if (type === "base-pullout" || type === "tall-pullout") u.inside = "racks";
  if (type === "corner-l") u.inside = "carousel";
  // An extractor hangs well clear of the hob; the maker's instructions have the last word.
  if (type === "hood") u.z = worktopTop(k) + 650;
  if (type === "hood-island") u.z = Math.max(1_800, ceiling - t.h);
  // Bridging units line up with the tops of the others.
  if (type === "wall-lift") u.z = k.heights.wall + 720 - u.h;
  if (type === "panel-tall") u.h = k.heights.plinth + 2_150;
  return u;
}

/** Corner units put their blind side, or second leg, into the corner they're nearest. */
function handed(u: Unit, e: Edge, s: number): Unit {
  if (!unitType(u.type).corner) return u;
  return { ...u, flip: s > e.length / 2 };
}

/** The nearest spot along one wall where it fits, or null. Ends of free stretches pull it in. */
export function fitAlong(doc: PlanDoc, k: Kitchen, e: Edge, u: Unit, s: number, touch = TOUCH): { s: number; moved: number } | null {
  let best: { s: number; moved: number } | null = null;
  for (const f of freeAlong(doc, k, e, spanOf(k, u), u.d, u.id)) {
    if (f.to - f.from < u.w - SNUG) continue;
    const lo = f.from + u.w / 2;
    const hi = Math.max(lo, f.to - u.w / 2);
    let at = Math.min(hi, Math.max(lo, s));
    if (at - lo < touch) at = lo;
    else if (hi - at < touch) at = hi;
    else at = Math.round(at / 10) * 10;
    if (!best || Math.abs(at - s) < best.moved) best = { s: at, moved: Math.abs(at - s) };
  }
  return best;
}
export const onWall = (e: Edge, u: Unit, s: number): Unit => ({ ...handed(u, e, s), ...round(against(e, s, u.d)), r: turnOf(e), island: undefined });

/**
 * Where a unit goes when it's dropped at `p` (its centre): flush against the nearest wall, up to its neighbours, or
 * free-standing beside other free units. It never ends up on top of something else if there's room along the wall.
 * When someone's `holding` it, it stays where they put it, even if it doesn't fit, rather than jumping across the room.
 */
export function placeUnit(doc: PlanDoc, k: Kitchen, u: Unit, p: Pt, edges: Edge[] = edgesOf(doc), holding = false): Unit {
  const t = unitType(u.type);
  if (u.type !== "stool" && u.type !== "hood-island") {
    const near = edges
      .map((e) => ({ e, at: along(e, p) }))
      .filter(({ e, at }) => at.out > -300 && at.s > -REACH && at.s < e.length + REACH && at.out - u.d / 2 < REACH)
      .sort((a, b) => Math.abs(a.at.out - u.d / 2) - Math.abs(b.at.out - u.d / 2));
    const fits = near.flatMap(({ e, at }) => { const fit = fitAlong(doc, k, e, u, at.s); return fit ? [{ e, ...fit }] : []; });
    const close = fits.find((f) => f.moved < (holding ? 600 : 1_000));
    if (close) return onWall(close.e, u, close.s);
    // Nowhere near here: further along is still better than on top of something.
    const here = { ...u, ...round(p) };
    const far = [...fits].sort((a, b) => a.moved - b.moved)[0];
    const blocked = throughWall(doc, edges, here) || k.units.some((x) => x.id !== u.id && clash(k, here, x));
    if (far && !holding && blocked) return onWall(far.e, u, far.s);
    if (holding && blocked && near.length) return onWall(near[0].e, u, Math.max(u.w / 2, Math.min(near[0].e.length - u.w / 2, near[0].at.s)));
    if (t.mount === "wall" && near.length) return onWall(near[0].e, u, Math.max(u.w / 2, Math.min(near[0].e.length - u.w / 2, near[0].at.s)));
  }
  const free: Unit = { ...u, ...round({ x: Math.round(p.x / 10) * 10, y: Math.round(p.y / 10) * 10 }), ...(t.mount === "base" && { island: true }) };
  // Beside, or back to back with, another free-standing unit.
  let best = { u: free, d: 260 };
  for (const o of k.units) {
    if (o.id === u.id || unitType(o.type).mount !== t.mount || edgeBehind(edges, o)) continue;
    const spots: [Pt, number][] = [
      [{ x: -(o.w + u.w) / 2, y: (u.d - o.d) / 2 }, o.r],
      [{ x: (o.w + u.w) / 2, y: (u.d - o.d) / 2 }, o.r],
      [{ x: 0, y: -(o.d + u.d) / 2 }, turn(o.r + 180)],
      [{ x: (u.w - o.w) / 2, y: -(o.d + u.d) / 2 }, turn(o.r + 180)],
      [{ x: (o.w - u.w) / 2, y: -(o.d + u.d) / 2 }, turn(o.r + 180)],
    ];
    for (const [local, r] of spots) {
      const c = add(o, rotate(local, o.r));
      const next = { ...free, ...round(c), r };
      const d = dist(c, p);
      if (d < best.d && !k.units.some((x) => x.id !== u.id && clash(k, next, x))) best = { u: next, d };
    }
  }
  return best.u;
}

/** The wall whose face is nearest the back of a unit held at `p`. */
const wallUnder = (edges: Edge[], u: Unit, p: Pt) =>
  edges
    .map((e) => ({ e, at: along(e, p) }))
    .filter(({ e, at }) => at.out > -300 && at.s > -REACH && at.s < e.length + REACH && at.out - u.d / 2 < REACH)
    .sort((a, b) => Math.abs(a.at.out - u.d / 2) - Math.abs(b.at.out - u.d / 2))[0];

/** Dragged past its neighbours where there's no gap: they close up behind it, and it takes their place. */
function passNeighbours(doc: PlanDoc, k: Kitchen, u: Unit, p: Pt, edges: Edge[]): Kitchen | null {
  const own = edgeBehind(edges, u);
  const under = wallUnder(edges, u, p);
  if (!own || under?.e !== own || unitType(u.type).corner) return null;
  const was = along(own, u).s;
  const to = under.at.s;
  const way = Math.sign(to - was);
  const high = unitType(u.type).mount === "wall";
  const passed = k.units
    .filter((x) => x.id !== u.id && (unitType(x.type).mount === "wall") === high && edgeBehind(edges, x) === own)
    .map((x) => ({ x, s: along(own, x).s }))
    .filter(({ s }) => (s - was) * way > 0 && (to - s) * way > 0);
  if (!passed.length || passed.some(({ x }) => unitType(x.type).corner)) return null;
  const end = Math.max(...passed.map(({ x, s }) => (s - was) * way + x.w / 2));
  const moved = new Map(passed.map(({ x, s }) => [x.id, { x, s: s - way * u.w }]));
  moved.set(u.id, { x: u, s: was + way * (end - u.w / 2) });
  const next = withUnits(k, k.units.map((x) => { const m = moved.get(x.id); return m ? onWall(own, x, m.s) : x; }));
  // Only if all of them really fit: not across a window, a door or the end of the wall.
  const fits = [...moved].every(([id, { s }]) => (fitAlong(doc, next, own, next.units.find((x) => x.id === id)!, s, 0)?.moved ?? 99) <= 5);
  return fits ? next : null;
}

/** Drag a unit to `p`. It goes in the nearest space beside the pointer, or changes places with what it's dragged past. */
export function moveUnit(doc: PlanDoc, k: Kitchen, u: Unit, p: Pt, edges: Edge[] = edgesOf(doc)): Kitchen {
  const next = placeUnit(doc, k, u, p, edges, true);
  const put = patchUnit(k, u.id, next);
  if (dist(next, p) < REACH / 2 && !hitsSomething(doc, put, [u.id], edges)) return put;
  const swapped = passNeighbours(doc, k, u, p, edges);
  const there = swapped?.units.find((x) => x.id === u.id);
  return swapped && there && dist(there, p) < 900 ? swapped : put;
}

/** Somewhere sensible for a new unit: beside what's selected, then the first gap along a wall, then the middle of the room. */
export function addUnit(doc: PlanDoc, k: Kitchen, u: Unit, beside?: Unit): Unit {
  const rooms = findRooms(doc);
  const all = edgesOf(doc, rooms);
  const t = unitType(u.type);
  if (u.type === "hood-island" || u.type === "stool") {
    const c = beside ?? k.units.find((x) => x.island) ?? rooms[0]?.centre ?? { x: 0, y: 0 };
    return { ...u, ...round(c) };
  }
  if (beside) {
    const e = edgeBehind(all, beside);
    if (e) {
      const s = along(e, beside).s;
      // An extractor belongs over the hob, a wall unit over the base unit; anything else goes next along.
      const over = t.mount === "wall" && unitType(beside.type).mount !== "wall";
      const fit = fitAlong(doc, k, e, u, over ? s : s + (beside.w + u.w) / 2, 5);
      if (fit && fit.moved < (over ? 400 : 1_500)) return onWall(e, u, fit.s);
    } else if (unitType(beside.type).mount === t.mount) {
      const c = add(beside, rotate({ x: (beside.w + u.w) / 2, y: 0 }, beside.r));
      const next = placeUnit(doc, k, { ...u, r: beside.r }, c, []);
      if (!k.units.some((x) => clash(k, next, x))) return next;
    }
  }
  // The room the kitchen's already in, or the one called a kitchen, or the biggest.
  const at = k.units[0];
  const room = rooms.find((r) => at && edgeBehind(edgesIn(all, doc, r), at)) ?? rooms.find((r) => /kitchen/i.test(r.label?.text ?? "")) ?? [...rooms].sort((a, b) => b.area - a.area)[0];
  const edges = room ? edgesIn(all, doc, room) : all;
  for (const e of edges) {
    const fit = fitAlong(doc, k, e, u, t.corner ? 0 : u.w / 2, 5);
    if (fit) return onWall(e, u, fit.s);
  }
  return { ...u, ...round(room?.centre ?? at ?? { x: 0, y: 0 }) };
}
const edgesIn = (all: Edge[], doc: PlanDoc, room: { outline: Pt[] }) => all.filter((e) => room.outline.some((p) => Math.abs(along(e, p).out) < 2 && along(e, p).s > -2 && along(e, p).s < e.length + 2) && room.outline.some((p) => along(e, p).out > 300) && !room.outline.every((p) => along(e, p).out < 2));

export const patchUnit = (k: Kitchen, id: string, change: Partial<Unit>): Kitchen => withUnits(k, k.units.map((u) => (u.id === id ? { ...u, ...change } : u)));
export const removeUnits = (k: Kitchen, ids: string[]): Kitchen => withUnits(k, k.units.filter((u) => !ids.includes(u.id)));

/** Change a unit's size. Units against a wall keep their back on it, and the neighbours on its right shuffle along if they can. */
export function resizeUnit(doc: PlanDoc, k: Kitchen, id: string, size: Partial<Pick<Unit, "w" | "d" | "h">>): Kitchen {
  const u = k.units.find((x) => x.id === id);
  if (!u) return k;
  const next = { ...u, ...size };
  const dw = next.w - u.w;
  // Grows to the right and forwards: the left edge and the back stay put.
  const moved = { ...next, ...round(add(u, rotate({ x: dw / 2, y: (next.d - u.d) / 2 }, u.r))) };
  if (next.top && next.w < (topType(next.top)?.w ?? 0)) delete moved.top;
  if (!dw) return patchUnit(k, id, moved);
  // Everything in the same run to the right, as far as the first gap.
  const mount = unitType(u.type).mount;
  const band = (x: Unit) => (unitType(x.type).mount === "wall") === (mount === "wall");
  const run = new Set<string>();
  let edge = u.w / 2;
  const row = k.units
    .filter((x) => x.id !== id && band(x) && Math.abs(turn(x.r - u.r + 180) - 180) < 2)
    .map((x) => ({ x, p: rotate(sub(x, u), -u.r) }))
    .filter(({ x, p }) => Math.abs(p.y - x.d / 2 + u.d / 2) < 60 && p.x > 0)
    .sort((a, b) => a.p.x - b.p.x);
  for (const { x, p } of row) {
    if (p.x - x.w / 2 > edge + 12) break;
    run.add(x.id);
    edge = p.x + x.w / 2;
  }
  const by = rotate({ x: dw, y: 0 }, u.r);
  const pushed = withUnits(k, k.units.map((x) => (x.id === id ? moved : run.has(x.id) ? { ...x, ...round(add(x, by)) } : x)));
  const ok = (c: Kitchen) => !hitsSomething(doc, c, [id, ...run]);
  if (ok(pushed)) return pushed;
  // No room that way: grow to the left instead, or stay and let the checks say it overlaps.
  const left = patchUnit(k, id, { ...moved, ...round(add(u, rotate({ x: -dw / 2, y: (next.d - u.d) / 2 }, u.r))) });
  const plain = patchUnit(k, id, moved);
  return ok(left) ? left : plain;
}

/** Whether any of these units overlap something, or go through a wall. */
export function hitsSomething(doc: PlanDoc, k: Kitchen, ids: string[], edges = edgesOf(doc)): boolean {
  return ids.some((id) => {
    const u = k.units.find((x) => x.id === id);
    return u && (k.units.some((x) => x.id !== id && clash(k, u, x)) || throughWall(doc, edges, u));
  });
}
/** Whether any part of it is inside a wall, its own or any other. */
export function throughWall(doc: PlanDoc, edges: Edge[], u: Unit): boolean {
  const own = edgeBehind(edges, u);
  // Units turn in whole degrees, so against a wall at an odd angle a corner can be a few millimetres in.
  const slack = u.r % 90 === 0 ? 2 : 8;
  if (own && Math.min(...outline(u).map((p) => along(own, p).out)) < -slack) return true;
  return doc.walls.some((w) => w.kind !== "remove" && w.id !== own?.wallId && footprint(u).some((r) => overlaps(corners(u, r), wallOutline(w, doc.walls), slack)));
}

export function duplicateUnit(doc: PlanDoc, k: Kitchen, id: string): { k: Kitchen; id: string } | null {
  const u = k.units.find((x) => x.id === id);
  if (!u || k.units.length >= KITCHEN_LIMITS.units) return null;
  const copy = addUnit(doc, k, { ...u, id: newKey() }, u);
  return { k: withUnits(k, [...k.units, copy]), id: copy.id };
}

/** Move a unit an exact amount, as it sees left and right. */
export const nudge = (k: Kitchen, ids: string[], by: Pt): Kitchen => withUnits(k, k.units.map((u) => (ids.includes(u.id) ? { ...u, ...round(add(u, by)) } : u)));

// ── From the room planner ────────────────────────────────────────────────────

/** The room planner's simple kitchen items, and the units they become. */
const FROM_ITEM: Record<string, { type: string; top?: string }> = {
  unit: { type: "base-door" },
  "unit-drawers": { type: "base-drawers" },
  "unit-corner": { type: "corner-l" },
  "unit-tall": { type: "tall-larder" },
  "unit-wall": { type: "wall-door" },
  sink: { type: "base-sink" },
  hob: { type: "base-hob" },
  cooker: { type: "range" },
  oven: { type: "oven-under" },
  fridge: { type: "fridge-free" },
  "fridge-us": { type: "fridge-us" },
  dishwasher: { type: "dishwasher-built" },
  washer: { type: "washer" },
};
const RUNS: Record<string, true> = { worktop: true, island: true };
export const convertible = (doc: PlanDoc) => doc.items.filter((i) => FROM_ITEM[i.type] || RUNS[i.type]);

/** Swap those items for real units in the same places. A run of worktop or an island becomes a row of units. */
export function fromItems(doc: PlanDoc): PlanDoc {
  let k = kitchenOf(doc);
  const items = convertible(doc);
  const closest = (sizes: number[], w: number) => sizes.reduce((a, b) => (Math.abs(b - w) < Math.abs(a - w) ? b : a));
  const rest: PlanDoc = { ...doc, items: doc.items.filter((i) => !items.includes(i)) };
  const edges = edgesOf(rest);
  // Corners first, so the rest line up against them.
  for (const i of [...items].sort((a, b) => Number(b.type === "unit-corner") - Number(a.type === "unit-corner"))) {
    if (RUNS[i.type]) {
      const n = Math.max(1, Math.round(i.w / 600));
      const width = closest(unitType("base-door").widths, i.w / n);
      for (let j = 0; j < n; j++) {
        const c = add(i, rotate({ x: (j - (n - 1) / 2) * width, y: 0 }, i.r));
        const u = { ...newUnit(k, j % 2 ? "base-drawers" : "base-door"), w: width, r: turn(i.r) };
        k = withUnits(k, [...k.units, i.type === "island" ? { ...u, ...round(c), island: true, bar: 300 } : placeUnit(rest, k, u, c, edges)]);
      }
      continue;
    }
    const u = newUnit(k, FROM_ITEM[i.type].type);
    const sized = { ...u, w: closest(unitType(u.type).widths, i.w), r: turn(i.r) };
    k = withUnits(k, [...k.units, placeUnit(rest, k, sized, i, edges)]);
  }
  return { ...rest, kitchen: { ...k, units: k.units.slice(0, KITCHEN_LIMITS.units) } };
}

