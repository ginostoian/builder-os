/** Draws measurements over a drawing: on screen, and on the marked-up copies people print or send. */
import { dist, inside, type Pt } from "@/core/floorplan/geometry";
import type { Item, Kind, Shape, Sheet, TakeoffDoc } from "@/core/takeoff/doc";
import { fmtMeasure, fmtQty, mainMeasure, measureItem, pathLength, shapeSize, slope } from "@/core/takeoff/measure";
import type { Overlay } from "./tools";

/** Always over white paper, in light and dark mode, so these don't change with the theme. */
export const COLOURS = ["#2563eb", "#c2410c", "#15803d", "#be185d", "#7c3aed", "#0f766e", "#a16207", "#b91c1c"] as const;
export const colourOf = (i: Pick<Item, "colour">) => COLOURS[i.colour % COLOURS.length];
const alpha = (hex: string, a: number) =>
  `${hex}${Math.round(a * 255)
    .toString(16)
    .padStart(2, "0")}`;

export type Frame = {
  ctx: CanvasRenderingContext2D;
  /** Page point at the top left. */ x: number;
  y: number;
  /** Pixels per unit. */ k: number;
  /** Pixels per CSS pixel, so lines and words stay the same size. */ u: number;
  font: string;
};
const at = (f: Frame, p: Pt): Pt => ({ x: (p.x - f.x) * f.k, y: (p.y - f.y) * f.k });

function trace(f: Frame, points: Pt[], closed: boolean) {
  points.forEach((p, i) => {
    const q = at(f, p);
    if (i) f.ctx.lineTo(q.x, q.y);
    else f.ctx.moveTo(q.x, q.y);
  });
  if (closed) f.ctx.closePath();
}

function pill(f: Frame, p: Pt, lines: string[], colour: string, o: { solid?: boolean; box?: Placed[] } = {}) {
  const { ctx, u } = f;
  const size = 11.5 * u;
  ctx.font = `600 ${size}px ${f.font}`;
  const w = Math.max(...lines.map((l) => ctx.measureText(l).width)) + 12 * u;
  const h = lines.length * 14 * u + 6 * u;
  const box = { x: p.x - w / 2, y: p.y - h / 2, w, h };
  // Words on top of words can't be read: move down until there's room.
  for (let i = 0; o.box && i < 8 && o.box.some((b) => box.x < b.x + b.w && b.x < box.x + box.w && box.y < b.y + b.h && b.y < box.y + box.h); i++) box.y += h * 0.55;
  o.box?.push(box);
  ctx.beginPath();
  ctx.roundRect(box.x, box.y, w, h, 5 * u);
  ctx.fillStyle = o.solid ? colour : "#fffffff2";
  ctx.fill();
  ctx.setLineDash([]);
  ctx.lineWidth = u;
  ctx.strokeStyle = colour;
  ctx.stroke();
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  lines.forEach((l, i) => {
    ctx.fillStyle = o.solid ? "#fff" : i ? "#3f3f46" : colour;
    ctx.fillText(l, box.x + w / 2, box.y + (10 + i * 14) * u);
  });
}
type Placed = { x: number; y: number; w: number; h: number };

/** Somewhere inside an outline to put its label: the middle, or for an L-shape the widest clear spot. */
function middle(shape: Shape): Pt {
  const { points, holes } = shape;
  const [xs, ys] = [points.map((p) => p.x), points.map((p) => p.y)];
  const [x0, x1, y0, y1] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
  const ok = (p: Pt) => inside(p, points) && !holes.some((h) => inside(p, h));
  const centre = { x: (x0 + x1) / 2, y: (y0 + y1) / 2 };
  if (ok(centre)) return centre;
  let [best, width] = [points[0], 0];
  for (let r = 1; r < 8; r++) {
    const y = y0 + ((y1 - y0) * r) / 8;
    let run = 0;
    for (let c = 0; c <= 24; c++) {
      const x = x0 + ((x1 - x0) * c) / 24;
      run = ok({ x, y }) ? run + 1 : 0;
      if (run > width) [best, width] = [{ x: x - ((x1 - x0) * (run - 1)) / 48, y }, run];
    }
  }
  return best;
}
function along(points: Pt[], closed: boolean): Pt {
  let [best, len] = [points[0], 0];
  for (let i = closed ? 0 : 1; i < points.length; i++) {
    const [a, b] = [points.at(i - 1)!, points[i]];
    if (dist(a, b) > len) [best, len] = [{ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 }, dist(a, b)];
  }
  return best;
}

const WALL_WIDTH = 5;

