import { SquareDashed } from "lucide-react";
import { addRoom, snapPoint } from "@/core/floorplan/edit";
import { formatArea, round, type Pt } from "@/core/floorplan/geometry";
import type { PlanEditor } from "../editor";
import { dotAt, lengthTag } from "./overlay";
import type { Tool, ToolInfo, ToolPointer } from "./types";

/** Drag out four walls at once. */
function make(ed: PlanEditor): Tool {
  let from: Pt | null = null;
  let to: Pt | null = null;
  const aim = (e: ToolPointer) => (e.alt || !ed.options.snap ? round(e.p) : snapPoint(ed.doc.walls, e.p, ed.px(e.touch ? 16 : 10), null).p);
  const reset = () => void (from = to = null);
  return {
    down(e) {
      from = to = aim(e);
      ed.changed();
    },
    move(e) {
      to = aim(e);
      ed.changed();
    },
    up(e) {
      to = aim(e);
      if (from) ed.commit(addRoom(ed.doc, from, to, ed.options.thickness, ed.options.wallKind));
      reset();
      ed.changed();
    },
    cancel: reset,
    busy: () => from !== null,
    overlay() {
      if (!to) return [];
      if (!from) return [dotAt(ed, to)];
      const t = ed.options.thickness;
      const [x0, x1] = [Math.min(from.x, to.x), Math.max(from.x, to.x)];
      const [y0, y1] = [Math.min(from.y, to.y), Math.max(from.y, to.y)];
      const [w, h] = [Math.max(0, x1 - x0 - t), Math.max(0, y1 - y0 - t)];
      if (w < 100 || h < 100) return [dotAt(ed, from), dotAt(ed, to)];
      return [
        { k: "rect", x: x0, y: y0, w: x1 - x0, h: y1 - y0, stroke: "accent", width: t },
        lengthTag(ed, { x: x0, y: y0 }, { x: x1, y: y0 }, (w / 1000).toFixed(2)),
        lengthTag(ed, { x: x1, y: y0 }, { x: x1, y: y1 }, (h / 1000).toFixed(2)),
        { k: "text", x: (x0 + x1) / 2, y: (y0 + y1) / 2, text: formatArea(w * h), px: 13, tone: "accent", bold: true },
      ];
    },
    cursor: () => "crosshair",
  };
}

export const roomTool: ToolInfo = { id: "room", label: "Room", icon: SquareDashed, shortcut: "r", hint: "Drag out a room. The sizes shown are inside the walls.", touchHint: "Drag out a room. Sizes are inside the walls.", make };
