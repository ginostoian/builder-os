import { Armchair } from "lucide-react";
import { hasRoomFor, newItem, placeItem, placeOpening } from "@/core/floorplan/edit";
import { round, turn, type Pt } from "@/core/floorplan/geometry";
import { catalogueEntry } from "@/core/floorplan/catalogue";
import type { Item, Opening, PlanDoc } from "@/core/floorplan/plan";
import { itemCorners, itemShape, openingShape } from "@/core/floorplan/scene";
import type { Shape } from "@/core/floorplan/shapes";
import type { PlanEditor } from "../editor";
import { outline } from "./overlay";
import type { Tool, ToolInfo, ToolPointer } from "./types";

/** Puts down whatever was picked from the list. Doors and windows only land in walls. */
function make(ed: PlanEditor): Tool {
  let at: ToolPointer | null = null;
  let turned = 0;
  const type = () => (ed.placing ? catalogueEntry(ed.placing) : undefined);
  const reset = () => {
    at = null;
    turned = 0;
  };
  const ghost = (): { opening: Opening } | { item: Item } | null => {
    const t = type();
    if (!t || !at) return null;
    if (t.in === "wall") {
      const o = placeOpening(ed.doc, t.id, at.p, ed.px(24));
      return o && { opening: o };
    }
    const base = { ...newItem(t.id), r: turned };
    if (turned || at.alt || !ed.options.snap) return { item: { ...base, ...round(at.p) } };
    return { item: placeItem(ed.doc, base, at.p, Math.max(ed.px(18), 120)) };
  };
  return {
    move(e) {
      at = e;
      ed.changed();
    },
    down(e) {
      at = e;
      ed.changed();
    },
    up(e) {
      at = e;
      const g = ghost();
      if (!g) return ed.changed();
      const kind = "opening" in g ? ("opening" as const) : ("item" as const);
      if (!hasRoomFor(ed.doc, kind)) return;
      const doc: PlanDoc = "opening" in g ? { ...ed.doc, openings: [...ed.doc.openings, g.opening] } : { ...ed.doc, items: [...ed.doc.items, g.item] };
      const id = "opening" in g ? g.opening.id : g.item.id;
      ed.commit(doc);
      // Shift keeps going, for a run of units or a row of windows.
      if (e.shift) return;
      ed.setTool("select");
      ed.select([{ kind, id }]);
    },
    key(e) {
      if (e.key.toLowerCase() !== "r" || type()?.in !== "room") return false;
      turned = turn(turned + (e.shiftKey ? 270 : 90)) || 360;
      ed.changed();
      return true;
    },
    cancel: reset,
    busy: () => ed.placing !== null,
    overlay(): Shape[] {
      const g = ghost();
      if (g && "item" in g) return [itemShape(g.item), outline(ed, itemCorners(g.item))];
      if (g) {
        const w = ed.doc.walls.find((x) => x.id === g.opening.wallId)!;
        return [openingShape(g.opening, w)];
      }
      if (!at || type()?.in !== "wall") return [];
      const p: Pt = at.p;
      return [{ k: "text", x: p.x, y: p.y - ed.px(18), text: "Move onto a wall", px: 12, tone: "accent", bold: true, halo: true }];
    },
    cursor: () => "copy",
  };
}

/** Not in the toolbar: choosing something from the list turns it on. */
export const placeTool: ToolInfo = { id: "place", label: "Place", icon: Armchair, shortcut: "", hint: "Click to put it down. R turns it, Shift keeps adding, Esc stops.", touchHint: "Tap the plan to put it down.", make };
