/** How walls meet, how long they are inside, and moving them without pulling the plan apart. */
import { add, angleOf, cross, dist, dot, lineCross, mul, near, normal, project, round, sub, turn, unit, type Pt } from "./geometry";
import type { PlanDoc, Wall } from "./plan";

/** Ends this close to a wall's centre line are joined to it (a T-junction). */
const JOIN = 3;

export const wallLength = (w: Wall) => dist(w.a, w.b);
export const wallDir = (w: Wall) => unit(sub(w.b, w.a));

const ends = (w: Wall) => [w.a, w.b] as const;
const meetsAt = (walls: Wall[], p: Pt) => walls.filter((w) => near(w.a, p) || near(w.b, p));

/** A wall whose middle passes through this point. */
export const hostWall = (walls: Wall[], p: Pt) => walls.find((w) => !near(w.a, p) && !near(w.b, p) && project(p, w.a, w.b).d <= JOIN);

/**
 * The four-cornered outline of a wall, with its ends cut so it meets its neighbours cleanly at any angle.
 * The corner points at a joint are where neighbouring faces cross.
 */
export function wallOutline(wall: Wall, all: Wall[]): Pt[] {
  const [a1, a2] = endCorners(wall, wall.a, all);
  const [b1, b2] = endCorners(wall, wall.b, all);
  // Seen from each end, left and right swap over, so the points run round the wall in order.
  return [a1, wall.a, a2, b1, wall.b, b2];
}

/** The two corners at one end, looking outwards along the wall from `at`: [anticlockwise side, clockwise side]. */
function endCorners(wall: Wall, at: Pt, all: Wall[]): [Pt, Pt] {
  const out = near(wall.a, at) ? sub(wall.b, wall.a) : sub(wall.a, wall.b);
  const dir = unit(out);
  const side = mul(normal(dir), wall.t / 2);
  const plain: [Pt, Pt] = [sub(at, side), add(at, side)];
  const others = meetsAt(all, at).filter((w) => w.id !== wall.id && (w.kind === "remove") === (wall.kind === "remove"));
  if (others.length === 0) return plain;
  const mine = angleOf(dir);
  const spokes = others
    .map((w) => {
      const d = unit(near(w.a, at) ? sub(w.b, w.a) : sub(w.a, w.b));
      return { d, t: w.t, turn: turn(angleOf(d) - mine) };
    })
    .sort((x, y) => x.turn - y.turn);
  const corner = (o: (typeof spokes)[number], clockwise: boolean, fallback: Pt): Pt => {
    // My face on that side, and the neighbour's face that looks at it.
    const face = lineCross(fallback, dir, clockwise ? sub(at, mul(normal(o.d), o.t / 2)) : add(at, mul(normal(o.d), o.t / 2)), o.d);
    // Very sharp corners would spike a long way out: square them off instead.
    return face && dist(face, at) < Math.max(wall.t, o.t) * 3 ? face : fallback;
  };
  return [corner(spokes[spokes.length - 1], false, plain[0]), corner(spokes[0], true, plain[1])];
}

/** How much of the centre line is hidden inside the walls it meets at one end. */
function hiddenAt(wall: Wall, at: Pt, all: Wall[], freeAsCorner: boolean): number {
  const dir = wallDir(wall);
  const across = meetsAt(all, at).filter((w) => w.id !== wall.id && Math.abs(cross(wallDir(w), dir)) > 0.1);
  const host = hostWall(all.filter((w) => w.id !== wall.id), at);
  if (host) across.push(host);
  if (across.length) return Math.max(...across.map((w) => w.t)) / 2;
  const continues = meetsAt(all, at).length > 1;
  return freeAsCorner && !continues ? wall.t / 2 : 0;
}

/**
 * The length a tape measure gives, from wall face to wall face. While drawing, a free end counts as if the next
 * wall already turned the corner there (`freeAsCorner`), so the number doesn't change when it does.
 */
export function insideLength(wall: Wall, all: Wall[], freeAsCorner = false): number {
  return Math.max(0, Math.round(wallLength(wall) - hiddenAt(wall, wall.a, all, freeAsCorner) - hiddenAt(wall, wall.b, all, freeAsCorner)));
}

/** The centre-line length to draw so that the inside measures `inside`, starting from `from`. */
export function centreLength(inside: number, from: Pt, dir: Pt, thickness: number, all: Wall[]): number {
  const start = { id: "", a: from, b: add(from, mul(dir, 1_000)), t: thickness, kind: "existing" as const };
  return inside + hiddenAt(start, from, all, true) + thickness / 2;
}

type Move = { from: Pt; to: Pt };

