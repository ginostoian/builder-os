/** What a takeoff puts on a quote and in a spreadsheet. */
import { z } from "zod";
import { csvField } from "@/core/csv";
import { MAX_QTY, TEXT } from "@/core/limits";
import type { Item, TakeoffDoc, WorkLine } from "./doc";
import { MEASURE, lineQty, mainMeasure, measureItem, round2 } from "./measure";

export type OutLine = { key: string; name: string; unit: string; qty: number; serviceId?: string };
export type OutSection = { name: string; lines: OutLine[] };
export const DEFAULT_SECTION = "Measured work";
const sectionOf = (it: Item) => it.section.trim() || DEFAULT_SECTION;

/** The lines of one item: its work, or its own measurement if no work has been added. */
export function itemLines(doc: TakeoffDoc, it: Item): { name: string; unit: string; qty: number; serviceId: string | null; line: WorkLine | null }[] {
  const { values } = measureItem(doc, it);
  if (it.lines.length) return it.lines.map((l) => ({ name: l.name, unit: l.unit, qty: lineQty(l, values), serviceId: l.serviceId, line: l }));
  const m = mainMeasure(it.kind);
  return [{ name: it.name, unit: MEASURE[m].unit, qty: round2(values[m] ?? 0), serviceId: null, line: null }];
}

/** Sections in the order they first appear. The same work twice in a section is one line, added up. */
export function quoteSections(doc: TakeoffDoc): OutSection[] {
  const out = new Map<string, Map<string, OutLine>>();
  for (const it of doc.items) {
    const name = sectionOf(it);
    for (const l of itemLines(doc, it)) {
      if (!(l.qty > 0)) continue;
      const lines = out.get(name) ?? out.set(name, new Map()).get(name)!;
      const key = [name, l.serviceId ?? l.name.toLowerCase(), l.unit].join("|");
      const had = lines.get(key);
      if (had) had.qty = round2(had.qty + l.qty);
      else lines.set(key, { key, name: l.name, unit: l.unit, qty: l.qty, ...(l.serviceId ? { serviceId: l.serviceId } : {}) });
    }
  }
  return [...out].map(([name, lines]) => ({ name, lines: [...lines.values()] }));
}

const id = z.uuid();
const text = (max: number) => z.string().trim().min(1).max(max);
/** The marked-up pages a client sees. Uploaded first; these are their storage keys. */
export const markupInput = z.object({ key: z.string().max(200), name: text(TEXT.name), w: z.number().int().min(1).max(10_000), h: z.number().int().min(1).max(10_000) });
export type MarkupPage = z.infer<typeof markupInput>;
export const MAX_MARKUP_PAGES = 10;

export const takeoffToQuoteInput = z.strictObject({
  takeoffId: id,
  target: z.union([z.strictObject({ quoteId: id }), z.strictObject({ clientId: id, title: text(TEXT.name) })]),
  sections: z
    .array(
      z.strictObject({
        name: text(TEXT.name),
        lines: z
          .array(
            z.strictObject({ key: z.string().min(1).max(1_000), name: text(TEXT.line), unit: text(TEXT.short), qty: z.number().positive().max(MAX_QTY), serviceId: id.optional() }),
          )
          .min(1)
          .max(500),
      }),
    )
    .max(200),
  /** The quote already has lines from this takeoff: change their quantities instead of adding them again. */
  update: z.boolean(),
  /** Marked-up pages for the client. Null leaves whatever is attached alone; empty takes it off. */
  pages: z.array(markupInput).max(MAX_MARKUP_PAGES).nullable(),
});
export type TakeoffToQuoteInput = z.infer<typeof takeoffToQuoteInput>;
/** Which quote line each takeoff line became. */
export type SentLine = { key: string; lineId: string };

/** Excel runs a cell starting with one of these as a formula, so names that do get a leading apostrophe. */
const safe = (v: string) => csvField(/^[=+\-@\t\r]/.test(v) ? `'${v}` : v);

export function takeoffCsv(doc: TakeoffDoc): string {
  const rows = [["Section", "Item", "Work", "Quantity", "Unit", "Measured", "Measured in", "Waste %", "Drawing"].join(",")];
  const names = new Map(doc.sheets.map((s) => [s.id, s.name]));
  for (const it of doc.items) {
    const { values } = measureItem(doc, it);
    const drawings = [...new Set(it.shapes.map((s) => names.get(s.sheetId)).filter(Boolean))].join("; ");
    for (const l of itemLines(doc, it)) {
      const m = l.line?.measure ?? mainMeasure(it.kind);
      rows.push(
        [
          safe(sectionOf(it)),
          safe(it.name),
          safe(l.name),
          String(l.qty),
          safe(l.unit),
          String(round2(values[m] ?? 0)),
          MEASURE[m].unit,
          String(l.line?.waste ?? 0),
          safe(drawings),
        ].join(","),
      );
    }
  }
  // The mark at the start tells Excel it's UTF-8, so m² reads properly.
  return `\uFEFF${rows.join("\r\n")}\r\n`;
}
