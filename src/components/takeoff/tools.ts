/** The takeoff tools. Each turns pointer and key events into changes to the takeoff. */
import { dist, type Pt } from "@/core/floorplan/geometry";
import type { Kind } from "@/core/takeoff/doc";
import { crosses, holeFits } from "@/core/takeoff/measure";
import { alignPoints, applyT, inverseT, realign } from "@/core/takeoff/revise";
import type { TakeoffEditor } from "./editor";

export const TOOL_IDS = ["select", "area", "wall", "line", "count", "cut", "ruler", "scale", "check", "align"] as const;
export type ToolId = (typeof TOOL_IDS)[number];

export type ToolPointer = { p: Pt; shift: boolean; /** Snapping off for a moment. */ alt: boolean; touch: boolean };
/** What a tool shows over the drawing while it's being used. */
export type Overlay = { points: Pt[]; closed: boolean; fill: boolean; kind: Kind | null; snap: { p: Pt; kind: "corner" | "line" } | null; marks?: { p: Pt; text: string }[] };
export type Tool = {
  down?: (e: ToolPointer) => void;
  /** Also called with no button held. */
  move?: (e: ToolPointer) => void;
  up?: (e: ToolPointer) => void;
  double?: () => void;
  key?: (e: KeyboardEvent) => boolean;
  cancel?: () => void;
  busy?: () => boolean;
  /** Whether there's enough traced to finish, and how. */
  finish?: () => void;
  ready?: () => boolean;
  undoPoint?: () => void;
  overlay?: () => Overlay | null;
  cursor?: () => string;
};

const tidy = (p: Pt): Pt => ({ x: Math.round(p.x * 100) / 100, y: Math.round(p.y * 100) / 100 });

/** Square to the last point: always with Shift, and when it's within a few degrees anyway. */
function straight(from: Pt | undefined, p: Pt, force: boolean): Pt {
  if (!from) return p;
  const angle = Math.atan2(p.y - from.y, p.x - from.x);
  const step = Math.PI / 4;
  const to = Math.round(angle / step) * step;
  if (!force && Math.abs(angle - to) > (2.5 * Math.PI) / 180) return p;
  const d = (p.x - from.x) * Math.cos(to) + (p.y - from.y) * Math.sin(to);
  return { x: from.x + d * Math.cos(to), y: from.y + d * Math.sin(to) };
}

/** Click corners for any shape, or press and drag for a rectangle. */
function tracer(
  ed: TakeoffEditor,
  o: { kind: Kind | null; least: number; rectangle: boolean; loop: boolean; start?: (p: Pt) => boolean; done: (points: Pt[], closed: boolean) => boolean },
): Tool {
  let points: Pt[] = [];
  let hover: Pt | null = null;
  let press: Pt | null = null;
  let drag: Pt | null = null;
  let snapped: ReturnType<TakeoffEditor["snap"]> = null;
  const aim = (e: ToolPointer): Pt => {
    snapped = e.alt ? null : ed.snap(e.p, points);
    if (snapped?.kind === "corner") return snapped.p;
    const line = straight(points.at(-1), e.p, e.shift);
    if (line !== e.p && !e.alt) {
      snapped = null;
      return line;
    }
    return snapped?.p ?? e.p;
  };
  const reset = () => {
    [points, hover, press, drag, snapped] = [[], null, null, null, null];
  };
  const close = (closed: boolean) => {
    const clean = points.filter((p, i) => i === 0 || dist(p, points[i - 1]) > ed.px(2));
    if (closed && clean.length > 2 && dist(clean[0], clean.at(-1)!) <= ed.px(2)) clean.pop();
    if (clean.length < (closed ? 3 : o.least)) return;
    if (o.done(clean.map(tidy), closed)) reset();
    ed.changed();
  };
  const place = (p: Pt) => {
    if (!points.length && o.start && !o.start(p)) return;
    ed.note = "";
    if (o.loop && points.length > 2 && dist(p, points[0]) < ed.px(10)) return close(true);
    if (points.length && dist(p, points.at(-1)!) < ed.px(3)) return;
    points = [...points, p];
  };
  return {
    down(e) {
      press = aim(e);
      hover = press;
      ed.changed();
    },
    move(e) {
      const p = aim(e);
      if (press && o.rectangle && !points.length && dist(press, p) > ed.px(8)) drag = p;
      else if (drag) drag = p;
      hover = p;
      ed.changed();
    },
    up(e) {
      const p = aim(e);
      if (press && drag) {
        const [a, b] = [press, p];
        if (Math.abs(a.x - b.x) > ed.px(4) && Math.abs(a.y - b.y) > ed.px(4) && (!o.start || o.start({ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 }))) {
          points = [a, { x: b.x, y: a.y }, b, { x: a.x, y: b.y }];
          close(true);
        }
        reset();
      } else if (press) {
        // A finger covers the spot, so it can be slid into place before lifting. A mouse means where it was pressed.
        place(e.touch ? p : press);
      }
      press = drag = null;
      if (e.touch) hover = null;
      ed.changed();
    },
    double: () => close(false),
    key(e) {
      if (!points.length) return false;
      if (e.key === "Enter") close(false);
      else if (e.key === "Backspace" || e.key === "Delete") this.undoPoint!();
      else return false;
      return true;
    },
    undoPoint() {
      points = points.slice(0, -1);
      ed.changed();
    },
    finish: () => close(false),
    ready: () => points.length >= o.least,
    cancel: reset,
    busy: () => points.length > 0 || drag !== null,
    overlay: () =>
      press && drag
        ? { points: [press, { x: drag.x, y: press.y }, drag, { x: press.x, y: drag.y }], closed: true, fill: o.kind !== "wall", kind: o.kind, snap: snapped }
        : points.length || snapped
          ? { points: hover && points.length ? [...points, hover] : points, closed: false, fill: o.least > 2, kind: o.kind, snap: snapped }
          : null,
    cursor: () => "crosshair",
  };
}

