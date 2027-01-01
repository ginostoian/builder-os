/** Where units stand: their footprints, heights, the walls they back onto, and the free space left along them. */
import { openingType } from "@/core/floorplan/catalogue";
import { add, angleOf, area, cross, dist, dot, inside as within, mul, normal, project, rotate, sub, turn, unit as unitVec, type Pt } from "@/core/floorplan/geometry";
import type { Opening, PlanDoc } from "@/core/floorplan/plan";
import { findRooms, type Room } from "@/core/floorplan/rooms";
import { wallDir, wallLength } from "@/core/floorplan/walls";
import { unitType } from "./catalogue";
import { legOf } from "./fronts";
import { BASE_HEIGHT, type Kitchen, type Unit } from "./model";

/** In the unit's own space: x to the right as you face it, y from its back (-d/2) to its front. */
export type Rect = { x: number; y: number; w: number; h: number };
export type Span = { from: number; to: number };

/** The floor it covers: one rectangle, or two for an L-shaped corner. */
export function footprint(u: Unit): Rect[] {
  const full = { x: -u.w / 2, y: -u.d / 2, w: u.w, h: u.d };
  if (unitType(u.type).corner !== "L") return [full];
  const leg = legOf(u);
  return [{ ...full, h: leg }, { x: u.flip ? u.w / 2 - leg : -u.w / 2, y: -u.d / 2 + leg, w: leg, h: u.d - leg }];
}
export const toWorld = (u: Pick<Unit, "x" | "y" | "r">, p: Pt): Pt => add(u, rotate(p, u.r));
export const corners = (u: Pick<Unit, "x" | "y" | "r">, r: Rect): Pt[] =>
  [[r.x, r.y], [r.x + r.w, r.y], [r.x + r.w, r.y + r.h], [r.x, r.y + r.h]].map(([x, y]) => toWorld(u, { x, y }));
export const outline = (u: Unit): Pt[] => footprint(u).flatMap((r) => corners(u, r));

export const worktopBottom = (k: Kitchen) => k.heights.plinth + BASE_HEIGHT;
export const worktopTop = (k: Kitchen, u?: Pick<Unit, "island">) => worktopBottom(k) + (u?.island && k.style.islandTop ? k.style.islandTop : k.style.worktop).t;

/** Bottom of the cabinet or appliance itself. */
export function bottomOf(k: Kitchen, u: Unit): number {
  const m = unitType(u.type).mount;
  return m === "wall" ? (u.z ?? k.heights.wall) : m === "base" || m === "tall" ? k.heights.plinth : 0;
}
/** The height it takes up in the room, legs and worktop included. */
export function spanOf(k: Kitchen, u: Unit): Span {
  const m = unitType(u.type).mount;
  if (m === "wall") return { from: bottomOf(k, u), to: bottomOf(k, u) + u.h };
  if (m === "base" || m === "under") return { from: 0, to: worktopTop(k, u) };
  return { from: 0, to: bottomOf(k, u) + u.h };
}
export const meets = (a: Span, b: Span, slack = 2) => a.from < b.to - slack && b.from < a.to - slack;

/** Whether two sets of corners (convex shapes) overlap. Places are in whole millimetres, so 2 is rounding and 3 is real. */
export function overlaps(a: Pt[], b: Pt[], slack = 2): boolean {
  for (const poly of [a, b]) {
    for (let i = 0; i < poly.length; i++) {
      const n = unitVec(normal(sub(poly[(i + 1) % poly.length], poly[i])));
      const on = (q: Pt[]) => q.map((p) => dot(p, n));
      const [x, y] = [on(a), on(b)];
      if (Math.max(...x) <= Math.min(...y) + slack || Math.max(...y) <= Math.min(...x) + slack) return false;
    }
  }
  return true;
}
export const clash = (k: Kitchen, a: Unit, b: Unit) => meets(spanOf(k, a), spanOf(k, b)) && footprint(a).some((p) => footprint(b).some((q) => overlaps(corners(a, p), corners(b, q))));

// ── Doors and windows, up the wall ───────────────────────────────────────────

/** How high a door or window starts and ends. Plans drawn before this was recorded use the usual sizes. */
export function openingSpan(o: Opening): Span {
  const window = openingType(o.type).category === "windows";
  const sill = o.sill ?? (window ? 1_050 : 0);
  return { from: sill, to: sill + (o.h ?? (window ? 1_050 : 2_040)) };
}

// ── The walls of a room, from inside ─────────────────────────────────────────

/** One wall face as you look at it from the room. It runs from `a` along `dir`, and `n` points into the room. */
export type Edge = { a: Pt; dir: Pt; n: Pt; length: number; wallId: string | null };

