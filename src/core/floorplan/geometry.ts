/** Points and lines, in millimetres. y points down the page, as on screen. */

export type Pt = { x: number; y: number };

export const pt = (x: number, y: number): Pt => ({ x, y });
export const add = (a: Pt, b: Pt): Pt => ({ x: a.x + b.x, y: a.y + b.y });
export const sub = (a: Pt, b: Pt): Pt => ({ x: a.x - b.x, y: a.y - b.y });
export const mul = (a: Pt, k: number): Pt => ({ x: a.x * k, y: a.y * k });
export const dot = (a: Pt, b: Pt) => a.x * b.x + a.y * b.y;
export const cross = (a: Pt, b: Pt) => a.x * b.y - a.y * b.x;
export const dist = (a: Pt, b: Pt) => Math.hypot(a.x - b.x, a.y - b.y);
export const lerp = (a: Pt, b: Pt, t: number): Pt => ({ x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t });
export const round = (p: Pt): Pt => ({ x: Math.round(p.x) + 0, y: Math.round(p.y) + 0 });
export const near = (a: Pt, b: Pt, tol = 1) => Math.abs(a.x - b.x) <= tol && Math.abs(a.y - b.y) <= tol;

export function unit(v: Pt): Pt {
  const l = Math.hypot(v.x, v.y);
  return l < 1e-9 ? { x: 0, y: 0 } : { x: v.x / l, y: v.y / l };
}
/** A quarter turn clockwise on screen. */
export const normal = (v: Pt): Pt => ({ x: -v.y, y: v.x });

const RAD = Math.PI / 180;
export const angleOf = (v: Pt) => Math.atan2(v.y, v.x) / RAD;
export function rotate(p: Pt, degrees: number): Pt {
  const c = Math.cos(degrees * RAD);
  const s = Math.sin(degrees * RAD);
  return { x: p.x * c - p.y * s, y: p.x * s + p.y * c };
}
/** 0 ≤ angle < 360. */
export const turn = (degrees: number) => ((degrees % 360) + 360) % 360;

/** The closest point on a segment, and how far along it is (0 to 1). */
export function project(p: Pt, a: Pt, b: Pt): { p: Pt; t: number; d: number } {
  const ab = sub(b, a);
  const l2 = dot(ab, ab);
  const t = l2 === 0 ? 0 : Math.max(0, Math.min(1, dot(sub(p, a), ab) / l2));
  const q = lerp(a, b, t);
  return { p: q, t, d: dist(p, q) };
}

/** Where two endless lines (point + direction) cross, or null if they're parallel. */
export function lineCross(p: Pt, r: Pt, q: Pt, s: Pt): Pt | null {
  const c = cross(r, s);
  if (Math.abs(c) < 1e-6) return null;
  return add(p, mul(r, cross(sub(q, p), s) / c));
}

/** Twice-signed area halved: positive when the points run clockwise on screen. */
export function area(points: Pt[]): number {
  let sum = 0;
  for (let i = 0; i < points.length; i++) sum += cross(points[i], points[(i + 1) % points.length]);
  return sum / 2;
}

export function inside(p: Pt, poly: Pt[]): boolean {
  let hit = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const a = poly[i];
    const b = poly[j];
    if (a.y > p.y !== b.y > p.y && p.x < ((b.x - a.x) * (p.y - a.y)) / (b.y - a.y) + a.x) hit = !hit;
  }
  return hit;
}

export type Box = { x: number; y: number; w: number; h: number };
export function boxOf(points: Pt[]): Box | null {
  if (points.length === 0) return null;
  const xs = points.map((p) => p.x);
  const ys = points.map((p) => p.y);
  const x = Math.min(...xs);
  const y = Math.min(...ys);
  return { x, y, w: Math.max(...xs) - x, h: Math.max(...ys) - y };
}
export const grow = (b: Box, by: number): Box => ({ x: b.x - by, y: b.y - by, w: b.w + by * 2, h: b.h + by * 2 });

/**
 * A length as people type it: "3200", "3200mm", "3.2m", "320cm", or "3.2" (a small number with no unit is metres,
 * because nobody draws a 3mm wall). Returns whole millimetres, or null if it isn't a length.
 */
export function parseLength(text: string): number | null {
  const m = /^(\d+(?:[.,]\d+)?|[.,]\d+)\s*(mm|cm|m)?$/i.exec(text.trim().replace(/(\d),(?=\d{3}(?!\d))/g, "$1"));
  if (!m) return null;
  const n = Number(m[1].replace(",", "."));
  const scale = { mm: 1, cm: 10, m: 1000 }[(m[2] ?? (n < 30 ? "m" : "mm")).toLowerCase() as "mm" | "cm" | "m"];
  const mm = Math.round(n * scale);
  return mm > 0 && Number.isFinite(mm) ? mm : null;
}

export const formatLength = (mm: number) => `${(Math.round(mm) / 1000).toFixed(2)} m`;
export const formatArea = (mm2: number) => `${(mm2 / 1e6).toFixed(1)} m²`;
