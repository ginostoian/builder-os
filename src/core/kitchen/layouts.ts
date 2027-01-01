/** Draws a first kitchen for a room: a sink under the window, a hob with an extractor, tall units at the end. */
import { add, mul, round, type Pt } from "@/core/floorplan/geometry";
import type { PlanDoc } from "@/core/floorplan/plan";
import { findRooms, type Room } from "@/core/floorplan/rooms";
import type { Kitchen, Unit } from "./model";
import { clash, against, doorways, freeAlong, inDoorway, keptClear, meets, openingsOn, openingSpan, roomEdges, spanOf, turnOf, without, type Edge, type Span } from "./space";
import { newUnit, withUnits } from "./place";

export const KITCHEN_LAYOUTS = [
  { id: "one", label: "One wall", hint: "Everything in a line" },
  { id: "galley", label: "Galley", hint: "Two walls facing each other" },
  { id: "l", label: "L-shape", hint: "Two walls that meet" },
  { id: "u", label: "U-shape", hint: "Three walls" },
  { id: "l-island", label: "L-shape with island", hint: "For rooms from about 3.6 m wide" },
  { id: "one-island", label: "One wall with island", hint: "For rooms from about 3.4 m deep" },
] as const;
export type KitchenLayout = (typeof KITCHEN_LAYOUTS)[number]["id"];

const FLOOR: Span = { from: 0, to: 900 };
const WIDTHS = [1_000, 900, 800, 600, 500, 450, 400, 300];

/** Widths that fill a length as closely as possible, using as few units as it can. */
export function fill(length: number): number[] {
  const n = Math.floor(length / 50);
  const best: (number[] | null)[] = [[]];
  for (let i = 1; i <= n; i++) {
    best[i] = null;
    for (const w of WIDTHS) {
      const rest = w / 50 <= i ? best[i - w / 50] : null;
      if (rest && (!best[i] || rest.length + 1 < best[i]!.length)) best[i] = [w, ...rest];
    }
  }
  for (let i = n; i > 0; i--) if (best[i]) return best[i]!;
  return [];
}

type Stretch = { e: Edge; from: number; to: number };

