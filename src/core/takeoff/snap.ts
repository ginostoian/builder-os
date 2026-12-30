/** The lines already on a drawing, indexed so the pointer can jump to a corner or run along a wall. */
import { dist, project, type Pt } from "@/core/floorplan/geometry";

/** x1, y1, x2, y2 for each line, one after another. */
export type Segments = Float32Array;
export type SnapHit = { p: Pt; kind: "corner" | "line" };

export class SnapIndex {
  private cells = new Map<number, number[]>();
  constructor(
    private readonly s: Segments,
    private readonly cell = 12,
  ) {
    for (let i = 0; i < s.length; i += 4) {
      const [x1, y1, x2, y2] = [s[i], s[i + 1], s[i + 2], s[i + 3]];
      const steps = Math.min(4_000, Math.ceil(Math.max(Math.abs(x2 - x1), Math.abs(y2 - y1)) / cell) + 1);
      let last = NaN;
      for (let k = 0; k <= steps; k++) {
        const at = this.key(x1 + ((x2 - x1) * k) / steps, y1 + ((y2 - y1) * k) / steps);
        if (at === last) continue;
        last = at;
        const list = this.cells.get(at);
        if (list) list.push(i);
        else this.cells.set(at, [i]);
      }
    }
  }
  get size() {
    return this.s.length / 4;
  }
  private key(x: number, y: number) {
    return Math.floor(x / this.cell) * 100_003 + Math.floor(y / this.cell);
  }
  /** The nearest end of a line within `reach`, or failing that the nearest spot along one within `along`. */
  find(p: Pt, reach: number, along = 0): SnapHit | null {
    const far = Math.max(reach, along);
    // Zoomed right out, everything is within reach of everything: don't jump about.
    if (far > this.cell * 6) return null;
    const seen = new Set<number>();
    let [corner, cornerD, line, lineD]: [Pt | null, number, Pt | null, number] = [null, reach, null, along];
    for (let cx = Math.floor((p.x - far) / this.cell); cx <= Math.floor((p.x + far) / this.cell); cx++)
      for (let cy = Math.floor((p.y - far) / this.cell); cy <= Math.floor((p.y + far) / this.cell); cy++)
        for (const i of this.cells.get(cx * 100_003 + cy) ?? []) {
          if (seen.has(i)) continue;
          seen.add(i);
          const a = { x: this.s[i], y: this.s[i + 1] };
          const b = { x: this.s[i + 2], y: this.s[i + 3] };
          for (const end of [a, b]) {
            const d = dist(p, end);
            if (d < cornerD) [corner, cornerD] = [end, d];
          }
          if (along && !(a.x === b.x && a.y === b.y)) {
            const on = project(p, a, b);
            if (on.t >= 0 && on.t <= 1 && on.d < lineD) [line, lineD] = [on.p, on.d];
          }
        }
    return corner ? { p: corner, kind: "corner" } : line ? { p: line, kind: "line" } : null;
  }
}

type Matrix = [number, number, number, number, number, number];
const times = (m: Matrix, n: ArrayLike<number>): Matrix => [
  m[0] * n[0] + m[2] * n[1],
  m[1] * n[0] + m[3] * n[1],
  m[0] * n[2] + m[2] * n[3],
  m[1] * n[2] + m[3] * n[3],
  m[0] * n[4] + m[2] * n[5] + m[4],
  m[1] * n[4] + m[3] * n[5] + m[5],
];

export type Ops = { save: number; restore: number; transform: number; constructPath: number; paintFormXObjectBegin: number; paintFormXObjectEnd: number };
const MAX_SEGMENTS = 250_000;

/** The straight lines in a PDF page's drawing instructions (pdf.js's list), in page units. Curves are left out. */
export function segmentsOf(list: { fnArray: number[]; argsArray: unknown[] }, ops: Ops, base: number[]): Segments {
  const out: number[] = [];
  let m = base as Matrix;
  const stack: Matrix[] = [];
  const at = (x: number, y: number): [number, number] => [m[0] * x + m[2] * y + m[4], m[1] * x + m[3] * y + m[5]];
  for (let i = 0; i < list.fnArray.length && out.length < MAX_SEGMENTS * 4; i++) {
    const fn = list.fnArray[i];
    const args = list.argsArray[i] as unknown[];
    if (fn === ops.save) stack.push(m);
    else if (fn === ops.restore) m = stack.pop() ?? m;
    else if (fn === ops.transform) m = times(m, args as number[]);
    else if (fn === ops.paintFormXObjectBegin) {
      stack.push(m);
      if (args?.[0]) m = times(m, args[0] as number[]);
    } else if (fn === ops.paintFormXObjectEnd) m = stack.pop() ?? m;
    else if (fn === ops.constructPath) {
      const data = (args?.[1] as unknown[] | undefined)?.[0];
      if (!(data instanceof Float32Array) && !Array.isArray(data)) continue;
      const d = data as ArrayLike<number>;
      let [start, now]: [[number, number], [number, number]] = [
        [0, 0],
        [0, 0],
      ];
      const to = (q: [number, number]) => {
        if (Math.abs(q[0] - now[0]) + Math.abs(q[1] - now[1]) > 0.5) out.push(now[0], now[1], q[0], q[1]);
        now = q;
      };
      for (let k = 0; k < d.length;) {
        const op = d[k++];
        if (op === 0) {
          start = now = at(d[k], d[k + 1]);
          k += 2;
        } else if (op === 1) {
          to(at(d[k], d[k + 1]));
          k += 2;
        } else if (op === 2) {
          now = at(d[k + 4], d[k + 5]);
          k += 6;
        } else if (op === 3) {
          now = at(d[k + 2], d[k + 3]);
          k += 4;
        } else if (op === 4) to(start);
        else break;
      }
    }
  }
  return Float32Array.from(out);
}
