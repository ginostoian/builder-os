/** Every change you can make to a plan. Each takes a document and returns the next one, so undo is just keeping the old one. */
import { itemType, openingType } from "./catalogue";
import { add, angleOf, dist, inside, mul, near, normal, project, rotate, round, sub, turn, unit, type Pt } from "./geometry";
import { newKey, PLAN_LIMITS, type Item, type Label, type Opening, type PlanDoc, type Wall, type WallKind } from "./plan";
import { findRooms, type Room } from "./rooms";
import { itemCorners } from "./scene";
import { clampOpening, keepOpenings, moveCorners, slideWall, wallDir, wallLength } from "./walls";

export type Kind = "wall" | "opening" | "item" | "label";
export type Ref = { kind: Kind; id: string };
export const sameRef = (a: Ref, b: Ref) => a.kind === b.kind && a.id === b.id;

const LIST = { wall: "walls", opening: "openings", item: "items", label: "labels" } as const;
export const getEntity = (doc: PlanDoc, ref: Ref) => (doc[LIST[ref.kind]] as { id: string }[]).find((x) => x.id === ref.id);
export const hasRoomFor = (doc: PlanDoc, kind: Kind) => doc[LIST[kind]].length < PLAN_LIMITS[LIST[kind]];

/** The shortest wall worth keeping. */
const MIN_WALL = 50;

export function addWall(doc: PlanDoc, a: Pt, b: Pt, t: number, kind: WallKind = "existing"): PlanDoc {
  const wall: Wall = { id: newKey(), a: round(a), b: round(b), t, kind };
  if (wallLength(wall) < MIN_WALL || !hasRoomFor(doc, "wall")) return doc;
  // Drawing over a wall that's already there does nothing.
  if (doc.walls.some((w) => (near(w.a, wall.a) && near(w.b, wall.b)) || (near(w.a, wall.b) && near(w.b, wall.a)))) return doc;
  return { ...doc, walls: [...doc.walls, wall] };
}

/** Four walls between two opposite corners of their centre lines. */
export function addRoom(doc: PlanDoc, p: Pt, q: Pt, t: number, kind: WallKind = "existing"): PlanDoc {
  if (Math.abs(p.x - q.x) < 300 || Math.abs(p.y - q.y) < 300) return doc;
  const c = [p, { x: q.x, y: p.y }, q, { x: p.x, y: q.y }];
  return c.reduce((d, from, i) => addWall(d, from, c[(i + 1) % 4], t, kind), doc);
}

/** Cut a wall in two at a point, so each half can be moved, changed or deleted. */
export function splitWall(doc: PlanDoc, id: string, at: Pt): PlanDoc {
  const w = doc.walls.find((x) => x.id === id);
  if (!w || !hasRoomFor(doc, "wall")) return doc;
  const cut = round(project(at, w.a, w.b).p);
  const first = dist(w.a, cut);
  if (first < MIN_WALL || dist(cut, w.b) < MIN_WALL) return doc;
  const second = { ...w, id: newKey(), a: cut };
  const walls = doc.walls.flatMap((x) => (x.id === id ? [{ ...w, b: cut }, second] : [x]));
  const openings = doc.openings.map((o) => (o.wallId === id && o.at > first ? { ...o, wallId: second.id, at: Math.round(o.at - first) } : o));
  return keepOpenings({ ...doc, walls, openings });
}

export function patch<K extends Kind>(doc: PlanDoc, ref: { kind: K; id: string }, change: Partial<{ wall: Wall; opening: Opening; item: Item; label: Label }[K]>): PlanDoc {
  const list = LIST[ref.kind];
  const next = { ...doc, [list]: (doc[list] as { id: string }[]).map((x) => (x.id === ref.id ? { ...x, ...change } : x)) } as PlanDoc;
  return ref.kind === "opening" || ref.kind === "wall" ? keepOpenings(next, doc) : next;
}

