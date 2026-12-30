/** Turning what's been traced into quantities. All sizes in metres, square metres and cubic metres. */
import { area as signedArea, dist, inside, type Pt } from "@/core/floorplan/geometry";
import type { Item, Kind, Measure, Shape, Sheet, TakeoffDoc, WorkLine } from "./doc";

type MeasureDef = { label: string; unit: "m²" | "m³" | "m" | "each" };
export const MEASURE: Record<Measure, MeasureDef> = {
  area: { label: "Area", unit: "m²" },
  flat: { label: "Area on the plan", unit: "m²" },
  perimeter: { label: "Perimeter", unit: "m" },
  volume: { label: "Volume", unit: "m³" },
  face: { label: "Wall area", unit: "m²" },
  side: { label: "Wall area, one side", unit: "m²" },
  gross: { label: "Wall area, openings left in", unit: "m²" },
  length: { label: "Length", unit: "m" },
  base: { label: "Length without doors", unit: "m" },
  strip: { label: "Length × width", unit: "m²" },
  count: { label: "Number", unit: "each" },
};
export const MEASURES_FOR: Record<Kind, Measure[]> = {
  area: ["area", "flat", "perimeter", "volume", "count"],
  wall: ["face", "side", "gross", "length", "base", "count"],
  line: ["length", "strip", "volume", "count"],
  count: ["count"],
};
export const mainMeasure = (kind: Kind): Measure => MEASURES_FOR[kind][0];

const polygonArea = (points: Pt[]) => Math.abs(signedArea(points));
export const slope = (degrees: number) => 1 / Math.cos((degrees * Math.PI) / 180);
export const pathLength = (points: Pt[], closed = false) =>
  points.reduce((sum, p, i) => (i ? sum + dist(points[i - 1], p) : 0), 0) + (closed && points.length > 2 ? dist(points.at(-1)!, points[0]) : 0);

/** Two edges of an outline cross, so its area would be wrong. */
export function crosses(points: Pt[]): boolean {
  const n = points.length;
  const side = (a: Pt, b: Pt, c: Pt) => Math.sign((b.x - a.x) * (c.y - a.y) - (b.y - a.y) * (c.x - a.x));
  for (let i = 0; i < n; i++)
    for (let j = i + 2; j < n; j++) {
      if (i === 0 && j === n - 1) continue;
      const [a, b, c, d] = [points[i], points[(i + 1) % n], points[j], points[(j + 1) % n]];
      if (side(a, b, c) * side(a, b, d) < 0 && side(c, d, a) * side(c, d, b) < 0) return true;
    }
  return false;
}

/** Whether `hole` sits wholly inside the outline and clear of the other cut-outs. */
export function holeFits(outline: Pt[], holes: Pt[][], hole: Pt[]): boolean {
  const mid = hole.map((p, i) => ({ x: (p.x + hole[(i + 1) % hole.length].x) / 2, y: (p.y + hole[(i + 1) % hole.length].y) / 2 }));
  const centre = { x: hole.reduce((s, p) => s + p.x, 0) / hole.length, y: hole.reduce((s, p) => s + p.y, 0) / hole.length };
  // Corners on the edge itself count as inside, so test points nudged slightly towards the middle.
  const nudge = (p: Pt) => ({ x: p.x + (centre.x - p.x) * 0.01, y: p.y + (centre.y - p.y) * 0.01 });
  const probe = [...hole, ...mid].map(nudge);
  return !crosses(hole) && probe.every((p) => inside(p, outline)) && holes.every((h) => !probe.some((p) => inside(p, h)) && !h.some((p) => inside(p, hole)));
}

export type ItemMeasures = {
  values: Partial<Record<Measure, number>>;
  /** On a drawing with no scale, so not counted. */
  unscaled: number;
  toCheck: number;
  crossed: boolean;
};

/** A shape's own size, before heights, slopes and repeats. Null without a scale. */
export function shapeSize(shape: Shape, sheet: Sheet | undefined, kind: Kind): { length: number; area: number } | null {
  if (kind === "count") return { length: 0, area: 0 };
  if (!sheet?.scale) return null;
  const m = sheet.scale.mm / 1000;
  const area = kind === "area" ? Math.max(0, polygonArea(shape.points) - shape.holes.reduce((s, h) => s + polygonArea(h), 0)) * m * m : 0;
  return { length: pathLength(shape.points, kind === "area" || shape.closed) * m, area };
}