const wallBehind = (doc: PlanDoc, a: Pt, dir: Pt, length: number) => {
  const mid = add(a, mul(dir, length / 2));
  return doc.walls.find((w) => w.kind !== "remove" && Math.abs(cross(wallDir(w), dir)) < 0.02 && project(mid, w.a, w.b).d < w.t / 2 + 20)?.id ?? null;
};

export function roomEdges(doc: PlanDoc, room: Room): Edge[] {
  // Corners where the wall doesn't turn (another wall meets it outside) aren't corners from in here.
  const pts = room.outline.filter((p, i, all) => {
    const before = all[(i + all.length - 1) % all.length];
    const after = all[(i + 1) % all.length];
    return Math.abs(cross(unitVec(sub(p, before)), unitVec(sub(after, p)))) > 0.01;
  });
  const way = area(pts) > 0 ? pts : [...pts].reverse();
  return way.map((a, i) => {
    const b = way[(i + 1) % way.length];
    const dir = unitVec(sub(b, a));
    return { a, dir, n: normal(dir), length: dist(a, b), wallId: wallBehind(doc, a, dir, dist(a, b)) };
  });
}

/** Every wall face units can stand against. Where nothing's closed in, both sides of each wall. */
export function edgesOf(doc: PlanDoc, rooms: Room[] = findRooms(doc)): Edge[] {
  const inside = rooms.flatMap((r) => roomEdges(doc, r));
  const covered = new Set(inside.map((e) => e.wallId));
  const loose = doc.walls
    .filter((w) => w.kind !== "remove" && !covered.has(w.id))
    .flatMap((w) => {
      const dir = wallDir(w);
      const n = normal(dir);
      return [
        { a: add(w.a, mul(n, w.t / 2)), dir, n, length: wallLength(w), wallId: w.id },
        { a: add(w.b, mul(n, -w.t / 2)), dir: mul(dir, -1), n: mul(n, -1), length: wallLength(w), wallId: w.id },
      ];
    });
  return [...inside, ...loose];
}

/** Turned to face the room from this wall. */
export const turnOf = (e: Edge) => turn(Math.round(angleOf(e.n) - 90));
/** How far along the wall, and how far out from it. */
export const along = (e: Edge, p: Pt) => ({ s: dot(sub(p, e.a), e.dir), out: dot(sub(p, e.a), e.n) });
/** The centre of something `d` deep standing against the wall, `s` along it. */
export const against = (e: Edge, s: number, d: number): Pt => add(e.a, add(mul(e.dir, s), mul(e.n, d / 2)));

export function openingsOn(doc: PlanDoc, e: Edge): { o: Opening; from: number; to: number }[] {
  return doc.openings.flatMap((o) => {
    const w = doc.walls.find((x) => x.id === o.wallId);
    if (!w || Math.abs(cross(wallDir(w), e.dir)) > 0.02) return [];
    const at = along(e, add(w.a, mul(wallDir(w), o.at)));
    if (Math.abs(at.out + w.t / 2) > 20) return [];
    return [{ o, from: at.s - o.w / 2, to: at.s + o.w / 2 }];
  });
}

/** Free lengths of a wall for something this deep and this high up. Doors, windows and other units are in the way. */
export function freeAlong(doc: PlanDoc, k: Kitchen, e: Edge, span: Span, depth: number, ignore?: string): Span[] {
  const taken: Span[] = openingsOn(doc, e).filter((x) => meets(openingSpan(x.o), span)).map(({ from, to }) => ({ from, to }));
  for (const u of k.units) {
    if (u.id === ignore || !meets(spanOf(k, u), span)) continue;
    for (const r of footprint(u)) {
      const c = corners(u, r).map((p) => along(e, p));
      const out = c.map((p) => p.out);
      if (Math.max(...out) <= 4 || Math.min(...out) >= depth - 4) continue;
      const s = c.map((p) => p.s);
      taken.push({ from: Math.min(...s), to: Math.max(...s) });
    }
  }
  return without([{ from: 0, to: e.length }], taken);
}

/** The wall a unit backs onto, if it does. */
export function edgeBehind(edges: Edge[], u: Unit): Edge | null {
  const back = toWorld(u, { x: 0, y: -u.d / 2 });
  return (
    edges.find((e) => {
      const p = along(e, back);
      return Math.abs(turn(turnOf(e) - u.r + 180) - 180) < 2 && Math.abs(p.out) < 60 && p.s > -5 && p.s < e.length + 5;
    }) ?? null
  );
}

