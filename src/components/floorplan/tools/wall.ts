import { PenLine } from "lucide-react";
import { addWall, hasRoomFor, snapPoint, type Snap } from "@/core/floorplan/edit";
import { add, dist, formatLength, mul, near, parseLength, round, sub, unit, type Pt } from "@/core/floorplan/geometry";
import { centreLength, hostWall, insideLength, setInsideLength, wallOutline } from "@/core/floorplan/walls";
import type { Wall } from "@/core/floorplan/plan";
import type { PlanEditor } from "../editor";
import { dotAt, guideLine, lengthTag } from "./overlay";
import type { Tool, ToolInfo, ToolPointer } from "./types";

/** Click corner to corner, or press and drag. Type a number to set the inside length. */
function make(ed: PlanEditor): Tool {
  let from: Pt | null = null;
  let snap: Snap | null = null;
  let typed = "";
  /** Where the button went down, if this press started a new wall. */
  let pressed: { at: Pt; fresh: boolean } | null = null;

  /** The last wall drawn with a typed length, while its far end is still loose. */
  let loose: { id: string; inside: number } | null = null;

  const reset = () => {
    // Typed lengths leave room for a corner to turn. If it stops there instead, make the wall itself that long.
    const w = loose && ed.saved.walls.find((x) => x.id === loose!.id);
    if (w && loose && !ed.saved.walls.some((o) => o.id !== w.id && (near(o.a, w.b) || near(o.b, w.b)))) ed.commit(setInsideLength(ed.saved, w.id, loose.inside), `wall:${w.id}`);
    loose = null;
    from = null;
    typed = "";
    pressed = null;
  };
  const aim = (e: ToolPointer): Snap => {
    if (e.alt || !ed.options.snap) return { p: round(e.p), guides: [], on: "free" };
    const p = from && e.shift ? (Math.abs(e.p.x - from.x) > Math.abs(e.p.y - from.y) ? { x: e.p.x, y: from.y } : { x: from.x, y: e.p.y }) : e.p;
    return snapPoint(ed.doc.walls, p, ed.px(e.touch ? 16 : 10), from);
  };
  const draft = (to: Pt): Wall => ({ id: "draft", a: from!, b: to, t: ed.options.thickness, kind: ed.options.wallKind });
  /** Where the wall ends: the pointer, or the typed length in the pointer's direction. */
  const target = (): Pt | null => {
    if (!from || !snap) return null;
    const inside = parseLength(typed);
    if (!inside) return snap.p;
    const dir = unit(sub(snap.p, from));
    if (!dir.x && !dir.y) return null;
    return round(add(from, mul(dir, centreLength(inside, from, dir, ed.options.thickness, ed.doc.walls))));
  };
  /** Add the wall, then carry on from its end unless it closed the shape. */
  const place = (to: Pt, stop: boolean) => {
    if (!from) return;
    const closes = ed.doc.walls.some((w) => near(w.a, to) || near(w.b, to)) || Boolean(hostWall(ed.doc.walls, to));
    loose = null;
    if (hasRoomFor(ed.doc, "wall")) {
      const next = addWall(ed.doc, from, to, ed.options.thickness, ed.options.wallKind);
      const made = next === ed.doc ? undefined : next.walls.at(-1);
      const inside = parseLength(typed);
      if (made && inside && !closes) loose = { id: made.id, inside };
      ed.commit(next, `wall:${made?.id}`);
    }
    if (stop || closes) reset();
    else from = to;
    typed = "";
  };

  return {
    down(e) {
      snap = aim(e);
      pressed = { at: snap.p, fresh: !from };
      from ??= snap.p;
      ed.changed();
    },
    move(e) {
      snap = aim(e);
      ed.changed();
    },
    up(e) {
      snap = aim(e);
      const to = target();
      if (from && to && pressed) {
        const dragged = dist(pressed.at, snap.p) > ed.px(12);
        if (!pressed.fresh || dragged) {
          if (dist(from, to) < ed.px(4)) reset();
          else place(to, pressed.fresh && dragged);
        }
      }
      pressed = null;
      ed.changed();
    },
    double() {
      reset();
      ed.changed();
    },
    key(e) {
      if (!from) return false;
      if (/^[0-9.,]$/.test(e.key) || (typed && /^[mc ]$/.test(e.key))) typed += e.key;
      else if (e.key === "Backspace" && typed) typed = typed.slice(0, -1);
      else if (e.key === "Enter") {
        const to = target();
        if (typed && to) place(to, false);
        else reset();
      } else return false;
      ed.changed();
      return true;
    },
    cancel: reset,
    busy: () => from !== null,
    overlay() {
      const to = target();
      if (!snap) return [];
      if (!from || !to) return [...snap.guides.flatMap((g) => guideLine(ed, g)), dotAt(ed, snap.p)];
      const w = draft(to);
      const all = [...ed.doc.walls, w];
      const long = dist(from, to) > ed.px(2);
      return [
        ...(typed ? [] : snap.guides.flatMap((g) => guideLine(ed, g))),
        ...(long ? [{ k: "poly" as const, pts: wallOutline(w, all), closed: true, fill: "accent" as const }, lengthTag(ed, from, to, formatLength(insideLength(w, all, true)))] : []),
        dotAt(ed, from),
        dotAt(ed, to),
      ];
    },
    cursor: () => "crosshair",
    length() {
      if (!from) return null;
      const to = snap && dist(from, snap.p) > 1 ? insideLength(draft(snap.p), [...ed.doc.walls, draft(snap.p)], true) : 0;
      return {
        value: typed,
        placeholder: to ? formatLength(to) : "e.g. 3.6",
        set: (text) => {
          typed = text.slice(0, 12);
          ed.changed();
        },
        apply: () => {
          const end = target();
          if (typed && end) place(end, false);
          ed.changed();
        },
      };
    },
  };
}

export const wallTool: ToolInfo = {
  id: "wall",
  label: "Wall",
  icon: PenLine,
  shortcut: "w",
  hint: "Click corner to corner, or drag. Type a length and press Enter. Esc stops.",
  touchHint: "Drag to draw a wall, or tap corner to corner.",
  make,
};