/** Two clicks: a length on the drawing. */
function gauge(ed: TakeoffEditor, use: "scale" | "check" | "ruler"): Tool {
  let a: Pt | null = null;
  let hover: Pt | null = null;
  let snapped: ReturnType<TakeoffEditor["snap"]> = null;
  const aim = (e: ToolPointer) => {
    snapped = e.alt ? null : ed.snap(e.p, a ? [a] : []);
    if (snapped?.kind === "corner") return snapped.p;
    const line = straight(a ?? undefined, snapped?.p ?? e.p, e.shift);
    return line;
  };
  return {
    down(e) {
      if (!e.touch) hover = aim(e);
    },
    move(e) {
      hover = aim(e);
      ed.changed();
    },
    up(e) {
      const p = aim(e);
      if (!a || ed.gauge) [a, ed.gauge] = [p, null];
      else if (dist(a, p) > ed.px(6)) {
        ed.gauge = { use, a: tidy(a), b: tidy(p) };
        a = null;
      }
      hover = e.touch ? null : p;
      ed.changed();
    },
    cancel() {
      [a, hover, snapped, ed.gauge] = [null, null, null, null];
    },
    busy: () => a !== null || ed.gauge !== null,
    overlay: () => {
      const g = ed.gauge;
      if (g) return { points: [g.a, g.b], closed: false, fill: false, kind: null, snap: null };
      return a || snapped ? { points: a ? (hover ? [a, hover] : [a]) : [], closed: false, fill: false, kind: null, snap: snapped } : null;
    },
    cursor: () => "crosshair",
  };
}

