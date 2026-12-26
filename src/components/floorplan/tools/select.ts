import { MousePointer2 } from "lucide-react";
import { duplicate, hit, moveBy, patch, placeItem, placeOpening, remove, rotateItems, sameRef, snapPoint, within, type Ref } from "@/core/floorplan/edit";
import { add, angleOf, dist, formatLength, inside, near, rotate, round, sub, turn, type Pt } from "@/core/floorplan/geometry";
import type { Item, PlanDoc } from "@/core/floorplan/plan";
import { itemCorners } from "@/core/floorplan/scene";
import type { Shape } from "@/core/floorplan/shapes";
import { insideLength, moveCorners, wallDir, wallOutline } from "@/core/floorplan/walls";
import type { PlanEditor } from "../editor";
import { dotAt, guideLine, knob, lengthTag, outline } from "./overlay";
import type { Tool, ToolInfo, ToolPointer } from "./types";

type Drag =
  | { on: "things"; start: Pt; base: PlanDoc; refs: Ref[]; moved: boolean; reselect: Ref | null }
  | { on: "corner"; base: PlanDoc; from: Pt; guides: [Pt, Pt][] }
  | { on: "turn"; base: PlanDoc; item: Item }
  | { on: "size"; base: PlanDoc; item: Item; sx: number; sy: number }
  | { on: "box"; start: Pt; end: Pt; keep: Ref[]; moved: boolean };