/** Deleting a wall takes its doors and windows with it. */
export function remove(doc: PlanDoc, refs: Ref[]): PlanDoc {
  const gone = (kind: Kind, id: string) => refs.some((r) => r.kind === kind && r.id === id);
  return {
    ...doc,
    walls: doc.walls.filter((w) => !gone("wall", w.id)),
    openings: doc.openings.filter((o) => !gone("opening", o.id) && !gone("wall", o.wallId)),
    items: doc.items.filter((i) => !gone("item", i.id)),
    labels: doc.labels.filter((l) => !gone("label", l.id)),
  };
}

/** Walls dragged down to nothing go, with anything in them. */
export function tidy(doc: PlanDoc): PlanDoc {
  const gone = doc.walls.filter((w) => wallLength(w) < MIN_WALL).map((w): Ref => ({ kind: "wall", id: w.id }));
  return gone.length ? remove(doc, gone) : doc;
}

/** Move whatever's selected. One wall on its own slides sideways; several move together. */
export function moveBy(doc: PlanDoc, refs: Ref[], by: Pt): PlanDoc {
  const ids = (kind: Kind) => new Set(refs.filter((r) => r.kind === kind).map((r) => r.id));
  const walls = ids("wall");
  const items = ids("item");
  const labels = ids("label");
  const shift = <T extends Pt>(p: T): T => ({ ...p, ...round(add(p, by)) });
  let next: PlanDoc = { ...doc, items: doc.items.map((i) => (items.has(i.id) ? shift(i) : i)), labels: doc.labels.map((l) => (labels.has(l.id) ? shift(l) : l)) };
  if (walls.size === 1 && refs.length === 1) next = slideWall(next, [...walls][0], by);
  else if (walls.size) {
    const corners = doc.walls.filter((w) => walls.has(w.id)).flatMap((w) => [w.a, w.b]);
    next = moveCorners(next, corners.map((from) => ({ from, to: add(from, by) })));
  }
  // The whole plan moved: the fitted kitchen comes with it. Otherwise units stay put, and the kitchen planner checks them.
  if (walls.size > 1 && walls.size === doc.walls.length && doc.kitchen) next = { ...next, kitchen: { ...doc.kitchen, units: doc.kitchen.units.map(shift) } };
  if (refs.length === 1 && refs[0].kind === "opening") {
    const o = doc.openings.find((x) => x.id === refs[0].id);
    const w = o && doc.walls.find((x) => x.id === o.wallId);
    if (o && w) {
      const d = wallDir(w);
      next = patch(next, { kind: "opening", id: o.id }, { at: Math.max(0, Math.round(o.at + by.x * d.x + by.y * d.y)) });
    }
  }
  return next;
}

export function rotateItems(doc: PlanDoc, refs: Ref[], degrees: number): PlanDoc {
  const ids = new Set(refs.filter((r) => r.kind === "item").map((r) => r.id));
  return { ...doc, items: doc.items.map((i) => (ids.has(i.id) ? { ...i, r: turn(Math.round(i.r + degrees)) } : i)) };
}