function selectTool(ed: TakeoffEditor): Tool {
  type Drag = { from: Pt; screen: Pt; how: "move" | "corner" | "view"; corner: number; shapeId: string; start: Pt[]; holes: Pt[][]; moved: boolean };
  let drag: Drag | null = null;
  let snapped: ReturnType<TakeoffEditor["snap"]> = null;
  const handleAt = (p: Pt) => {
    const { shape, item } = ed;
    if (!shape || !item || item.kind === "count" || shape.sheetId !== ed.sheetId) return null;
    const corner = shape.points.findIndex((q) => dist(p, q) < ed.px(10));
    if (corner >= 0) return { corner, add: false };
    const n = shape.points.length;
    for (let i = 0; i < n - (item.kind === "area" || shape.closed ? 0 : 1); i++) {
      const [a, b] = [shape.points[i], shape.points[(i + 1) % n]];
      if (dist(a, b) > ed.px(44) && dist(p, { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 }) < ed.px(8)) return { corner: i, add: true };
    }
    return null;
  };
  let hover = "default";
  return {
    down(e) {
      const handle = ed.readOnly ? null : handleAt(e.p);
      const base = { from: e.p, screen: ed.toScreen(e.p), moved: false };
      if (handle && ed.shape) {
        let points = ed.shape.points;
        let corner = handle.corner;
        if (handle.add) {
          const [a, b] = [points[corner], points[(corner + 1) % points.length]];
          points = [...points.slice(0, corner + 1), { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 }, ...points.slice(corner + 1)];
          corner++;
        }
        drag = { ...base, how: "corner", corner, shapeId: ed.shape.id, start: points, holes: ed.shape.holes };
        if (!handle.add) ed.select(ed.selection.itemId, ed.shape.id, corner);
        return;
      }
      const hit = ed.hit(e.p);
      if (!hit) {
        drag = { ...base, how: "view", corner: -1, shapeId: "", start: [], holes: [] };
        return;
      }
      const already = ed.selection.shapeId === hit.shape.id;
      ed.select(hit.item.id, hit.shape.id, hit.corner);
      // First press chooses, so nothing moves by accident. Counted dots can be dragged straight away.
      if (ed.readOnly || (!already && hit.item.kind !== "count")) drag = { ...base, how: "view", corner: -2, shapeId: "", start: [], holes: [] };
      else drag = { ...base, how: hit.item.kind === "count" ? "corner" : "move", corner: hit.corner, shapeId: hit.shape.id, start: hit.shape.points, holes: hit.shape.holes };
    },
    move(e) {
      if (!drag) {
        const hit = handleAt(e.p) ? "grab" : ed.hit(e.p) ? "pointer" : "default";
        if (hit !== hover) {
          hover = hit;
          ed.changed();
        }
        return;
      }
      const d = drag;
      const now = ed.toScreen(e.p);
      if (!d.moved && Math.hypot(now.x - d.screen.x, now.y - d.screen.y) < 4) return;
      d.moved = true;
      if (d.how === "view") {
        ed.pan(now.x - d.screen.x, now.y - d.screen.y);
        d.screen = now;
        return;
      }
      if (d.how === "move") {
        const [dx, dy] = [e.p.x - d.from.x, e.p.y - d.from.y];
        const by = (p: Pt) => tidy({ x: p.x + dx, y: p.y + dy });
        return ed.preview(ed.patchShape(ed.saved, d.shapeId, (s) => ({ ...s, points: d.start.map(by), holes: d.holes.map((h) => h.map(by)), check: false })));
      }
      const others = d.start.filter((_, i) => i !== d.corner);
      snapped = e.alt || ed.item?.kind === "count" ? null : ed.snap(e.p, others);
      const p = tidy(snapped?.p ?? straight(d.start[d.corner - 1] ?? d.start[1], e.p, e.shift));
      ed.preview(ed.patchShape(ed.saved, d.shapeId, (s) => ({ ...s, points: d.start.map((q, i) => (i === d.corner ? p : q)), check: false })));
    },
    up() {
      const d = drag;
      drag = null;
      snapped = null;
      if (!d) return;
      if (d.how === "view") {
        if (!d.moved && d.corner === -1) ed.select(null);
        return ed.changed();
      }
      if (d.moved) ed.commit(ed.doc);
    },
    key(e) {
      if ((e.key === "Delete" || e.key === "Backspace") && ed.shape && !ed.readOnly) {
        ed.remove();
        return true;
      }
      const by = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key];
      if (!by) return false;
      const n = e.shiftKey ? 10 : 1;
      if (!ed.shape || ed.readOnly) ed.pan(-by[0] * 40 * n, -by[1] * 40 * n);
      else {
        const { corner, shapeId } = ed.selection;
        const to = (p: Pt) => tidy({ x: p.x + ed.px(by[0] * n), y: p.y + ed.px(by[1] * n) });
        ed.commit(
          ed.patchShape(ed.saved, shapeId!, (s) => ({
            ...s,
            points: s.points.map((p, i) => (corner < 0 || i === corner ? to(p) : p)),
            holes: corner < 0 ? s.holes.map((h) => h.map(to)) : s.holes,
          })),
          `nudge:${shapeId}:${corner}`,
        );
      }
      return true;
    },
    cancel() {
      drag = null;
      snapped = null;
    },
    overlay: () => (snapped ? { points: [], closed: false, fill: false, kind: null, snap: snapped } : null),
    cursor: () => (drag?.moved ? "grabbing" : hover),
  };
}

function countTool(ed: TakeoffEditor): Tool {
  return {
    up(e) {
      const p = tidy(e.p);
      const { item, sheet } = ed;
      if (!sheet) return;
      const shape = item?.kind === "count" ? item.shapes.find((s) => s.sheetId === sheet.id && s.points.length < 400) : null;
      if (shape) {
        ed.selection = { itemId: item!.id, shapeId: null, corner: -1 };
        ed.commit(ed.patchShape(ed.saved, shape.id, (s) => ({ ...s, points: [...s.points, p] })));
      } else {
        ed.addShape("count", { points: [p], closed: false });
        ed.selection = { ...ed.selection, shapeId: null };
        ed.changed();
      }
    },
    key(e) {
      if (e.key !== "Backspace" || !ed.item || ed.item.kind !== "count") return false;
      const shape = ed.item.shapes.findLast((s) => s.sheetId === ed.sheetId);
      if (!shape) return true;
      const rest = shape.points.slice(0, -1);
      ed.commit(
        rest.length
          ? ed.patchShape(ed.saved, shape.id, (s) => ({ ...s, points: rest }))
          : { ...ed.saved, items: ed.saved.items.map((i) => ({ ...i, shapes: i.shapes.filter((s) => s.id !== shape.id) })) },
      );
      return true;
    },
    cursor: () => "crosshair",
  };
}