function make(ed: PlanEditor): Tool {
  let drag: Drag | null = null;
  let over: Pt = { x: 0, y: 0 };

  const only = () => (ed.selection.length === 1 ? ed.selection[0] : null);
  const oneItem = () => ed.doc.items.find((i) => only()?.kind === "item" && i.id === only()?.id);
  const oneWall = () => ed.doc.walls.find((w) => only()?.kind === "wall" && w.id === only()?.id);
  const turnKnob = (i: Item) => add(i, rotate({ x: 0, y: i.d / 2 + ed.px(24) }, i.r));

  /** A handle under the pointer. */
  const grab = (p: Pt, touch: boolean): Drag | null => {
    const reach = ed.px(touch ? 18 : 9);
    const i = oneItem();
    if (i) {
      if (dist(turnKnob(i), p) <= reach) return { on: "turn", base: ed.doc, item: i };
      const c = itemCorners(i);
      const n = c.findIndex((q) => dist(q, p) <= reach);
      if (n >= 0) return { on: "size", base: ed.doc, item: i, sx: [-1, 1, 1, -1][n], sy: [-1, -1, 1, 1][n] };
    }
    const w = oneWall();
    const end = w && [w.a, w.b].find((q) => dist(q, p) <= reach);
    return end ? { on: "corner", base: ed.doc, from: end, guides: [] } : null;
  };

  const moveThings = (d: Extract<Drag, { on: "things" }>, e: ToolPointer): PlanDoc => {
    let by = sub(e.p, d.start);
    if (e.shift) by = Math.abs(by.x) > Math.abs(by.y) ? { x: by.x, y: 0 } : { x: 0, y: by.y };
    const free = e.alt || !ed.options.snap;
    const [ref] = d.refs;
    if (d.refs.length === 1 && ref.kind === "opening") {
      // Slides along its wall, or jumps to another one.
      const o = d.base.openings.find((x) => x.id === ref.id)!;
      const next = placeOpening(d.base, o.type, e.p, ed.px(30), o);
      return next ? patch(d.base, { kind: "opening", id: o.id }, next) : ed.doc;
    }
    if (d.refs.length === 1 && ref.kind === "item") {
      const i = d.base.items.find((x) => x.id === ref.id)!;
      const to = round(add(i, by));
      return patch(d.base, { kind: "item", id: i.id }, free ? to : placeItem({ ...d.base, items: d.base.items.filter((x) => x.id !== i.id) }, i, to, Math.max(ed.px(12), 60)));
    }
    if (d.refs.some((r) => r.kind === "wall") && !free) {
      // Snap the nearest end of the walls being moved to everything that's staying put.
      const walls = d.base.walls.filter((w) => d.refs.some((r) => r.kind === "wall" && r.id === w.id));
      const ends = walls.flatMap((w) => [w.a, w.b]);
      const still = d.base.walls.filter((w) => !ends.some((p) => near(p, w.a) || near(p, w.b)));
      const lead = ends.sort((a, b) => dist(a, d.start) - dist(b, d.start))[0];
      const s = snapPoint(still, add(lead, by), ed.px(8), null);
      by = sub(s.p, lead);
      if (e.shift) by = Math.abs(by.x) > Math.abs(by.y) ? { x: by.x, y: 0 } : { x: 0, y: by.y };
    }
    return moveBy(d.base, d.refs, by);
  };

  const resize = (d: Extract<Drag, { on: "size" }>, e: ToolPointer): PlanDoc => {
    const step = e.alt ? 1 : 10;
    const fixed = add(d.item, rotate({ x: (-d.sx * d.item.w) / 2, y: (-d.sy * d.item.d) / 2 }, d.item.r));
    const q = rotate(sub(e.p, fixed), -d.item.r);
    const size = (v: number) => Math.min(30_000, Math.max(100, Math.round(v / step) * step));
    const [w, dd] = [size(q.x * d.sx), size(q.y * d.sy)];
    return patch(d.base, { kind: "item", id: d.item.id }, { w, d: dd, ...round(add(fixed, rotate({ x: (d.sx * w) / 2, y: (d.sy * dd) / 2 }, d.item.r))) });
  };

  const finish = () => {
    drag = null;
    ed.preview(null);
  };

  return {
    down(e) {
      over = e.p;
      drag = grab(e.p, e.touch);
      if (drag) return ed.changed();
      const ref = hit(ed.doc, e.p, ed.px(e.touch ? 14 : 6));
      if (!ref) {
        drag = { on: "box", start: e.p, end: e.p, keep: e.shift ? ed.selection : [], moved: false };
        return ed.changed();
      }
      const already = ed.selection.some((r) => sameRef(r, ref));
      if (e.shift) {
        ed.select(already ? ed.selection.filter((r) => !sameRef(r, ref)) : [...ed.selection, ref]);
        if (already) return;
      } else if (!already) ed.select([ref]);
      drag = { on: "things", start: e.p, base: ed.doc, refs: ed.selection, moved: false, reselect: already && !e.shift ? ref : null };
    },
    move(e) {
      over = e.p;
      if (!drag) return ed.changed();
      if (drag.on === "things") {
        if (!drag.moved && dist(drag.start, e.p) < ed.px(e.touch ? 8 : 3)) return;
        drag.moved = true;
        ed.preview(moveThings(drag, e));
      } else if (drag.on === "corner") {
        const { from, base } = drag;
        const rest = base.walls.filter((w) => !near(w.a, from) && !near(w.b, from));
        const joined = base.walls.find((w) => near(w.a, from) || near(w.b, from))!;
        const s = e.alt || !ed.options.snap ? { p: round(e.p), guides: [] } : snapPoint(rest, e.p, ed.px(9), near(joined.a, from) ? joined.b : joined.a);
        drag.guides = s.guides;
        ed.preview(moveCorners(base, [{ from, to: s.p }]));
      } else if (drag.on === "turn") {
        const deg = angleOf(sub(e.p, drag.item)) - 90;
        ed.preview(patch(drag.base, { kind: "item", id: drag.item.id }, { r: turn(e.alt ? Math.round(deg) : Math.round(deg / 15) * 15) }));
      } else if (drag.on === "size") ed.preview(resize(drag, e));
      else {
        drag.end = e.p;
        drag.moved ||= dist(drag.start, e.p) > ed.px(4);
        ed.changed();
      }
    },
    up(e) {
      const d = drag;
      drag = null;
      if (!d) return;
      if (d.on === "box") {
        if (d.moved) ed.select([...d.keep, ...within(ed.doc, d.start, d.end).filter((r) => !d.keep.some((k) => sameRef(k, r)))]);
        // A plain click on a floor shows that room.
        else ed.select(d.keep, d.keep.length ? null : e.p);
        return;
      }
      if (d.on === "things" && !d.moved) {
        if (d.reselect) ed.select([d.reselect]);
        return ed.changed();
      }
      ed.commit(ed.doc);
    },
    key(e) {
      const refs = ed.selection;
      const cmd = e.ctrlKey || e.metaKey;
      const k = e.key.toLowerCase();
      if (cmd && k === "a") {
        const all = <T extends { id: string }>(kind: Ref["kind"], list: T[]) => list.map((x): Ref => ({ kind, id: x.id }));
        ed.select([...all("wall", ed.doc.walls), ...all("item", ed.doc.items), ...all("label", ed.doc.labels)]);
        return true;
      }
      if (!refs.length) return false;
      if (cmd && k === "d") {
        const made = duplicate(ed.doc, refs);
        ed.commit(made.doc);
        ed.select(made.refs);
        return true;
      }
      if (cmd) return false;
      if (e.key === "Delete" || e.key === "Backspace") {
        ed.commit(remove(ed.doc, refs));
        return true;
      }
      if (k === "r" && refs.some((r) => r.kind === "item")) {
        ed.commit(rotateItems(ed.doc, refs, e.shiftKey ? -90 : 90));
        return true;
      }
      const by = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key];
      if (!by) return false;
      const step = e.shiftKey ? 100 : 10;
      ed.commit(moveBy(ed.doc, refs, { x: by[0] * step, y: by[1] * step }), `nudge:${refs.map((r) => r.id).join()}`);
      return true;
    },
    cancel: finish,
    busy: () => drag !== null,
    overlay() {
      const out: Shape[] = [];
      const room = ed.room;
      if (room) out.push(outline(ed, room.outline));
      for (const r of ed.selection) {
        if (r.kind === "wall") {
          const w = ed.doc.walls.find((x) => x.id === r.id);
          if (w) out.push(outline(ed, wallOutline(w, ed.doc.walls)));
        } else if (r.kind === "item") {
          const i = ed.doc.items.find((x) => x.id === r.id);
          if (i) out.push(outline(ed, itemCorners(i)));
        } else if (r.kind === "opening") {
          const o = ed.doc.openings.find((x) => x.id === r.id);
          const w = o && ed.doc.walls.find((x) => x.id === o.wallId);
          if (!o || !w) continue;
          const c = add(w.a, { x: wallDir(w).x * o.at, y: wallDir(w).y * o.at });
          const t = w.t / 2 + ed.px(3);
          out.push(outline(ed, [[-o.w / 2, -t], [o.w / 2, -t], [o.w / 2, t], [-o.w / 2, t]].map(([x, y]) => add(c, rotate({ x, y }, angleOf(wallDir(w)))))));
          if (drag) {
            // How far from each end of the wall.
            const at = (mm: number) => add(w.a, { x: wallDir(w).x * mm, y: wallDir(w).y * mm });
            const l = dist(w.a, w.b);
            for (const [a, b, len] of [[0, o.at - o.w / 2, o.at - o.w / 2 - w.t / 2], [o.at + o.w / 2, l, l - o.at - o.w / 2 - w.t / 2]]) if (b - a > ed.px(30)) out.push(lengthTag(ed, at(a), at(b), formatLength(Math.max(0, len))));
          }
        } else {
          const l = ed.doc.labels.find((x) => x.id === r.id);
          if (l) out.push({ k: "rect", x: l.x - ed.px(l.text.length * 4 + 6), y: l.y - ed.px(11), w: ed.px(l.text.length * 8 + 12), h: ed.px(22), r: ed.px(5), stroke: "accent", width: ed.px(1.5) });
        }
      }
      const i = oneItem();
      if (i) {
        const top = add(i, rotate({ x: 0, y: i.d / 2 }, i.r));
        out.push({ k: "poly", pts: [top, turnKnob(i)], stroke: "accent", width: ed.px(1.5) }, dotAt(ed, turnKnob(i)), ...itemCorners(i).map((p) => knob(ed, p, i.r)));
        if (drag?.on === "size") out.push({ k: "text", x: i.x, y: i.y, text: `${i.w} × ${i.d}`, px: 12, tone: "accent", bold: true, halo: true });
        if (drag?.on === "turn") out.push({ k: "text", x: i.x, y: i.y, text: `${i.r}°`, px: 13, tone: "accent", bold: true, halo: true });
      }
      const w = oneWall();
      if (w && !ed.options.dimensions) out.push(lengthTag(ed, w.a, w.b, formatLength(insideLength(w, ed.doc.walls))));
      if (w) out.push(dotAt(ed, w.a), dotAt(ed, w.b));
      if (drag?.on === "corner") out.push(...drag.guides.flatMap((g) => guideLine(ed, g)));
      if (drag?.on === "box" && drag.moved) out.push({ k: "rect", x: Math.min(drag.start.x, drag.end.x), y: Math.min(drag.start.y, drag.end.y), w: Math.abs(drag.start.x - drag.end.x), h: Math.abs(drag.start.y - drag.end.y), stroke: "accent", width: ed.px(1), dash: [ed.px(4), ed.px(3)] });
      return out;
    },
    cursor() {
      if (drag?.on === "things" && drag.moved) return "grabbing";
      const g = drag ?? grab(over, false);
      if (g?.on === "turn") return "grab";
      if (g?.on === "corner") return "move";
      if (g?.on === "size") {
        const a = turn(angleOf(rotate({ x: g.sx, y: g.sy }, g.item.r))) % 180;
        return a < 22.5 || a > 157.5 ? "ew-resize" : a < 67.5 ? "nwse-resize" : a < 112.5 ? "ns-resize" : "nesw-resize";
      }
      if (g) return "default";
      return hit(ed.doc, over, ed.px(6)) ? "move" : ed.rooms.some((r) => inside(over, r.outline)) ? "pointer" : "default";
    },
  };
}

export const selectTool: ToolInfo = {
  id: "select",
  label: "Select",
  icon: MousePointer2,
  shortcut: "v",
  hint: "Click anything to change it, or drag to move it. Click a floor to name the room.",
  touchHint: "Tap anything to change it. Drag to move it.",
  make,
};