function label(shape: Shape, item: Item, sheet: Sheet) {
  const size = shapeSize(shape, sheet, item.kind);
  if (!size) return "No scale yet";
  if (item.kind === "area") return fmtMeasure("area", size.area * slope(item.pitch));
  return fmtMeasure("length", size.length * (item.kind === "line" ? slope(item.pitch) : 1));
}

/** Everything measured on a sheet. `chosen` is drawn stronger, with handles on its shape. */
export function paintSheet(
  f: Frame,
  doc: TakeoffDoc,
  sheet: Sheet,
  o: { labels: boolean; chosen?: { itemId: string | null; shapeId: string | null; corner: number }; handles?: boolean; names?: boolean; faded?: boolean },
) {
  const { ctx, u } = f;
  ctx.lineJoin = ctx.lineCap = "round";
  const placed: Placed[] = [];
  const later: (() => void)[] = [];
  for (const item of doc.items) {
    if (item.hidden) continue;
    const colour = colourOf(item);
    const on = !o.chosen?.itemId || o.chosen.itemId === item.id;
    let number = 0;
    for (const shape of item.shapes) {
      if (shape.sheetId !== sheet.id) {
        number += shape.points.length;
        continue;
      }
      const strong = o.chosen?.shapeId === shape.id;
      ctx.globalAlpha = on ? 1 : o.faded ? 0.35 : 0.8;
      ctx.setLineDash(shape.check ? [6 * u, 5 * u] : []);
      if (item.kind === "count") {
        shape.points.forEach((p, i) => {
          const q = at(f, p);
          number++;
          ctx.setLineDash([]);
          ctx.beginPath();
          ctx.arc(q.x, q.y, 9 * u, 0, Math.PI * 2);
          ctx.fillStyle = colour;
          ctx.fill();
          ctx.lineWidth = (strong && o.chosen!.corner === i ? 4 : 2) * u;
          ctx.strokeStyle = shape.check ? "#facc15" : strong && o.chosen!.corner === i ? "#18181b" : "#fff";
          ctx.stroke();
          ctx.fillStyle = "#fff";
          ctx.font = `600 ${10 * u}px ${f.font}`;
          ctx.textAlign = "center";
          ctx.textBaseline = "middle";
          ctx.fillText(String(number), q.x, q.y + 0.5 * u);
        });
        continue;
      }
      ctx.beginPath();
      trace(f, shape.points, item.kind === "area" || shape.closed);
      if (item.kind === "area") {
        shape.holes.forEach((h) => trace(f, h, true));
        ctx.fillStyle = alpha(colour, strong ? 0.3 : 0.18);
        ctx.fill("evenodd");
      }
      ctx.strokeStyle = item.kind === "wall" ? alpha(colour, 0.75) : colour;
      ctx.lineWidth = (item.kind === "wall" ? WALL_WIDTH : item.kind === "line" ? 3 : 2) * (strong ? 1.35 : 1) * u;
      ctx.stroke();
      if (o.labels) {
        const text = label(shape, item, sheet);
        const p = at(f, item.kind === "area" ? middle(shape) : along(shape.points, shape.closed));
        const xs = shape.points.map((q) => q.x);
        const ys = shape.points.map((q) => q.y);
        const across = (Math.max(Math.max(...xs) - Math.min(...xs), Math.max(...ys) - Math.min(...ys)) * f.k) / u;
        // Zoomed out, a label would hide what it's about.
        if (o.names || strong || across > 60)
          later.push(() => pill(f, p, o.names || across > 160 ? [item.name.length > 32 ? `${item.name.slice(0, 31)}…` : item.name, text] : [text], colour, { box: placed }));
      }
    }
  }
  ctx.globalAlpha = 1;
  ctx.setLineDash([]);
  later.forEach((fn) => fn());
  const shape =
    o.handles && o.chosen?.shapeId
      ? doc.items
          .flatMap((i) => (i.id === o.chosen!.itemId && i.kind !== "count" ? i.shapes.map((s) => ({ s, i })) : []))
          .find((x) => x.s.id === o.chosen!.shapeId && x.s.sheetId === sheet.id)
      : null;
  if (shape) {
    const { s, i } = shape;
    const colour = colourOf(i);
    const n = s.points.length;
    const dot = (p: Pt, r: number, fill: string) => {
      const q = at(f, p);
      ctx.beginPath();
      ctx.arc(q.x, q.y, r * u, 0, Math.PI * 2);
      ctx.fillStyle = fill;
      ctx.fill();
      ctx.lineWidth = 2 * u;
      ctx.strokeStyle = colour;
      ctx.stroke();
    };
    for (let j = 0; j < n - (i.kind === "area" || s.closed ? 0 : 1); j++) {
      const [a, b] = [s.points[j], s.points[(j + 1) % n]];
      if (dist(a, b) * f.k > 44 * u) dot({ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 }, 3.5, "#ffffffcc");
    }
    s.points.forEach((p, j) => dot(p, 5.5, j === o.chosen!.corner ? colour : "#fff"));
  }
}