/** Whether a side of a unit can be seen: nothing as big beside it, and no wall. */
export function sideShows(doc: PlanDoc, k: Kitchen, u: Unit, side: "l" | "r", edges: Edge[]): boolean {
  const s = side === "l" ? -1 : 1;
  const at = [-0.3, 0, 0.3].map((f) => toWorld(u, { x: s * (u.w / 2 + 12), y: u.d * f }));
  if (edges.some((e) => at.every((p) => { const q = along(e, p); return q.out < 30 && q.out > -60 && q.s > -30 && q.s < e.length + 30; }))) return false;
  const mine = { from: bottomOf(k, u), to: bottomOf(k, u) + u.h };
  return !k.units.some((o) => {
    if (o.id === u.id) return false;
    const t = unitType(o.type);
    const theirs = { from: bottomOf(k, o), to: bottomOf(k, o) + o.h };
    if ((t.bare && t.group === "extra") || theirs.from > mine.from + 60 || theirs.to < mine.to - 60) return false;
    return at.filter((p) => footprint(o).some((r) => { const q = rotate(sub(p, o), -o.r); return q.x >= r.x && q.x <= r.x + r.w && q.y >= r.y && q.y <= r.y + r.h; })).length >= 2;
  });
}

// ── Ways through ─────────────────────────────────────────────────────────────

/** Floor to leave clear just inside and outside a door. */
const CLEAR = 600;

/** How far each leaf of a hinged door swings, as points on the floor. */
function swing(doc: PlanDoc, o: Opening): Pt[] {
  const w = doc.walls.find((x) => x.id === o.wallId);
  const leaves = o.type === "door" || o.type === "door-front" ? [{ x: -o.w / 2, r: o.w, way: 1 }] : o.type === "door-double" ? [{ x: -o.w / 2, r: o.w / 2, way: 1 }, { x: o.w / 2, r: o.w / 2, way: -1 }] : [];
  if (!w || !leaves.length) return [];
  const turned = angleOf(sub(w.b, w.a));
  const at = add(w.a, mul(wallDir(w), o.at));
  return leaves.flatMap((l) =>
    Array.from({ length: 10 }, (_, i) => ((i * 10 + 1) * Math.PI) / 180).flatMap((a) =>
      [0.25, 0.5, 0.75, 0.98].map((f) => {
        // The same turns the plan's own door symbol makes.
        const p = { x: l.x + l.way * Math.cos(a) * l.r * f, y: w.t / 2 + Math.sin(a) * l.r * f };
        const mirrored = o.flip !== o.swap ? { x: -p.x, y: p.y } : p;
        return add(at, rotate(rotate(mirrored, o.swap ? 180 : 0), turned));
      }),
    ),
  );
}

/** Each way through a wall: the floor to leave clear on both sides, and where a hinged door swings. */
export function doorways(doc: PlanDoc): { id: string; ways: Pt[][]; swing: Pt[] }[] {
  return doc.openings.flatMap((o) => {
    const w = doc.walls.find((x) => x.id === o.wallId);
    if (!w || openingType(o.type).category !== "doors") return [];
    const frame = { ...add(w.a, mul(wallDir(w), o.at)), r: angleOf(sub(w.b, w.a)) };
    return [{ id: o.id, ways: [w.t / 2, -w.t / 2 - CLEAR].map((y) => corners(frame, { x: -o.w / 2 + 20, y, w: o.w - 40, h: CLEAR })), swing: swing(doc, o) }];
  });
}
export const inDoorway = (doors: ReturnType<typeof doorways>, u: Unit) => footprint(u).some((r) => { const c = corners(u, r); return doors.some((d) => d.ways.some((w) => overlaps(c, w, 20)) || d.swing.some((p) => within(p, c))); });

/** Lengths of a wall that doors in the other walls need: the way through them, and their swing. */
export function keptClear(doors: ReturnType<typeof doorways>, e: Edge, depth: number): Span[] {
  const strip = [[0, 1], [e.length, 1], [e.length, depth], [0, depth]].map(([s, out]) => add(e.a, add(mul(e.dir, s), mul(e.n, out))));
  return doors.flatMap((d) => {
    const s = [...d.ways.filter((w) => overlaps(w, strip, 20)).flat(), ...d.swing.filter((p) => within(p, strip))].map((p) => along(e, p).s);
    return s.length ? [{ from: Math.min(...s), to: Math.max(...s) }] : [];
  });
}
/** What's left of some lengths once others are taken out. */
export const without = (free: Span[], taken: Span[]): Span[] =>
  taken.reduce((all, t) => all.flatMap((f) => (t.to <= f.from || t.from >= f.to ? [f] : [{ from: f.from, to: t.from }, { from: t.to, to: f.to }].filter((x) => x.to - x.from > 1))), free);