/** Copies, a little to one side. Doors and windows copy along their wall. Returns the copies, to select. */
export function duplicate(doc: PlanDoc, refs: Ref[], by: Pt = { x: 300, y: 300 }): { doc: PlanDoc; refs: Ref[] } {
  let next = doc;
  const made: Ref[] = [];
  const corners = doc.walls.filter((w) => refs.some((r) => r.kind === "wall" && r.id === w.id));
  const wallIds = new Map<string, string>();
  for (const w of corners) {
    if (!hasRoomFor(next, "wall")) break;
    const id = newKey();
    wallIds.set(w.id, id);
    next = { ...next, walls: [...next.walls, { ...w, id, a: round(add(w.a, by)), b: round(add(w.b, by)) }] };
    made.push({ kind: "wall", id });
  }
  for (const o of doc.openings) {
    const withWall = wallIds.get(o.wallId);
    if (!withWall && !refs.some((r) => r.kind === "opening" && r.id === o.id)) continue;
    if (!hasRoomFor(next, "opening")) break;
    const id = newKey();
    next = keepOpenings({ ...next, openings: [...next.openings, { ...o, id, wallId: withWall ?? o.wallId, at: withWall ? o.at : o.at + o.w + 200 }] });
    if (!withWall) made.push({ kind: "opening", id });
  }
  for (const kind of ["item", "label"] as const) {
    for (const e of doc[LIST[kind]] as (Item | Label)[]) {
      if (!refs.some((r) => r.kind === kind && r.id === e.id) || !hasRoomFor(next, kind)) continue;
      const id = newKey();
      next = { ...next, [LIST[kind]]: [...next[LIST[kind]], { ...e, id, ...round(add(e, by)) }] };
      made.push({ kind, id });
    }
  }
  return { doc: next, refs: made };
}

/** The wall under a point, and where along it. Used to drop doors and windows. */
export function wallAt(doc: PlanDoc, p: Pt, reach: number): { wall: Wall; at: number } | null {
  let best: { wall: Wall; at: number; d: number } | null = null;
  for (const wall of doc.walls) {
    if (wall.kind === "remove") continue;
    const on = project(p, wall.a, wall.b);
    const d = Math.max(0, on.d - wall.t / 2);
    if (d <= reach && (!best || d < best.d)) best = { wall, at: on.t * wallLength(wall), d };
  }
  return best && { wall: best.wall, at: best.at };
}

/** Put a door or window in a wall, opening towards the side the pointer is on. */
export function placeOpening(doc: PlanDoc, type: string, p: Pt, reach: number, base?: Opening): Opening | null {
  const hit = wallAt(doc, p, reach);
  if (!hit) return null;
  const fit = clampOpening(hit.at, base?.w ?? openingType(type).w, wallLength(hit.wall));
  if (!fit) return null;
  const n = normal(wallDir(hit.wall));
  const c = add(hit.wall.a, mul(wallDir(hit.wall), hit.at));
  const side = (p.x - c.x) * n.x + (p.y - c.y) * n.y;
  return { id: base?.id ?? newKey(), type, wallId: hit.wall.id, ...fit, w: base?.w ?? fit.w, flip: base?.flip ?? false, swap: base ? base.swap : side < 0 };
}

/**
 * Where an item goes when you drop it at `p`. Things that belong against a wall turn to face the room and sit
 * flush to the wall's face when they're close enough.
 */
export function placeItem(doc: PlanDoc, base: Omit<Item, "x" | "y">, p: Pt, reach: number): Item {
  const free = { ...base, ...round(p) };
  if (!itemType(base.type).back) return free;
  let best: { item: Item; d: number } | null = null;
  for (const w of doc.walls) {
    if (w.kind === "remove") continue;
    const dir = wallDir(w);
    const on = project(p, w.a, w.b);
    let n = normal(dir);
    if ((p.x - on.p.x) * n.x + (p.y - on.p.y) * n.y < 0) n = mul(n, -1);
    const gap = on.d - w.t / 2 - base.d / 2;
    if (Math.abs(gap) > reach || on.t <= 0 || on.t >= 1 || (best && Math.abs(gap) >= best.d)) continue;
    const c = add(on.p, mul(n, w.t / 2 + base.d / 2));
    best = { item: { ...base, ...round(c), r: turn(Math.round(angleOf(n) - 90)) }, d: Math.abs(gap) };
  }
  if (!best) return free;
  return cornerFit(doc, best.item, reach);
}

