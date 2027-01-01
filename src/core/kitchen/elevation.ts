/** Front views: each wall with its units, and each side of an island, as you'd see them standing in the room. */
import { dot, rotate } from "@/core/floorplan/geometry";
import { openingType } from "@/core/floorplan/catalogue";
import type { PlanDoc } from "@/core/floorplan/plan";
import { unitType } from "./catalogue";
import type { Kitchen, Unit } from "./model";
import { along, bottomOf, edgeBehind, edgesOf, openingsOn, openingSpan, toWorld, turnOf, type Edge } from "./space";
import { splashPieces } from "./tops";

export type ViewUnit = { unit: Unit; x: number; y: number };
export type WallView = {
  id: string;
  label: string;
  /** Null for an island. */
  edge: Edge | null;
  r: number;
  width: number;
  height: number;
  /** Left edge and bottom of each unit, from the left of the view and up from the floor. */
  units: ViewUnit[];
  openings: { x: number; w: number; y: number; h: number; window: boolean; label: string }[];
  splash: { x: number; y: number; w: number; h: number }[];
};

export function wallViews(doc: PlanDoc, k: Kitchen): WallView[] {
  const edges = edgesOf(doc);
  const splash = splashPieces(doc, k, edges);
  const views: WallView[] = [];
  const free: Unit[] = [];
  const byEdge = new Map<Edge, Unit[]>();
  for (const u of k.units) {
    if (u.type === "stool") continue;
    const e = edgeBehind(edges, u);
    if (e) byEdge.set(e, [...(byEdge.get(e) ?? []), u]);
    else free.push(u);
  }
  // A corner unit is part of the wall beside it too.
  for (const u of k.units.filter((x) => unitType(x.type).corner === "L")) {
    const mid = toWorld(u, { x: u.flip ? u.w / 2 : -u.w / 2, y: 0 });
    const side = edges.find((e) => Math.abs(along(e, mid).out) < 40 && along(e, mid).s > 0 && along(e, mid).s < e.length && turnOf(e) !== u.r);
    if (side && !byEdge.has(side)) byEdge.set(side, []);
  }
  for (const e of edges) {
    const mine = byEdge.get(e);
    if (!mine?.length) continue;
    views.push({
      id: `wall-${views.length}`,
      label: `Wall ${String.fromCharCode(65 + views.length)}`,
      edge: e,
      r: turnOf(e),
      width: Math.round(e.length),
      height: doc.settings.ceiling,
      units: mine.map((u) => ({ unit: u, x: Math.round(along(e, u).s - u.w / 2), y: bottomOf(k, u) })).sort((a, b) => a.x - b.x),
      openings: openingsOn(doc, e).map((o) => ({ x: Math.round(o.from), w: o.o.w, y: openingSpan(o.o).from, h: openingSpan(o.o).to - openingSpan(o.o).from, window: openingSpan(o.o).from > 0 || openingType(o.o.type).category === "windows", label: openingType(o.o.type).label })),
      splash: splash.filter((p) => p.edge === e).map((p) => ({ x: p.s, y: p.z, w: p.w, h: p.h })),
    });
  }
  // Free-standing units that face the same way, in a line.
  const groups: Unit[][] = [];
  for (const u of free) {
    const line = (x: Unit) => dot(x, rotate({ x: 0, y: 1 }, u.r)) + x.d / 2;
    const g = groups.find((y) => Math.abs(y[0].r - u.r) < 2 && Math.abs(line(y[0]) - line(u)) < 400);
    if (g) g.push(u);
    else groups.push([u]);
  }
  groups.forEach((g, i) => {
    const s = (u: Unit) => dot(u, rotate({ x: 1, y: 0 }, u.r));
    const left = Math.min(...g.map((u) => s(u) - u.w / 2));
    const right = Math.max(...g.map((u) => s(u) + u.w / 2));
    views.push({ id: `island-${i}`, label: groups.length > 1 ? `Island, side ${i + 1}` : "Island", edge: null, r: g[0].r, width: Math.round(right - left), height: Math.min(doc.settings.ceiling, 1_200), units: g.map((u) => ({ unit: u, x: Math.round(s(u) - u.w / 2 - left), y: bottomOf(k, u) })).sort((a, b) => a.x - b.x), openings: [], splash: [] });
  });
  return views;
}
