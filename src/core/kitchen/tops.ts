/** Worktops, plinths, end panels and splashbacks: everything that's worked out from where the units are. */
import { rotate, sub, type Pt } from "@/core/floorplan/geometry";
import type { PlanDoc } from "@/core/floorplan/plan";
import { unitType } from "./catalogue";
import { blindOf, legOf } from "./fronts";
import type { Front, Handle, Kitchen, Unit, Worktop } from "./model";
import { along, edgeBehind, footprint, openingsOn, openingSpan, sideShows, spanOf, toWorld, worktopTop, type Edge, type Rect } from "./space";

// ── How each unit looks ──────────────────────────────────────────────────────

export function frontOf(k: Kitchen, u: Unit): Front {
  const f = k.style.fronts;
  const m = unitType(u.type).mount;
  return u.front ?? (u.island ? f.island : m === "wall" ? f.wall : m === "tall" || u.type === "panel-tall" ? f.tall : undefined) ?? f.base;
}
export const handleOf = (k: Kitchen, u: Unit): Handle => u.handle ?? k.style.handle;
export const worktopOf = (k: Kitchen, u: Unit): Worktop => (u.island && k.style.islandTop) || k.style.worktop;

// ── Worktops ─────────────────────────────────────────────────────────────────

export const hasWorktop = (u: Unit) => ["base", "under"].includes(unitType(u.type).mount);
/** Worktops stick out this far past the doors. */
export const OVERHANG = 20;

/** The worktop over one unit, in the unit's own space. Neighbours' pieces meet edge to edge. */
export function topRects(doc: PlanDoc, k: Kitchen, u: Unit, edges: Edge[]): Rect[] {
  if (!hasWorktop(u)) return [];
  const deep = (d: number) => (d >= 560 && d <= 600 ? 600 : d + OVERHANG);
  if (unitType(u.type).corner === "L") {
    const leg = legOf(u) + OVERHANG;
    return [{ x: -u.w / 2, y: -u.d / 2, w: u.w, h: leg }, { x: u.flip ? u.w / 2 - leg : -u.w / 2, y: -u.d / 2 + leg, w: leg, h: u.d - leg }];
  }
  const back = u.island ? (u.bar ?? OVERHANG) : (u.bar ?? 0);
  // Another unit right behind: no overhang between them.
  const behind = back && k.units.some((o) => o.id !== u.id && hasWorktop(o) && footprint(o).some((r) => holds(o, r, toWorld(u, { x: 0, y: -u.d / 2 - 15 }))));
  const l = u.island && sideShows(doc, k, u, "l", edges) ? OVERHANG : 0;
  const r = u.island && sideShows(doc, k, u, "r", edges) ? OVERHANG : 0;
  const b = behind ? 0 : back;
  return [{ x: -u.w / 2 - l, y: -u.d / 2 - b, w: u.w + l + r, h: deep(u.d) + b }];
}
const holds = (o: Unit, r: Rect, p: Pt) => {
  const q = rotate(sub(p, o), -o.r);
  return q.x >= r.x && q.x <= r.x + r.w && q.y >= r.y && q.y <= r.y + r.h;
};

/** A length of worktop you'd order: pieces in a line, side by side. */
export type Run = { worktop: Worktop; length: number; depth: number; units: string[] };

export function worktopRuns(doc: PlanDoc, k: Kitchen, edges: Edge[]): Run[] {
  type Piece = { u: Unit; from: number; to: number; back: number; depth: number; r: number };
  const pieces = k.units.flatMap((u): Piece[] =>
    topRects(doc, k, u, edges).map((rect, i) => {
      // The second leg of a corner runs the other way.
      const turned = i === 1;
      const r = Math.round(u.r + (turned ? 90 : 0)) % 180;
      const c = [[rect.x, rect.y], [rect.x + rect.w, rect.y + rect.h]].map(([x, y]) => rotate(toWorld(u, { x, y }), -r));
      const ys = c.map((p) => p.y);
      const xs = c.map((p) => p.x);
      return { u, r, from: Math.min(...xs), to: Math.max(...xs), back: Math.min(...ys), depth: Math.max(...ys) - Math.min(...ys) };
    }),
  );
  const runs: (Run & { at: Piece })[] = [];
  for (const p of pieces.sort((a, b) => a.r - b.r || a.back - b.back || a.from - b.from)) {
    const w = worktopOf(k, p.u);
    const run = runs.find((x) => x.at.r === p.r && Math.abs(x.at.back - p.back) < 30 && Math.abs(x.depth - p.depth) < 30 && Math.abs(x.at.to - p.from) < 12 && x.worktop === w);
    if (run) {
      run.at = { ...run.at, to: p.to };
      run.length += p.to - p.from;
      run.units.push(p.u.id);
    } else runs.push({ worktop: w, length: p.to - p.from, depth: p.depth, units: [p.u.id], at: p });
  }
  return runs.map(({ worktop, length, depth, units }) => ({ worktop, length: Math.round(length), depth: Math.round(depth), units }));
}

// ── Plinths and end panels ───────────────────────────────────────────────────

