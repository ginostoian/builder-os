/** Bits several tools draw on top of the plan. */
import { dist, lerp, type Pt } from "@/core/floorplan/geometry";
import type { Shape } from "@/core/floorplan/shapes";
import type { PlanEditor } from "../editor";

export const dotAt = (ed: PlanEditor, p: Pt, px = 5): Shape => ({ k: "ellipse", ...p, rx: ed.px(px), ry: ed.px(px), fill: "paper", stroke: "accent", width: ed.px(1.75) });
export const knob = (ed: PlanEditor, p: Pt, r = 0): Shape => ({ k: "group", ...p, r, shapes: [{ k: "rect", x: -ed.px(4.5), y: -ed.px(4.5), w: ed.px(9), h: ed.px(9), r: ed.px(2), fill: "paper", stroke: "accent", width: ed.px(1.75) }] });
export const guideLine = (ed: PlanEditor, [a, b]: [Pt, Pt]): Shape[] => (dist(a, b) < ed.px(4) ? [] : [{ k: "poly", pts: [a, b], stroke: "accent", width: ed.px(1), dash: [ed.px(4), ed.px(4)] }]);
export const outline = (ed: PlanEditor, pts: Pt[], closed = true): Shape => ({ k: "poly", pts, closed, stroke: "accent", width: ed.px(1.75) });
/** A length beside a line, clear of the pointer. */
export function lengthTag(ed: PlanEditor, a: Pt, b: Pt, text: string): Shape {
  const mid = lerp(a, b, 0.5);
  const l = dist(a, b) || 1;
  const side = { x: ((b.y - a.y) / l) * ed.px(20), y: (-(b.x - a.x) / l) * ed.px(20) };
  return { k: "text", x: mid.x + side.x, y: mid.y + side.y, text, px: 13, tone: "accent", bold: true, halo: true };
}
