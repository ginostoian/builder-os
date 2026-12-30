/** Replacing a drawing with a revised one: lining the two up, and carrying the measurements across. */
import type { Pt } from "@/core/floorplan/geometry";
import type { Item, Sheet, Similarity, TakeoffDoc } from "./doc";
import { mainMeasure, measureItem } from "./measure";

export const SAME: Similarity = { a: 1, b: 0, x: 0, y: 0 };
export const applyT = (t: Similarity, p: Pt): Pt => ({ x: t.a * p.x - t.b * p.y + t.x, y: t.b * p.x + t.a * p.y + t.y });
export const sizeOfT = (t: Similarity) => Math.hypot(t.a, t.b);
export function inverseT(t: Similarity): Similarity {
  const d = t.a * t.a + t.b * t.b;
  const [a, b] = [t.a / d, -t.b / d];
  return { a, b, x: -(a * t.x - b * t.y), y: -(b * t.x + a * t.y) };
}
/** `second` after `first`. */
export function thenT(first: Similarity, second: Similarity): Similarity {
  const o = applyT(second, { x: first.x, y: first.y });
  return { a: second.a * first.a - second.b * first.b, b: second.b * first.a + second.a * first.b, x: o.x, y: o.y };
}

/** Lines the old drawing up with the new from the same two points on each. Null if either pair is one point. */
export function alignPoints(from: [Pt, Pt], to: [Pt, Pt]): Similarity | null {
  const u = { x: from[1].x - from[0].x, y: from[1].y - from[0].y };
  const v = { x: to[1].x - to[0].x, y: to[1].y - to[0].y };
  const d = u.x * u.x + u.y * u.y;
  if (d < 1e-6 || v.x * v.x + v.y * v.y < 1e-6) return null;
  const a = (u.x * v.x + u.y * v.y) / d;
  const b = (u.x * v.y - u.y * v.x) / d;
  return { a, b, x: to[0].x - (a * from[0].x - b * from[0].y), y: to[0].y - (b * from[0].x + a * from[0].y) };
}

const move = (t: Similarity) => (p: Pt) => {
  const q = applyT(t, p);
  return { x: Math.round(q.x * 100) / 100, y: Math.round(q.y * 100) / 100 };
};
const moveShapes = (item: Item, sheetId: string, t: Similarity, only: (checked: boolean) => boolean): Item =>
  item.shapes.some((s) => s.sheetId === sheetId && only(s.check))
    ? {
        ...item,
        shapes: item.shapes.map((s) =>
          s.sheetId === sheetId && only(s.check) ? { ...s, points: s.points.map(move(t)), holes: s.holes.map((h) => h.map(move(t))), check: true } : s,
        ),
      }
    : item;

export type NewPage = Pick<Sheet, "fileId" | "page" | "w" | "h">;

/**
 * Put a revised page in place of a sheet's. Pages of a different size start out stretched to fit. Every
 * measurement on the sheet comes with it, marked to check, and each item remembers what it measured before.
 */
export function replacePage(doc: TakeoffDoc, sheetId: string, next: NewPage): TakeoffDoc {
  const sheet = doc.sheets.find((s) => s.id === sheetId);
  if (!sheet) return doc;
  const k = next.w / sheet.w;
  const t: Similarity = Math.abs(k - 1) < 0.002 ? SAME : { a: k, b: 0, x: 0, y: 0 };
  return {
    ...doc,
    items: doc.items.map((it) => {
      if (!it.shapes.some((s) => s.sheetId === sheetId)) return it;
      const was = measureItem(doc, it).values[mainMeasure(it.kind)] ?? null;
      return { ...moveShapes(it, sheetId, t, () => true), was };
    }),
    sheets: doc.sheets.map((s) =>
      s.id === sheetId
        ? {
            ...s,
            ...next,
            scale: s.scale && { mm: s.scale.mm / sizeOfT(t), how: "carried", ratio: null },
            check: null,
            prev: { fileId: s.fileId, page: s.page, w: s.w, h: s.h, name: s.name, t },
          }
        : s,
    ),
  };
}

/** Line the drawings up again. Moves only what's still to be checked: anything confirmed was right already. */
export function realign(doc: TakeoffDoc, sheetId: string, t: Similarity): TakeoffDoc {
  const sheet = doc.sheets.find((s) => s.id === sheetId);
  if (!sheet?.prev) return doc;
  const change = thenT(inverseT(sheet.prev.t), t);
  const scale = sheet.scale?.how === "carried" ? { ...sheet.scale, mm: sheet.scale.mm / sizeOfT(change) } : sheet.scale;
  return {
    ...doc,
    items: doc.items.map((it) => moveShapes(it, sheetId, change, (check) => check)),
    sheets: doc.sheets.map((s) => (s.id === sheetId ? { ...s, scale, prev: { ...s.prev!, t } } : s)),
  };
}

export const confirmShapes = (doc: TakeoffDoc, which: (shapeId: string, sheetId: string, itemId: string) => boolean): TakeoffDoc => ({
  ...doc,
  items: doc.items.map((it) =>
    it.shapes.some((s) => s.check && which(s.id, s.sheetId, it.id))
      ? { ...it, shapes: it.shapes.map((s) => (s.check && which(s.id, s.sheetId, it.id) ? { ...s, check: false } : s)) }
      : it,
  ),
});