const onLegs = (u: Unit) => ["base", "tall"].includes(unitType(u.type).mount);
const isPanel = (u: Unit) => unitType(u.type).layout === "panel";
/** Units whose sides get a panel to match the doors. */
const hasSides = (u: Unit) => !unitType(u.type).bare && !isPanel(u) && !unitType(u.type).id.startsWith("filler");

export type Side = "l" | "r";
export function endPanels(doc: PlanDoc, k: Kitchen, u: Unit, edges: Edge[]): Side[] {
  return k.style.ends && hasSides(u) ? (["l", "r"] as const).filter((s) => sideShows(doc, k, u, s, edges)) : [];
}
/** The back of an island needs covering too. */
export const showsBack = (u: Unit, edges: Edge[], k: Kitchen) => Boolean(u.island) && hasSides(u) && !edgeBehind(edges, u) && !k.units.some((o) => o.id !== u.id && footprint(o).some((r) => holds(o, r, toWorld(u, { x: 0, y: -u.d / 2 - 15 }))));

/** Plinth along the front, and back into the room where a side shows. Millimetres. */
export function plinthLength(doc: PlanDoc, k: Kitchen, u: Unit, edges: Edge[]): number {
  if (!onLegs(u)) return 0;
  const t = unitType(u.type);
  const face = t.corner === "L" ? u.w - legOf(u) + (u.d - legOf(u)) : t.corner === "blind" ? u.w - blindOf(u) : u.w;
  const sides = (["l", "r"] as const).filter((s) => hasSides(u) && sideShows(doc, k, u, s, edges)).length;
  return face + sides * (u.d - 60) + (showsBack(u, edges, k) ? u.w : 0);
}

// ── Splashback ───────────────────────────────────────────────────────────────

/** A piece of splashback on a wall: `s` along the wall, `z` up it. */
export type WallPiece = { edge: Edge; s: number; z: number; w: number; h: number };
export const UPSTAND = 100;

export function splashPieces(doc: PlanDoc, k: Kitchen, edges: Edge[]): WallPiece[] {
  const kind = k.style.splash.kind;
  if (kind === "none") return [];
  const out: WallPiece[] = [];
  for (const u of k.units) {
    const t = unitType(u.type);
    if (!hasWorktop(u) && u.type !== "range") continue;
    const sides: { e: Edge; from: number; to: number }[] = [];
    const e = edgeBehind(edges, u);
    if (e) {
      const s = along(e, u).s;
      sides.push({ e, from: s - u.w / 2, to: s + u.w / 2 });
    }
    // A corner unit has a second wall along its leg.
    if (t.corner === "L" && e) {
      const mid = toWorld(u, { x: u.flip ? u.w / 2 : -u.w / 2, y: 0 });
      const side = edges.find((x) => x !== e && Math.abs(along(x, mid).out) < 40 && along(x, mid).s > 0 && along(x, mid).s < x.length && Math.abs(x.dir.x * e.dir.x + x.dir.y * e.dir.y) < 0.1);
      if (side) sides.push({ e: side, from: along(side, mid).s - u.d / 2, to: along(side, mid).s + u.d / 2 });
    }
    const z = worktopTop(k, u);
    for (const { e: edge, from, to } of sides) {
      if (kind === "upstand") {
        if (hasWorktop(u)) out.push({ edge, s: from, z, w: to - from, h: UPSTAND });
        continue;
      }
      // Up to whatever hangs above, in strips, leaving out doors and windows.
      const above = k.units.filter((o) => unitType(o.type).mount === "wall" && o.type !== "shelf").flatMap((o) => footprint(o).map((r) => {
        const c = [[r.x, r.y], [r.x + r.w, r.y + r.h]].map(([x, y]) => along(edge, toWorld(o, { x, y })));
        return { from: Math.min(c[0].s, c[1].s), to: Math.max(c[0].s, c[1].s), out: Math.min(c[0].out, c[1].out), z: spanOf(k, o).from };
      })).filter((o) => Math.abs(o.out) < 60);
      const holes = openingsOn(doc, edge).map((o) => ({ from: o.from, to: o.to, ...{ lo: openingSpan(o.o).from, hi: openingSpan(o.o).to } }));
      const cuts = [...new Set([from, to, ...above.flatMap((a) => [a.from, a.to]), ...holes.flatMap((h) => [h.from, h.to])])].filter((c) => c >= from - 1 && c <= to + 1).sort((a, b) => a - b);
      for (let i = 0; i + 1 < cuts.length; i++) {
        const [a, b] = [cuts[i], cuts[i + 1]];
        if (b - a < 2) continue;
        const m = (a + b) / 2;
        const hang = above.filter((o) => m > o.from && m < o.to).map((o) => o.z);
        // Behind a chimney extractor it carries on up to the wall units' height.
        const ceiling = Math.max(k.heights.wall, hang.length ? Math.min(...hang) : 0);
        const hole = holes.find((h) => m > h.from && m < h.to);
        const top = hole && hole.lo < ceiling ? hole.lo : hang.length && Math.min(...hang) < ceiling ? Math.min(...hang) : ceiling;
        if (top - z > 10) out.push({ edge, s: a, z, w: b - a, h: top - z });
      }
    }
  }
  return out;
}