/** What the current tool is tracing, with its length or size as it grows. */
export function paintOverlay(f: Frame, o: Overlay, sheet: Sheet, colour: string, kindOfGauge: "scale" | "check" | "ruler" | null) {
  const { ctx, u } = f;
  const line = kindOfGauge ? "#dc2626" : colour;
  ctx.lineJoin = ctx.lineCap = "round";
  if (o.points.length) {
    ctx.beginPath();
    trace(f, o.points, o.closed || o.fill);
    if (o.fill && o.points.length > 2) {
      ctx.fillStyle = alpha(line, 0.16);
      ctx.fill();
    }
    ctx.beginPath();
    trace(f, o.points, o.closed);
    ctx.strokeStyle = line;
    ctx.lineWidth = (o.kind === "wall" ? WALL_WIDTH : 2.5) * u;
    ctx.stroke();
    const fixed = o.closed ? o.points : o.points.slice(0, kindOfGauge ? 2 : -1);
    for (const p of fixed) {
      const q = at(f, p);
      ctx.beginPath();
      ctx.arc(q.x, q.y, 4 * u, 0, Math.PI * 2);
      ctx.fillStyle = "#fff";
      ctx.fill();
      ctx.lineWidth = 2 * u;
      ctx.stroke();
    }
    const m = sheet.scale ? sheet.scale.mm / 1000 : null;
    if (m && kindOfGauge !== "scale" && o.points.length > 1) {
      const text: string[] = [];
      if (o.closed) {
        const [w, h] = [dist(o.points[0], o.points[1]) * m, dist(o.points[1], o.points[2]) * m];
        text.push(`${w.toFixed(2)} × ${h.toFixed(2)} m`);
        if (o.fill) text.push(fmtMeasure("area", w * h));
      } else {
        const [a, b] = [o.points.at(-2)!, o.points.at(-1)!];
        text.push(`${(dist(a, b) * m).toFixed(2)} m`);
        if (o.fill && o.points.length > 2) {
          const area = Math.abs(o.points.reduce((s, p, i) => s + p.x * o.points[(i + 1) % o.points.length].y - o.points[(i + 1) % o.points.length].x * p.y, 0) / 2) * m * m;
          text.push(fmtMeasure("area", area));
        } else if (o.points.length > 2) text.push(`${(pathLength(o.points) * m).toFixed(2)} m in all`);
      }
      const end = at(f, o.points.at(-1)!);
      pill(f, { x: end.x, y: end.y - 30 * u }, text, line);
    }
  }
  if (o.snap) {
    const q = at(f, o.snap.p);
    ctx.strokeStyle = "#db2777";
    ctx.lineWidth = 2 * u;
    ctx.beginPath();
    if (o.snap.kind === "corner") ctx.rect(q.x - 6 * u, q.y - 6 * u, 12 * u, 12 * u);
    else ctx.arc(q.x, q.y, 5 * u, 0, Math.PI * 2);
    ctx.stroke();
  }
  for (const m of o.marks ?? []) {
    const q = at(f, m.p);
    pill(f, { x: q.x, y: q.y - 16 * u }, [m.text], m.text.endsWith("old") ? "#dc2626" : "#2563eb", { solid: true });
    ctx.beginPath();
    ctx.arc(q.x, q.y, 3 * u, 0, Math.PI * 2);
    ctx.fill();
  }
}

/** Turn a drawing's ink one colour, keeping its paper white. */
export function tint(canvas: HTMLCanvasElement, colour: string) {
  const ctx = canvas.getContext("2d")!;
  ctx.save();
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.globalCompositeOperation = "lighten";
  ctx.fillStyle = colour;
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.restore();
}
export const OLD_INK = "#ef4444";
export const NEW_INK = "#2563eb";

/** An item's size in words, for lists: "24.30 m²", "6". */
export function itemSummary(doc: TakeoffDoc, item: Item): string {
  const m = mainMeasure(item.kind);
  const v = measureItem(doc, item).values[m] ?? 0;
  return m === "count" ? fmtQty(v) : fmtMeasure(m, v);
}
export const KIND_DOT: Record<Kind, string> = { area: "rounded-[3px]", wall: "rounded-full h-1! my-1", line: "rounded-full h-0.5! my-1", count: "rounded-full" };