/** Line a revised drawing up with the old one: the same two spots on each, old then new. */
function alignTool(ed: TakeoffEditor): Tool {
  let picked: Pt[] = [];
  let snapped: ReturnType<TakeoffEditor["snap"]> = null;
  const aim = (e: ToolPointer) => {
    snapped = e.alt ? null : ed.snap(e.p, [], picked.length % 2 === 0 ? "old" : "new");
    return snapped?.p ?? e.p;
  };
  return {
    move(e) {
      aim(e);
      ed.changed();
    },
    up(e) {
      const { sheet } = ed;
      if (!sheet?.prev) return;
      picked = [...picked, aim(e)];
      if (picked.length === 4) {
        const back = inverseT(sheet.prev.t);
        const t = alignPoints([applyT(back, picked[0]), applyT(back, picked[2])], [picked[1], picked[3]]);
        const size = t ? Math.hypot(t.a, t.b) / Math.hypot(sheet.prev.t.a, sheet.prev.t.b) : 0;
        picked = [];
        if (!t || size < 0.1 || size > 10) ed.note = "Those points didn't line up. Pick two corners that are far apart, and click each one on the old drawing, then the new.";
        else {
          ed.commit(realign(ed.saved, sheet.id, t));
          return ed.setTool("select");
        }
      }
      ed.changed();
    },
    cancel() {
      [picked, snapped] = [[], null];
    },
    busy: () => picked.length > 0,
    overlay: () => ({
      points: [],
      closed: false,
      fill: false,
      kind: null,
      snap: snapped,
      marks: picked.map((p, i) => ({ p, text: `${i < 2 ? "1" : "2"} ${i % 2 ? "new" : "old"}` })),
    }),
    cursor: () => "crosshair",
  };
}
/** What to click next when lining up. */
export const ALIGN_STEPS = [
  "Click a corner on the old drawing (red).",
  "Now the same corner on the new drawing (blue).",
  "Click another corner on the old drawing (red), far from the first.",
  "And the same corner on the new drawing (blue).",
];

export function makeTools(ed: TakeoffEditor): Record<ToolId, Tool> {
  let cutting: string | null = null;
  const wants = () => ed.doc.items.find((i) => i.shapes.some((s) => s.id === cutting));
  return {
    select: selectTool(ed),
    area: tracer(ed, {
      kind: "area",
      least: 3,
      rectangle: true,
      loop: true,
      done(points) {
        if (crosses(points)) {
          ed.note = "The outline crosses itself. Take off the last corner and go round the edge.";
          return false;
        }
        ed.addShape("area", { points, closed: true });
        return true;
      },
    }),
    wall: tracer(ed, { kind: "wall", least: 2, rectangle: true, loop: true, done: (points, closed) => (ed.addShape("wall", { points, closed }), true) }),
    line: tracer(ed, { kind: "line", least: 2, rectangle: false, loop: false, done: (points) => (ed.addShape("line", { points, closed: false }), true) }),
    count: countTool(ed),
    cut: tracer(ed, {
      kind: "area",
      least: 3,
      rectangle: true,
      loop: true,
      start(p) {
        const hit = ed.shape && ed.item?.kind === "area" ? { shape: ed.shape, item: ed.item } : ed.hit(p);
        if (!hit || hit.item.kind !== "area") {
          ed.note = "Start inside an area you've already measured.";
          return false;
        }
        cutting = hit.shape.id;
        ed.selection = { itemId: hit.item.id, shapeId: hit.shape.id, corner: -1 };
        return true;
      },
      done(points) {
        const shape = wants()?.shapes.find((s) => s.id === cutting);
        if (!shape || !holeFits(shape.points, shape.holes, points)) {
          ed.note = "A cut-out has to fit inside the area, clear of any other cut-outs.";
          return false;
        }
        ed.commit(ed.patchShape(ed.saved, shape.id, (s) => ({ ...s, holes: [...s.holes, points] })));
        return true;
      },
    }),
    ruler: gauge(ed, "ruler"),
    scale: gauge(ed, "scale"),
    check: gauge(ed, "check"),
    align: alignTool(ed),
  };
}