export function autoKitchen(doc: PlanDoc, k: Kitchen, layout: KitchenLayout, inRoom?: Room): Kitchen {
  const rooms = findRooms(doc);
  const room = inRoom ?? rooms.find((r) => /kitchen/i.test(r.label?.text ?? "")) ?? [...rooms].sort((a, b) => b.area - a.area)[0];
  if (!room) return k;
  const start = withUnits(k, []);
  const edges = roomEdges(doc, room);
  const n = edges.length;
  const doors = doorways(doc);
  const free = (i: number) => without(freeAlong(doc, start, edges[i % n], FLOOR, 600), keptClear(doors, edges[i % n], 600));
  const longest = (i: number) => Math.max(0, ...free(i).map((f) => f.to - f.from));
  const windows = (i: number) => openingsOn(doc, edges[i % n]).some((o) => openingSpan(o.o).from > 0);
  /** Free right up to the corner at the end of wall `i`, on both walls. */
  const corner = (i: number) => free(i).some((f) => f.to > edges[i % n].length - 1 && f.to - f.from >= 1_200) && free(i + 1).some((f) => f.from < 1 && f.to >= 1_200);
  const order = Array.from({ length: n }, (_, i) => i);
  const score = (i: number) => longest(i) + (windows(i) ? 700 : 0);

  let walls: number[] = [[...order].sort((a, b) => score(b) - score(a))[0]];
  if (layout === "galley") {
    const facing = (i: number) => order.filter((j) => edges[i].dir.x * edges[j].dir.x + edges[i].dir.y * edges[j].dir.y < -0.98).sort((a, b) => longest(b) - longest(a))[0];
    const pair = order.filter((i) => facing(i) !== undefined).sort((a, b) => Math.min(longest(b), longest(facing(b)!)) - Math.min(longest(a), longest(facing(a)!)))[0];
    if (pair !== undefined) walls = [pair, facing(pair)!];
  } else if (layout === "l" || layout === "l-island" || layout === "u") {
    const two = order.filter(corner).sort((a, b) => score(b) + score(b + 1) - score(a) - score(a + 1));
    const three = order.filter((i) => corner(i) && corner(i + 1) && edges[(i + 1) % n].length >= 2_600).sort((a, b) => score(b + 1) + longest(b) + longest(b + 2) - score(a + 1) - longest(a) - longest(a + 2));
    if (layout === "u" && three.length) walls = [three[0], three[0] + 1, three[0] + 2];
    else if (two.length) walls = [two[0], two[0] + 1];
  }

  const units: Unit[] = [];
  const kit = () => withUnits(k, units);
  const put = (type: string, e: Edge, s: number, w?: number, change: Partial<Unit> = {}) => {
    const base = newUnit(k, type, doc.settings.ceiling);
    const u: Unit = { ...base, ...(w && { w }), ...change };
    const placed = { ...u, ...round(against(e, s, u.d)), r: turnOf(e) };
    if (units.some((o) => clash(kit(), placed, o)) || inDoorway(doors, placed)) return null;
    units.push(placed);
    return placed;
  };

  // Corners first. The unit stands on the second wall and its leg runs back along the first.
  const taken = walls.map(() => ({ from: 0, to: 0 }));
  const joined = layout !== "galley";
  for (let i = 0; joined && i + 1 < walls.length; i++) {
    const e = edges[walls[i + 1] % n];
    if (put("corner-l", e, 450)) {
      taken[i].to = 900;
      taken[i + 1].from = 900;
    }
  }
  const stretches = walls.map((w, i): Stretch => {
    const e = edges[w % n];
    const lo = taken[i].from;
    const hi = e.length - taken[i].to;
    const f = free(w).map((x) => ({ from: Math.max(x.from, lo), to: Math.min(x.to, hi) })).sort((a, b) => b.to - b.from - (a.to - a.from))[0] ?? { from: 0, to: 0 };
    return { e, ...f };
  });

  // Tall units go at the open end, where they don't cut the worktop in two.
  const total = stretches.reduce((t, s) => t + Math.max(0, s.to - s.from), 0);
  const first = stretches[0];
  const last = stretches[stretches.length - 1];
  const clear = (s: Stretch, from: number, to: number) => freeAlong(doc, start, s.e, { from: 0, to: 2_200 }, 600).some((f) => f.from <= from + 1 && f.to >= to - 1);
  let ovenTower = false;
  const talls: string[] = total >= 4_200 ? ["fridge-tall", "oven-double"] : total >= 2_800 ? ["fridge-tall"] : [];
  const island = layout.endsWith("island");
  for (const type of talls) {
    // At the start of the first wall, or the end of the last, whichever is longer.
    const spots = joined && walls.length > 1 ? [first, last].sort((a, b) => b.to - b.from - (a.to - a.from)) : [first];
    for (const s of spots) {
      const atStart = s === first;
      const [from, to] = atStart ? [s.from, s.from + 600] : [s.to - 600, s.to];
      if (s.to - s.from < 1_800 || !clear(s, from, to) || !put(type, s.e, (from + to) / 2)) continue;
      if (atStart) s.from += 600;
      else s.to -= 600;
      if (type === "oven-double") ovenTower = true;
      break;
    }
  }

  // The sink goes under a window if there is one, and the hob on another wall or the island.
  const windowAt = stretches.map((s) => openingsOn(doc, s.e).filter((o) => openingSpan(o.o).from > 0 && (o.from + o.to) / 2 > s.from && (o.from + o.to) / 2 < s.to)[0]);
  const byLength = stretches.map((_, i) => i).sort((a, b) => stretches[b].to - stretches[b].from - (stretches[a].to - stretches[a].from));
  const sinkOn = windowAt.findIndex(Boolean) >= 0 ? windowAt.findIndex(Boolean) : byLength[0];
  const islandHob = island;
  const hobOn = islandHob ? -1 : (byLength.find((i) => i !== sinkOn && stretches[i].to - stretches[i].from >= 900) ?? sinkOn);
  const hood: { e: Edge; s: number }[] = [];
  stretches.forEach((s, i) => {
    const length = s.to - s.from;
    if (length < 300) return;
    const fixed: { type: string; at: number; w: number }[] = [];
    const clampAt = (at: number, w: number) => Math.min(s.to - w / 2, Math.max(s.from + w / 2, at));
    if (i === sinkOn) {
      const w = windowAt[i];
      const at = w ? (w.from + w.to) / 2 : i === hobOn ? s.from + length * 0.28 : (s.from + s.to) / 2;
      // Leave a gap that units fit: a whole number of 50s, and nothing under 300.
      const left = Math.round((clampAt(at, 600) - 300 - s.from) / 50) * 50;
      fixed.push({ type: "base-sink", at: s.from + (left < 300 ? 0 : left) + 300, w: 600 });
    }
    if (i === hobOn) {
      const from = fixed[0] ? fixed[0].at + 300 : s.from;
      const room = s.to - from;
      if (room >= 900 || (!fixed[0] && room >= 600)) {
        const left = fixed[0] ? Math.max(600, Math.round((room - 600) / 2 / 50) * 50) : Math.round((room - 600) / 2 / 50) * 50;
        const at = Math.min(from + (left < 300 ? 0 : left) + 300, s.to - 300);
        fixed.push({ type: ovenTower ? "base-hob" : "oven-under", at, w: 600 });
        hood.push({ e: s.e, s: at });
      }
    }
    for (const f of fixed) put(f.type, s.e, f.at, f.w);
    // Everything between.
    let dish = i === sinkOn;
    let drawers = true;
    const gaps = [s.from, ...fixed.flatMap((f) => [f.at - f.w / 2, f.at + f.w / 2]), s.to];
    for (let g = 0; g + 1 < gaps.length; g += 2) {
      let at = gaps[g];
      const end = gaps[g + 1];
      // The dishwasher goes right beside the sink, wherever there's space.
      const beforeSink = dish && fixed[0] && Math.abs(end - (fixed[0].at - 300)) < 2 && end - at >= 600;
      const afterSink = dish && fixed[0] && Math.abs(at - (fixed[0].at + 300)) < 2 && end - at >= 600;
      let stop = end;
      if (afterSink) {
        put("dishwasher-built", s.e, at + 300, 600);
        at += 600;
        dish = false;
      } else if (beforeSink) {
        put("dishwasher-built", s.e, end - 300, 600);
        stop = end - 600;
        dish = false;
      }
      for (const w of fill(stop - at)) {
        put(w === 300 ? "base-pullout" : drawers && w >= 400 ? "base-drawers" : "base-door", s.e, at + w / 2, w);
        drawers = !drawers;
        at += w;
      }
      // Anything left is too thin for a unit: a filler hides it.
      if (stop - at >= 20 && stop - at < 300) put("filler", s.e, at + (stop - at) / 2, Math.floor(stop - at));
    }
  });

  // Wall units over the base units, clear of windows.
  for (const h of hood) {
    const u = newUnit(k, "hood", doc.settings.ceiling);
    // Not over a window: the checks will say it still needs one.
    if (!openingsOn(doc, h.e).some((o) => meets(openingSpan(o.o), spanOf(k, u)) && o.from < h.s + u.w / 2 && o.to > h.s - u.w / 2)) put("hood", h.e, h.s);
  }
  for (const u of units.filter((x) => x.type === "corner-l")) {
    const e = edges.find((x) => turnOf(x) === u.r)!;
    if (!openingsOn(doc, e).some((o) => o.from < 620 && openingSpan(o.o).to > k.heights.wall)) put("corner-wall-l", e, 310);
  }
  const corners = edges.flatMap((e) => (units.some((u) => u.type === "corner-wall-l" && turnOf(e) === u.r) ? [e] : []));
  for (const s of stretches) {
    const lo = corners.includes(s.e) ? 620 : s.from;
    for (const f of freeAlong(doc, kit(), s.e, { from: k.heights.wall, to: k.heights.wall + 720 }, 320)) {
      const from = Math.max(f.from, lo);
      // Up to a wall unit in the corner, or to where the floor units stop.
      const to = f.to > s.to && f.to < s.e.length - 600 ? f.to : Math.min(f.to, s.to);
      const widths = fill(to - from);
      // Any odd space goes at the end away from the corner.
      let at = f.to > s.to - 1 && from > lo ? to - widths.reduce((a, b) => a + b, 0) : from;
      for (const w of widths) {
        put("wall-door", s.e, at + w / 2, w);
        at += w;
      }
    }
  }

  if (island) {
    const main = walls.length > 1 ? edges[walls.map((w) => w % n).sort((a, b) => edges[b].length - edges[a].length)[0]] : edges[walls[0] % n];
    const across = Math.max(...room.outline.map((p) => (p.x - main.a.x) * main.n.x + (p.y - main.a.y) * main.n.y));
    // Base units, a walkway, the island with its breakfast bar, and room to pass behind.
    const space = main.length - (walls.length > 1 ? 600 + 1_000 : 900) - 900;
    const count = Math.min(3, Math.floor(space / 800));
    const before = units.length;
    if (across >= 600 + 1_000 + 880 + 800 && count >= 2) {
      const mid = walls.length > 1 ? (edges[walls[0] % n] === main ? (main.length - 1_600 + 900) / 2 : (1_600 + main.length - 900) / 2) : main.length / 2;
      const r = (turnOf(main) + 180) % 360;
      for (let i = 0; i < count; i++) {
        const c: Pt = add(add(main.a, mul(main.dir, mid + (i - (count - 1) / 2) * 800)), mul(main.n, 600 + 1_050 + 290));
        const type = i === Math.floor(count / 2) ? "base-hob" : "base-pan";
        units.push({ ...newUnit(k, type), w: 800, ...(type === "base-hob" && { top: "hob-venting" }), ...round(c), r, island: true, bar: 300 });
      }
    }
    // An island in front of a door is no use to anyone.
    if (units.slice(before).some((u) => inDoorway(doors, u))) units.length = before;
  }
  return withUnits(k, units);
}

/** Without walls all round there is no room to fit a kitchen into. */
export const layoutNeedsRoom = (doc: PlanDoc) => findRooms(doc).length === 0;
