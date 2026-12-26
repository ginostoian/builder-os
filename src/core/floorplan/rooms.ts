/** Finds the rooms: every area fully enclosed by walls, measured to the inside faces. */
import { add, angleOf, area, boxOf, cross, dist, dot, inside, lineCross, mul, near, normal, project, sub, turn, unit, type Pt } from "./geometry";
import type { Label, PlanDoc } from "./plan";

export type Room = {
  /** The inside faces of its walls, clockwise. */
  outline: Pt[];
  /** Square millimetres. */
  area: number;
  /** Millimetres, along the inside faces. */
  perimeter: number;
  /** A point well inside, for its name. */
  centre: Pt;
  /** The label that names it, if there is one. */
  label: Label | null;
};

type Edge = { to: number; t: number };

/** Walls to be removed don't enclose anything: the plan shows the rooms you'll end up with. */
export function findRooms(doc: Pick<PlanDoc, "walls" | "labels">): Room[] {
  const walls = doc.walls.filter((w) => w.kind !== "remove" && dist(w.a, w.b) > 1);
  const nodes: Pt[] = [];
  const nodeAt = (p: Pt) => {
    const i = nodes.findIndex((n) => near(n, p, 3));
    return i >= 0 ? i : nodes.push(p) - 1;
  };
  const graph: Edge[][] = [];
  const link = (i: number, j: number, t: number) => {
    if (i === j) return;
    for (const [from, to] of [[i, j], [j, i]]) {
      const edges = (graph[from] ??= []);
      const same = edges.find((e) => e.to === to);
      if (same) same.t = Math.max(same.t, t);
      else edges.push({ to, t });
    }
  };

  // Split each wall wherever another one meets or crosses it.
  for (const w of walls) {
    const d = sub(w.b, w.a);
    const cuts = [0, 1];
    for (const o of walls) {
      if (o === w) continue;
      for (const p of [o.a, o.b]) {
        const on = project(p, w.a, w.b);
        if (on.d <= 3) cuts.push(on.t);
      }
      const x = lineCross(w.a, d, o.a, sub(o.b, o.a));
      if (x && project(x, w.a, w.b).d < 1 && project(x, o.a, o.b).d < 1) cuts.push(project(x, w.a, w.b).t);
    }
    cuts.sort((p, q) => p - q);
    let last = nodeAt(w.a);
    for (const t of cuts) {
      const n = nodeAt(add(w.a, mul(d, t)));
      link(last, n, w.t);
      last = n;
    }
  }

  // Dead ends can't enclose anything.
  const queue = nodes.map((_, i) => i).filter((i) => graph[i]?.length === 1);
  while (queue.length) {
    const i = queue.pop()!;
    const only = graph[i][0];
    if (!only) continue;
    graph[i] = [];
    graph[only.to] = graph[only.to].filter((e) => e.to !== i);
    if (graph[only.to].length === 1) queue.push(only.to);
  }

  // Walk round every face, always taking the next wall round the corner.
  const angle = (i: number, j: number) => angleOf(sub(nodes[j], nodes[i]));
  const seen = new Set<string>();
  const rooms: Room[] = [];
  graph.forEach((edges, start) => {
    for (const first of edges) {
      const loop: { p: Pt; t: number }[] = [];
      let i = start;
      let e = first;
      while (!seen.has(`${i}>${e.to}`)) {
        seen.add(`${i}>${e.to}`);
        loop.push({ p: nodes[i], t: e.t });
        const back = angle(e.to, i);
        const next = graph[e.to].filter((x) => x.to !== i).map((x) => ({ x, turn: turn(back - angle(e.to, x.to)) })).sort((p, q) => p.turn - q.turn)[0]?.x ?? graph[e.to][0];
        i = e.to;
        e = next;
      }
      if (loop.length < 3 || area(loop.map((l) => l.p)) <= 0) continue;
      const outline = shrink(loop);
      const size = outline.length >= 3 ? area(outline) : 0;
      if (size < 50_000) continue;
      rooms.push({ outline, area: size, perimeter: outline.reduce((s, p, k) => s + dist(p, outline[(k + 1) % outline.length]), 0), centre: middle(outline), label: null });
    }
  });

  rooms.sort((a, b) => a.area - b.area);
  const free = new Set(doc.labels);
  for (const r of rooms) {
    const name = doc.labels.find((l) => free.has(l) && inside(l, r.outline)) ?? null;
    if (name) free.delete(name);
    r.label = name;
  }
  return rooms.sort((a, b) => b.area - a.area);
}

/** Move each side in by half its wall's thickness. */
function shrink(loop: { p: Pt; t: number }[]): Pt[] {
  const sides = loop.map((l, i) => {
    const d = unit(sub(loop[(i + 1) % loop.length].p, l.p));
    const n = mul(normal(d), l.t / 2);
    return { d, from: add(l.p, n), to: add(loop[(i + 1) % loop.length].p, n) };
  });
  const out: Pt[] = [];
  sides.forEach((s, i) => {
    const prev = sides[(i + sides.length - 1) % sides.length];
    if (Math.abs(cross(prev.d, s.d)) > 0.02) out.push(lineCross(prev.from, prev.d, s.from, s.d)!);
    // A straight run: no corner unless the wall gets thicker or thinner.
    else if (dot(prev.d, s.d) < 0 || !near(prev.to, s.from)) out.push(prev.to, s.from);
  });
  return out;
}

/** The centre of the shape, or the middle of its widest strip when that falls outside (an L-shaped room). */
function middle(poly: Pt[]): Pt {
  const a = area(poly);
  let c = { x: 0, y: 0 };
  poly.forEach((p, i) => {
    const q = poly[(i + 1) % poly.length];
    c = add(c, mul(add(p, q), cross(p, q)));
  });
  c = mul(c, 1 / (6 * a));
  const clear = (p: Pt) => Math.min(...poly.map((q, i) => project(p, q, poly[(i + 1) % poly.length]).d));
  if (inside(c, poly) && clear(c) > 500) return c;
  const b = boxOf(poly)!;
  let best = { p: c, d: inside(c, poly) ? clear(c) : -1 };
  for (let i = 1; i < 12; i++)
    for (let j = 1; j < 12; j++) {
      const p = { x: b.x + (b.w * i) / 12, y: b.y + (b.h * j) / 12 };
      if (inside(p, poly) && clear(p) > best.d) best = { p, d: clear(p) };
    }
  return best.p;
}

export type PlanTotals = { rooms: number; floor: number; perimeter: number; walls: number };

/** Whole-plan quantities. Wall area is before taking off doors and windows. */
export function planTotals(doc: PlanDoc, rooms = findRooms(doc)): PlanTotals {
  const floor = rooms.reduce((s, r) => s + r.area, 0);
  const perimeter = rooms.reduce((s, r) => s + r.perimeter, 0);
  return { rooms: rooms.length, floor, perimeter, walls: perimeter * doc.settings.ceiling };
}