/** Against a wall already? Slide along it to touch the next wall or the item beside it, if they're close. */
function cornerFit(doc: PlanDoc, item: Item, reach: number): Item {
  const along = rotate({ x: 1, y: 0 }, item.r);
  const half = item.w / 2;
  const pos = (p: Pt) => (p.x - item.x) * along.x + (p.y - item.y) * along.y;
  const off = (p: Pt) => (p.x - item.x) * -along.y + (p.y - item.y) * along.x;
  const stops: number[] = [];
  for (const w of doc.walls) {
    if (w.kind === "remove" || Math.abs(wallDir(w).x * along.x + wallDir(w).y * along.y) > 0.02) continue;
    const [lo, hi] = [off(w.a), off(w.b)].sort((a, b) => a - b);
    if (hi > -item.d / 2 && lo < item.d / 2) stops.push(pos(w.a) - Math.sign(pos(w.a)) * (w.t / 2));
  }
  for (const o of doc.items) {
    if (o.id === item.id) continue;
    const c = itemCorners(o);
    const across = c.map(off);
    if (Math.max(...across) <= -item.d / 2 || Math.min(...across) >= item.d / 2 || turn(o.r - item.r) % 90 !== 0) continue;
    const xs = c.map(pos);
    stops.push(pos(o) > 0 ? Math.min(...xs) : Math.max(...xs));
  }
  const moves = stops.map((s) => (s > 0 ? s - half : s + half)).filter((m) => Math.abs(m) <= reach).sort((a, b) => Math.abs(a) - Math.abs(b));
  return moves.length ? { ...item, ...round(add(item, mul(along, moves[0]))) } : item;
}

export function newItem(type: string): Omit<Item, "x" | "y"> {
  const t = itemType(type);
  return { id: newKey(), type, w: t.w, d: t.d, r: 0, flip: false };
}

/** Name a room: changes the label that names it, adds one, or removes it when the name is cleared. */
export function nameRoom(doc: PlanDoc, room: Room, name: string): PlanDoc {
  const text = name.trim().slice(0, PLAN_LIMITS.text);
  if (room.label) return text ? patch(doc, { kind: "label", id: room.label.id }, { text }) : remove(doc, [{ kind: "label", id: room.label.id }]);
  if (!text || !hasRoomFor(doc, "label")) return doc;
  return { ...doc, labels: [...doc.labels, { id: newKey(), ...round(room.centre), text }] };
}

export const roomAt = (doc: PlanDoc, p: Pt): Room | null => findRooms(doc).filter((r) => inside(p, r.outline)).at(-1) ?? null;

/** The topmost thing at a point: names, then items, then doors and windows, then walls. */
export function hit(doc: PlanDoc, p: Pt, reach: number): Ref | null {
  // Names are about this big on screen whatever the zoom; reach is a few pixels in millimetres.
  const label = doc.labels.findLast((l) => Math.abs(l.x - p.x) < Math.max(3, l.text.length * 0.6) * reach && Math.abs(l.y - p.y) < reach * 2);
  if (label) return { kind: "label", id: label.id };
  const item = doc.items.findLast((i) => {
    const q = rotate(sub(p, i), -i.r);
    const slack = Math.max(0, reach - Math.min(i.w, i.d) / 2);
    return Math.abs(q.x) <= i.w / 2 + slack && Math.abs(q.y) <= i.d / 2 + slack;
  });
  if (item) return { kind: "item", id: item.id };
  for (const o of doc.openings) {
    const w = doc.walls.find((x) => x.id === o.wallId);
    if (!w) continue;
    const dir = unit(sub(w.b, w.a));
    const q = sub(p, add(w.a, mul(dir, o.at)));
    if (Math.abs(q.x * dir.x + q.y * dir.y) <= o.w / 2 && Math.abs(-q.x * dir.y + q.y * dir.x) <= w.t / 2 + reach) return { kind: "opening", id: o.id };
  }
  const wall = wallAt({ ...doc, walls: doc.walls.map((w) => ({ ...w, kind: "existing" })) }, p, reach);
  return wall && { kind: "wall", id: wall.wall.id };
}

