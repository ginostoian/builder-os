import { Type } from "lucide-react";
import { hasRoomFor, roomAt } from "@/core/floorplan/edit";
import { round } from "@/core/floorplan/geometry";
import { newKey } from "@/core/floorplan/plan";
import type { ToolInfo } from "./types";

/** Names a room, or adds a note anywhere else. The text is typed in the panel. */
export const labelTool: ToolInfo = {
  id: "label",
  label: "Text",
  icon: Type,
  shortcut: "t",
  hint: "Click inside a room to name it, or anywhere else to add a note.",
  touchHint: "Tap a room to name it, or anywhere else to add a note.",
  make: (ed) => ({
    up(e) {
      const room = roomAt(ed.doc, e.p);
      let id = room?.label?.id;
      if (!id) {
        if (!hasRoomFor(ed.doc, "label")) return;
        id = newKey();
        ed.commit({ ...ed.doc, labels: [...ed.doc.labels, { id, ...round(e.p), text: room ? "Room" : "Note" }] });
      }
      ed.setTool("select");
      ed.select([{ kind: "label", id }]);
    },
    cursor: () => "text",
  }),
};