export function measureItem(doc: Pick<TakeoffDoc, "sheets">, item: Item): ItemMeasures {
  const sheets = new Map(doc.sheets.map((s) => [s.id, s]));
  let [length, area, count, unscaled] = [0, 0, 0, 0];
  for (const s of item.shapes) {
    if (!sheets.has(s.sheetId)) continue;
    const size = shapeSize(s, sheets.get(s.sheetId), item.kind);
    if (!size) {
      unscaled++;
      continue;
    }
    length += size.length;
    area += size.area;
    count += item.kind === "count" ? s.points.length : 1;
  }
  const n = item.times;
  const k = slope(item.pitch);
  const [height, depth, width] = [item.height / 1000, item.depth / 1000, item.width / 1000];
  const values: ItemMeasures["values"] = { count: count * n };
  if (item.kind === "area") {
    values.flat = area * n;
    values.area = area * k * n;
    values.perimeter = length * n;
    values.volume = area * k * depth * n;
  } else if (item.kind === "wall") {
    // Openings belong to the whole item, so nothing is taken off until something is traced.
    const holes = length ? item.openings.reduce((s, o) => s + (o.w / 1000) * (o.h / 1000) * o.n, 0) : 0;
    const doors = length ? item.openings.reduce((s, o) => s + (o.floor ? (o.w / 1000) * o.n : 0), 0) : 0;
    const side = Math.max(0, length * height - holes);
    values.length = length * n;
    values.gross = length * height * item.sides * n;
    values.side = side * n;
    values.face = side * item.sides * n;
    values.base = Math.max(0, length - doors) * item.sides * n;
  } else if (item.kind === "line") {
    values.length = length * k * n;
    values.strip = length * k * width * n;
    values.volume = length * k * width * depth * n;
  }
  return {
    values,
    unscaled,
    toCheck: item.shapes.filter((s) => s.check).length,
    crossed: item.kind === "area" && item.shapes.some((s) => crosses(s.points)),
  };
}

/** Two places, for display and quotes. */
export const round2 = (n: number) => Math.round(n * 100 + 1e-7) / 100;

/** How much of a line of work: the measurement × so many per so much, plus waste, rounded up if it's sold whole. */
export function lineQty(line: WorkLine, values: ItemMeasures["values"]): number {
  const raw = ((values[line.measure] ?? 0) * line.per * (1 + line.waste / 100)) / line.every;
  // A hair over a whole number is arithmetic, not another sheet.
  return line.roundUp ? Math.ceil(raw - 1e-6) : round2(raw);
}

export const fmtQty = (n: number) => n.toLocaleString("en-GB", { maximumFractionDigits: 2 });
export const fmtMeasure = (measure: Measure, n: number) =>
  measure === "count" ? fmtQty(round2(n)) : `${round2(n).toLocaleString("en-GB", { minimumFractionDigits: 2, maximumFractionDigits: 2 })} ${MEASURE[measure].unit}`;

/** What a unit in the library measures ("m2", "sq m", "lin m"), or null for anything else. */
export function unitOf(unit: string): MeasureDef["unit"] | null {
  const u = unit.toLowerCase().replace(/[\s.]/g, "").replace(/²/g, "2").replace(/³/g, "3");
  if (/^(m2|sqm|sqmetres?|squaremetres?|m\^2)$/.test(u)) return "m²";
  if (/^(m3|cum|cubicmetres?|m\^3)$/.test(u)) return "m³";
  if (/^(m|lm|linm|metres?|linearmetres?|mrun|permetre)$/.test(u)) return "m";
  if (/^(each|ea|no|nr|item|items|unit|units|pcs?|pieces?)$/.test(u)) return "each";
  return null;
}
/** The measurement a library unit most likely wants on this kind of item. */
export function measureForUnit(kind: Kind, unit: string): Measure {
  const u = unitOf(unit);
  return MEASURES_FOR[kind].find((m) => MEASURE[m].unit === u) ?? mainMeasure(kind);
}

// ── Scale ────────────────────────────────────────────────────────────────────

/** Millimetres on paper in one PDF unit. */
export const PDF_UNIT_MM = 25.4 / 72;
export const RATIOS = [20, 25, 50, 100, 200, 500, 1250] as const;

export const scaleFromRatio = (ratio: number) => ({ mm: PDF_UNIT_MM * ratio, how: "ratio" as const, ratio });
/** From two points a known distance apart. */
export const scaleFromLength = (a: Pt, b: Pt, mm: number) => ({ mm: mm / dist(a, b), how: "measured" as const, ratio: null });
/** What a measured scale works out as on paper: 1 : 49.8. */
export const asRatio = (mmPerUnit: number) => mmPerUnit / PDF_UNIT_MM;

export type ScaleVerdict = { off: number; ok: boolean };
/** How far out the second measurement is. Up to 1% is a mouse and a line's thickness; more needs looking at. */
export function checkScale(c: { stated: number; measured: number }): ScaleVerdict {
  const off = (c.measured - c.stated) / c.stated;
  return { off, ok: Math.abs(off) <= 0.01 };
}

const PAPER: [name: string, short: number, long: number][] = [
  ["A0", 841, 1189],
  ["A1", 594, 841],
  ["A2", 420, 594],
  ["A3", 297, 420],
  ["A4", 210, 297],
];
/** A PDF page's paper size, to compare with "1:50 at A1" in the corner of a drawing. */
export function paperSize(w: number, h: number): string {
  const [short, long] = [Math.min(w, h) * PDF_UNIT_MM, Math.max(w, h) * PDF_UNIT_MM];
  return PAPER.find(([, s, l]) => Math.abs(short - s) < 6 && Math.abs(long - l) < 6)?.[0] ?? `${Math.round(long)} × ${Math.round(short)} mm`;
}
/** 2400 → "2.4 m", 838 → "838 mm". Reads back with `parseLength`. */
export const showLength = (mm: number) => (mm >= 1000 && mm % 10 === 0 ? `${mm / 1000} m` : `${mm} mm`);
export const showScale = (s: Sheet["scale"]) => (s ? (s.ratio ? `1:${s.ratio}` : s.how === "carried" ? "Scale carried over" : "Scale set") : "No scale");