/** Everything wholly inside a dragged rectangle. */
export function within(doc: PlanDoc, p: Pt, q: Pt): Ref[] {
  const [x0, x1] = [Math.min(p.x, q.x), Math.max(p.x, q.x)];
  const [y0, y1] = [Math.min(p.y, q.y), Math.max(p.y, q.y)];
  const all = (...pts: Pt[]) => pts.every((o) => o.x >= x0 && o.x <= x1 && o.y >= y0 && o.y <= y1);
  return [
    ...doc.walls.filter((w) => all(w.a, w.b)).map((w): Ref => ({ kind: "wall", id: w.id })),
    ...doc.items.filter((i) => all(...itemCorners(i))).map((i): Ref => ({ kind: "item", id: i.id })),
    ...doc.labels.filter((l) => all(l)).map((l): Ref => ({ kind: "label", id: l.id })),
  ];
}

// ── Snapping while drawing ───────────────────────────────────────────────────

export type Snap = { p: Pt; /** Lines to show why it stopped there. */ guides: [Pt, Pt][]; on: "corner" | "wall" | "guide" | "grid" | "free" };

/**
 * Where a corner should go near `p`: an existing corner, then a wall, then in line with other corners or square to
 * where you started, then the grid. `reach` is a few pixels in millimetres.
 */
export function snapPoint(walls: Wall[], p: Pt, reach: number, from: Pt | null, grid = 50): Snap {
  const corners = walls.flatMap((w) => [w.a, w.b]);
  const corner = corners.filter((c) => dist(c, p) <= reach * 1.4).sort((a, b) => dist(a, p) - dist(b, p))[0];
  if (corner) return { p: corner, guides: [], on: "corner" };
  const guides: [Pt, Pt][] = [];
  let { x, y } = p;
  let sx = false;
  let sy = false;
  const line = (at: Pt, axis: "x" | "y") => {
    if (axis === "x" && !sx && Math.abs(at.x - p.x) <= reach) [x, sx] = [at.x, true];
    else if (axis === "y" && !sy && Math.abs(at.y - p.y) <= reach) [y, sy] = [at.y, true];
    else return;
    guides.push([at, at]);
  };
  if (from) (line(from, "x"), line(from, "y"));
  for (const c of [...corners].sort((a, b) => dist(a, p) - dist(b, p))) (line(c, "x"), line(c, "y"));

  const g = (v: number) => Math.round(v / grid) * grid;
  const wall = walls.map((w) => ({ w, on: project(p, w.a, w.b) })).filter((h) => h.on.d <= Math.max(reach, h.w.t / 2)).sort((a, b) => a.on.d - b.on.d)[0];
  if (wall) {
    // Meet the wall square, or in line with something, when that's close by.
    const want = project({ x: sx ? x : p.x, y: sy ? y : p.y }, wall.w.a, wall.w.b).p;
    const along = Math.round(dist(wall.w.a, want) / grid) * grid;
    const q = sx || sy ? want : add(wall.w.a, mul(wallDir(wall.w), Math.min(along, wallLength(wall.w))));
    return { p: round(q), guides: guides.map(([a]) => [a, round(q)]), on: "wall" };
  }
  if (from && !sx && !sy) {
    // Hold 45° too.
    const d = sub(p, from);
    if (Math.abs(Math.abs(d.x) - Math.abs(d.y)) <= reach) {
      const m = g((Math.abs(d.x) + Math.abs(d.y)) / 2);
      const q = { x: from.x + Math.sign(d.x) * m, y: from.y + Math.sign(d.y) * m };
      return { p: q, guides: [[from, q]], on: "guide" };
    }
  }
  const q = { x: sx ? x : from ? from.x + g(p.x - from.x) : g(x), y: sy ? y : from ? from.y + g(p.y - from.y) : g(y) };
  return { p: q, guides: guides.map(([a]) => [a, q]), on: sx || sy ? "guide" : "grid" };
}
