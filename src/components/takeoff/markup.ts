/** Marked-up copies of drawings: to print, and for clients to see with a quote. Never any rates. */
import type { Sheet, TakeoffDoc } from "@/core/takeoff/doc";
import { drawing } from "./drawings";
import { paintSheet } from "./paint";

export const measuredSheets = (doc: TakeoffDoc) => doc.sheets.filter((s) => doc.items.some((i) => !i.hidden && i.shapes.some((x) => x.sheetId === s.id)));

/** A page with its measurements drawn on, `long` pixels along its longer side. */
export async function markup(doc: TakeoffDoc, sheet: Sheet, long: number): Promise<HTMLCanvasElement> {
  const source = await (await drawing(sheet.fileId)).page(sheet.page);
  const k = long / Math.max(sheet.w, sheet.h);
  const canvas = document.createElement("canvas");
  [canvas.width, canvas.height] = [Math.round(sheet.w * k), Math.round(sheet.h * k)];
  await source.render(canvas, 0, 0, k).done;
  const ctx = canvas.getContext("2d")!;
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  paintSheet({ ctx, x: 0, y: 0, k, u: long / 1500, font: getComputedStyle(document.body).fontFamily }, doc, sheet, { labels: true, names: true });
  return canvas;
}

export const toJpeg = (canvas: HTMLCanvasElement, quality: number) =>
  new Promise<Blob>((ok, no) => canvas.toBlob((b) => (b ? ok(b) : no(new Error("No picture"))), "image/jpeg", quality));

/** Small enough to upload, sharp enough to zoom into. */
export async function clientPage(doc: TakeoffDoc, sheet: Sheet): Promise<{ blob: Blob; w: number; h: number }> {
  for (const [long, quality] of [
    [2600, 0.85],
    [2200, 0.78],
    [1800, 0.7],
    [1400, 0.6],
  ] as const) {
    const canvas = await markup(doc, sheet, long);
    const blob = await toJpeg(canvas, quality);
    if (blob.size < 3_400_000) return { blob, w: canvas.width, h: canvas.height };
  }
  throw new Error("Too big");
}