/**
 * Move corners. Every wall that ends at a moved corner follows it, walls that butt into the side of a moved wall
 * stay attached, and doors and windows keep their distance from the end that didn't move.
 */
export function moveCorners(doc: PlanDoc, moves: Move[]): PlanDoc {
  const real = moves.filter((m) => !near(m.from, m.to, 0));
  if (real.length === 0) return doc;
  const moved = (p: Pt) => real.find((m) => near(m.from, p))?.to;
  const first = doc.walls.map((w) => ({ ...w, a: round(moved(w.a) ?? w.a), b: round(moved(w.b) ?? w.b) }));
  const before = new Map(doc.walls.map((w) => [w.id, w]));
  const changed = first.filter((w) => {
    const o = before.get(w.id)!;
    return !near(o.a, w.a, 0) || !near(o.b, w.b, 0);
  });
  // Ends that butt into the middle of a wall that moved.
  const follow = (p: Pt, id: string): Pt => {
    if (moved(p)) return round(moved(p)!);
    for (const w of changed) {
      if (w.id === id) continue;
      const o = before.get(w.id)!;
      const on = project(p, o.a, o.b);
      if (on.d > JOIN || near(p, o.a) || near(p, o.b)) continue;
      // Same distance from the end that stayed put, so stretching a wall doesn't shift the ones that meet it.
      const [end, dir] = !near(o.a, w.a, 0) && near(o.b, w.b, 0) ? [w.b, mul(wallDir(w), -1)] : [w.a, wallDir(w)];
      return round(add(end, mul(dir, Math.min(wallLength(w), dist(p, near(end, w.b, 0) ? o.b : o.a)))));
    }
    return p;
  };
  const walls = first.map((w) => {
    const o = before.get(w.id)!;
    return { ...w, a: follow(o.a, w.id), b: follow(o.b, w.id) };
  });
  return keepOpenings({ ...doc, walls }, doc);
}

/** Drag a wall sideways: its corners move, and the walls joined to them stretch. */
export function slideWall(doc: PlanDoc, id: string, by: Pt): PlanDoc {
  const w = doc.walls.find((x) => x.id === id);
  if (!w) return doc;
  const n = normal(wallDir(w));
  const shift = doc.walls.some((o) => o.id !== id && ends(o).some((p) => near(p, w.a) || near(p, w.b))) || hostWall(doc.walls, w.a) || hostWall(doc.walls, w.b) ? mul(n, dot(by, n)) : by;
  return moveCorners(doc, [
    { from: w.a, to: add(w.a, shift) },
    { from: w.b, to: add(w.b, shift) },
  ]);
}

/**
 * Give a wall an exact inside length by moving its `b` end. Walls square to it at that end move whole, so a
 * rectangular room stays rectangular.
 */
export function setInsideLength(doc: PlanDoc, id: string, inside: number): PlanDoc {
  const w = doc.walls.find((x) => x.id === id);
  if (!w) return doc;
  const dir = wallDir(w);
  const by = mul(dir, inside - insideLength(w, doc.walls));
  const push: Pt[] = [w.b];
  for (let i = 0; i < push.length; i++) {
    for (const o of doc.walls) {
      if (o.id === id || Math.abs(dot(wallDir(o), dir)) > 0.02) continue;
      const other = near(o.a, push[i]) ? o.b : near(o.b, push[i]) ? o.a : null;
      if (other && !push.some((p) => near(p, other))) push.push(other);
    }
  }
  const pts = push.some((p) => near(p, w.a)) ? [w.b] : push;
  return moveCorners(doc, pts.map((p) => ({ from: p, to: add(p, by) })));
}

/** After walls change, put each opening back in its wall: same distance from the end that stayed put, never off the end. */
export function keepOpenings(doc: PlanDoc, before: PlanDoc = doc): PlanDoc {
  const now = new Map(doc.walls.map((w) => [w.id, w]));
  const old = new Map(before.walls.map((w) => [w.id, w]));
  const openings = doc.openings.flatMap((o) => {
    const w = now.get(o.wallId);
    if (!w) return [];
    const was = old.get(o.wallId);
    const l = wallLength(w);
    const at = was && !near(was.a, w.a, 0) && near(was.b, w.b, 0) ? l - (wallLength(was) - o.at) : o.at;
    const next = clampOpening(at, o.w, l);
    return next ? [{ ...o, ...next }] : [];
  });
  return { ...doc, openings };
}

/** Fit an opening inside a wall of this length, or null if the wall's too short to hold anything. */
export function clampOpening(at: number, w: number, length: number): { at: number; w: number } | null {
  if (length < 100) return null;
  const width = Math.min(w, Math.floor(length));
  return { at: Math.round(Math.max(width / 2, Math.min(length - width / 2, at))), w: width };
}
