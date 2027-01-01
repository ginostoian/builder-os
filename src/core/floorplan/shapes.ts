/**
 * The few shapes everything is drawn with. The canvas and the SVG drawing each know how to draw these and nothing
 * else, so a new symbol never needs new drawing code.
 */
import { boxOf, type Box, type Pt } from "./geometry";

/** Colours by meaning. Each drawing surface maps them to its own light and dark values. */
export type Tone = "wall" | "new" | "remove" | "line" | "soft" | "fill" | "paper" | "room" | "text" | "muted" | "accent" | "danger";

export type Style = {
  fill?: Tone;
  stroke?: Tone;
  /** Millimetres. Drawing surfaces keep it at least a hairline wide. */
  width?: number;
  dash?: [number, number];
};

export type Shape =
  | ({ k: "rect"; x: number; y: number; w: number; h: number; r?: number } & Style)
  | ({ k: "ellipse"; x: number; y: number; rx: number; ry: number } & Style)
  | ({ k: "poly"; pts: Pt[]; closed?: boolean } & Style)
  /** Part of a circle, from one angle to another, clockwise. */
  | ({ k: "arc"; x: number; y: number; r: number; from: number; to: number } & Style)
  /** Sized in screen pixels, so it stays readable at any zoom. */
  | { k: "text"; x: number; y: number; text: string; px: number; tone: Tone; bold?: boolean; r?: number; halo?: boolean }
  | { k: "group"; x: number; y: number; r?: number; flip?: boolean; shapes: Shape[] };

const LINE = 14;
type Look = "body" | "line" | "soft" | "dash";
const LOOK: Record<Look, Style> = {
  body: { fill: "fill", stroke: "line", width: LINE },
  line: { stroke: "line", width: LINE },
  soft: { stroke: "soft", width: 10 },
  dash: { stroke: "line", width: 10, dash: [60, 45] },
};

/** Short ways to describe symbols in the catalogue. */
export const box = (x: number, y: number, w: number, h: number, r = 0, look: Look = "body"): Shape => ({ k: "rect", x, y, w, h, r, ...LOOK[look] });
export const oval = (x: number, y: number, rx: number, ry = rx, look: Look = "line"): Shape => ({ k: "ellipse", x, y, rx, ry, ...LOOK[look] });
export const line = (pts: [number, number][], look: Look = "line", closed = false): Shape => ({ k: "poly", pts: pts.map(([x, y]) => ({ x, y })), closed, ...LOOK[look] });
export const shape = (pts: [number, number][], look: Look = "body"): Shape => line(pts, look, true);

/** The space a symbol takes up, to fit its picture in the palette. */
export function shapesBox(shapes: Shape[]): Box {
  const pts = shapes.flatMap((s): Pt[] => {
    if (s.k === "rect") return [{ x: s.x, y: s.y }, { x: s.x + s.w, y: s.y + s.h }];
    if (s.k === "ellipse") return [{ x: s.x - s.rx, y: s.y - s.ry }, { x: s.x + s.rx, y: s.y + s.ry }];
    if (s.k === "poly") return s.pts;
    if (s.k === "arc") return [s.from, s.to].map((a) => ({ x: s.x + s.r * Math.cos((a * Math.PI) / 180), y: s.y + s.r * Math.sin((a * Math.PI) / 180) }));
    return [];
  });
  return boxOf(pts) ?? { x: 0, y: 0, w: 1, h: 1 };
}
