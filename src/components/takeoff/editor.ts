/**
 * The takeoff editor's state, separate from React so the drawing moves at full speed. React reads it with
 * `useTakeoff`. Changes go through `commit` (one undo step) or `preview` (while dragging).
 */
import { useSyncExternalStore } from "react";
import { dist, inside, project, type Pt } from "@/core/floorplan/geometry";
import { newItem, newKey, type Item, type Kind, type Shape, type Sheet, type TakeoffDoc } from "@/core/takeoff/doc";
import { measureItem, type ItemMeasures } from "@/core/takeoff/measure";
import { applyT, inverseT } from "@/core/takeoff/revise";
import type { SnapIndex } from "@/core/takeoff/snap";
import { drawing, type PageSource } from "./drawings";
import { makeTools, type Tool, type ToolId } from "./tools";

/** `k`: screen pixels for each unit of the page. (x, y): the page's point at the top left of the screen. */
export type View = { x: number; y: number; k: number };
export type Selection = { itemId: string | null; shapeId: string | null; /** A corner of the shape: -1 for none. */ corner: number };
export type Options = { snap: boolean; labels: boolean; others: boolean; compare: boolean };
/** Two points waiting for a length to be typed (scale and check), or just measured (ruler). */
export type Gauge = { use: "scale" | "check" | "ruler"; a: Pt; b: Pt };
export type Loaded = { source: PageSource; snaps: SnapIndex | null } | { failed: string };

const HISTORY = 200;
const NONE: Selection = { itemId: null, shapeId: null, corner: -1 };
export const START_NAMES: Record<Kind, string> = { area: "Area", wall: "Walls", line: "Length", count: "Count" };

export class TakeoffEditor {
  private committed: TakeoffDoc;
  private live: TakeoffDoc | null = null;
  private past: TakeoffDoc[] = [];
  private future: TakeoffDoc[] = [];
  private listeners = new Set<() => void>();
  private keepers = new Set<() => void>();
  private lastKey = "";
  private measured = new WeakMap<Item, { sheets: Sheet[]; m: ItemMeasures }>();
  private pagesLoaded = new Map<string, Loaded>();
  private views = new Map<string, View>();
  private tools: Record<ToolId, Tool>;

  version = 0;
  sheetId: string | null;
  selection: Selection = NONE;
  toolId: ToolId = "select";
  gauge: Gauge | null = null;
  /** Something to tell the person, by the tools: "That cut-out has to fit inside the area". */
  note = "";
  view: View = { x: 0, y: 0, k: 1 };
  size = { w: 0, h: 0 };
  options: Options = { snap: true, labels: true, others: true, compare: true };

  constructor(
    doc: TakeoffDoc,
    readonly readOnly = false,
  ) {
    this.committed = doc;
    this.sheetId = doc.sheets[0]?.id ?? null;
    this.tools = makeTools(this);
  }

  // ── Reading ───────────────────────────────────────────────────────────────
  get doc() {
    return this.live ?? this.committed;
  }
  /** Without anything mid-drag. What gets saved. */
  get saved() {
    return this.committed;
  }
  get tool() {
    return this.tools[this.toolId];
  }
  get sheet(): Sheet | null {
    return this.doc.sheets.find((s) => s.id === this.sheetId) ?? null;
  }
  get item(): Item | null {
    return this.doc.items.find((i) => i.id === this.selection.itemId) ?? null;
  }
  get shape(): Shape | null {
    return this.item?.shapes.find((s) => s.id === this.selection.shapeId) ?? null;
  }
  get canUndo() {
    return this.past.length > 0;
  }
  get canRedo() {
    return this.future.length > 0;
  }
  measure(item: Item): ItemMeasures {
    const had = this.measured.get(item);
    if (had?.sheets === this.doc.sheets) return had.m;
    const m = measureItem(this.doc, item);
    this.measured.set(item, { sheets: this.doc.sheets, m });
    return m;
  }
  /** Screen pixels, in page units. */
  px = (n: number) => n / this.view.k;

  subscribe = (fn: () => void) => {
    this.listeners.add(fn);
    return () => void this.listeners.delete(fn);
  };
  onCommit = (fn: () => void) => {
    this.keepers.add(fn);
    return () => void this.keepers.delete(fn);
  };
  changed() {
    this.version++;
    for (const fn of this.listeners) fn();
  }

  // ── Drawings ──────────────────────────────────────────────────────────────
  /** The page behind a sheet, starting to load it if it hasn't been. */
  page(p: { fileId: string; page: number } | null | undefined): Loaded | null {
    if (!p) return null;
    const key = `${p.fileId}:${p.page}`;
    const had = this.pagesLoaded.get(key);
    if (had) return had;
    if (!this.loading.has(key)) {
      this.loading.add(key);
      drawing(p.fileId)
        .then((d) => d.page(p.page))
        .then(
          (source) => {
            this.pagesLoaded.set(key, { source, snaps: null });
            this.changed();
            // The lines to snap to can take a moment on a busy drawing: they arrive after it's on screen.
            void source.snaps().then((snaps) => {
              this.pagesLoaded.set(key, { source, snaps });
              this.changed();
            });
          },
          (error: Error) => {
            this.pagesLoaded.set(key, { failed: error.message });
            this.changed();
          },
        )
        .finally(() => this.loading.delete(key));
    }
    return null;
  }
  private loading = new Set<string>();
  retry() {
    for (const [k, v] of this.pagesLoaded) if ("failed" in v) this.pagesLoaded.delete(k);
    this.changed();
  }
  openSheet(id: string | null) {
    if (this.sheetId && this.sheetId !== id && this.fitted) this.views.set(this.sheetId, this.view);
    this.tool.cancel?.();
    this.live = null;
    this.gauge = null;
    this.sheetId = id;
    this.selection = { ...this.selection, shapeId: null, corner: -1 };
    if (this.toolId === "align") this.toolId = "select";
    const had = id && this.views.get(id);
    if (had) this.view = had;
    else this.fit();

    this.changed();
  }

  // ── Changing ──────────────────────────────────────────────────────────────
  preview(doc: TakeoffDoc | null) {
    this.live = doc;
    this.changed();
  }
  /** Keep a change. Repeats with the same `key` (typing, nudging) count as one undo step. */
  commit(doc: TakeoffDoc, key = "") {
    this.live = null;
    if (doc !== this.committed && !this.readOnly) {
      if (!key || key !== this.lastKey) this.past = [...this.past.slice(-HISTORY + 1), this.committed];
      this.lastKey = key;
      this.future = [];
      this.committed = doc;
      this.prune();
      for (const fn of this.keepers) fn();
    }
    this.changed();
  }
  undo() {
    this.step(this.past, this.future);
  }
  redo() {
    this.step(this.future, this.past);
  }
  private step(from: TakeoffDoc[], to: TakeoffDoc[]) {
    this.tool.cancel?.();
    const doc = from.pop();
    if (!doc) return;
    to.push(this.committed);
    this.committed = doc;
    this.live = null;
    this.gauge = null;
    this.lastKey = "";
    this.prune();
    for (const fn of this.keepers) fn();
    this.changed();
  }
  private prune() {
    if (this.sheetId && !this.committed.sheets.some((s) => s.id === this.sheetId)) this.sheetId = this.committed.sheets[0]?.id ?? null;
    else if (!this.sheetId && this.committed.sheets.length) this.sheetId = this.committed.sheets[0].id;
    const item = this.committed.items.find((i) => i.id === this.selection.itemId);
    const shape = item?.shapes.find((s) => s.id === this.selection.shapeId);
    this.selection = { itemId: item?.id ?? null, shapeId: shape?.id ?? null, corner: shape && this.selection.corner < shape.points.length ? this.selection.corner : -1 };
  }
  patchItem(id: string, change: Partial<Item>, key = "") {
    this.commit({ ...this.committed, items: this.committed.items.map((i) => (i.id === id ? { ...i, ...change } : i)) }, key);
  }
  patchSheet(id: string, change: Partial<Sheet>, key = "") {
    this.commit({ ...this.committed, sheets: this.committed.sheets.map((s) => (s.id === id ? { ...s, ...change } : s)) }, key);
  }
  patchShape(doc: TakeoffDoc, shapeId: string, change: (s: Shape) => Shape): TakeoffDoc {
    return { ...doc, items: doc.items.map((i) => (i.shapes.some((s) => s.id === shapeId) ? { ...i, shapes: i.shapes.map((s) => (s.id === shapeId ? change(s) : s)) } : i)) };
  }
  /** Add a shape to the chosen item, or to a new one if that's a different kind of measurement. */
  addShape(kind: Kind, shape: Omit<Shape, "id" | "sheetId" | "holes" | "check"> & Partial<Shape>) {
    if (!this.sheet) return;
    const made: Shape = { holes: [], check: false, ...shape, id: newKey(), sheetId: this.sheet.id };
    const into = this.item?.kind === kind ? this.item : null;
    const item = into ?? this.freshItem(kind);
    const next = { ...item, hidden: false, shapes: [...item.shapes, made] };
    this.selection = { itemId: item.id, shapeId: made.id, corner: -1 };
    this.commit({ ...this.committed, items: into ? this.committed.items.map((i) => (i.id === item.id ? next : i)) : [...this.committed.items, next] });
  }
  freshItem(kind: Kind, name?: string, change: Partial<Item> = {}): Item {
    const taken = new Set(this.committed.items.map((i) => i.name));
    let n = 1;
    while (!name && taken.has(`${START_NAMES[kind]} ${n}`)) n++;
    const used = this.committed.items.map((i) => i.colour);
    const colour = [0, 1, 2, 3, 4, 5, 6, 7].sort((a, b) => used.filter((c) => c === a).length - used.filter((c) => c === b).length || a - b)[0];
    return newItem(kind, name ?? `${START_NAMES[kind]} ${n}`, colour, { section: this.item?.section ?? "", ...change });
  }
  addItem(item: Item) {
    this.selection = { itemId: item.id, shapeId: null, corner: -1 };
    this.commit({ ...this.committed, items: [...this.committed.items, item] });
  }
  /** Delete what's chosen: a corner, then a shape. Items are deleted from their own panel. */
  remove() {
    const { shape, item } = this;
    if (!shape || !item) return;
    const least = item.kind === "area" ? 3 : item.kind === "count" ? 1 : 2;
    if (this.selection.corner >= 0 && shape.points.length > least) {
      const corner = this.selection.corner;
      this.selection = { ...this.selection, corner: -1 };
      return this.commit(this.patchShape(this.committed, shape.id, (s) => ({ ...s, points: s.points.filter((_, i) => i !== corner), closed: s.closed && s.points.length > 3 })));
    }
    this.commit({ ...this.committed, items: this.committed.items.map((i) => (i.id === item.id ? { ...i, shapes: i.shapes.filter((s) => s.id !== shape.id) } : i)) });
  }

  // ── Choosing ──────────────────────────────────────────────────────────────
  select(itemId: string | null, shapeId: string | null = null, corner = -1) {
    this.selection = { itemId, shapeId, corner };
    this.lastKey = "";
    this.changed();
  }
  setTool(id: ToolId) {
    this.tool.cancel?.();
    this.live = null;
    this.gauge = null;
    this.note = "";
    this.toolId = this.readOnly ? "select" : id;
    if (id !== "select") this.selection = { ...this.selection, corner: -1, shapeId: id === "cut" ? this.selection.shapeId : null };
    this.changed();
  }
  setOptions(change: Partial<Options>) {
    this.options = { ...this.options, ...change };
    this.changed();
  }
  say(note: string) {
    this.note = note;
    this.changed();
  }

  /** The shape under a point, smallest first so a room inside a floor can be clicked. */
  hit(p: Pt): { item: Item; shape: Shape; corner: number } | null {
    const reach = this.px(9);
    let best: { item: Item; shape: Shape; corner: number; rank: number } | null = null;
    for (const item of this.doc.items) {
      if (item.hidden) continue;
      for (const shape of item.shapes) {
        if (shape.sheetId !== this.sheetId) continue;
        let rank = Infinity;
        let corner = -1;
        if (item.kind === "count") {
          shape.points.forEach((q, i) => {
            const d = dist(p, q);
            if (d < Math.max(reach, this.px(12)) && d < rank) [rank, corner] = [d, i];
          });
        } else {
          const n = shape.points.length;
          for (let i = 0; i < n - (item.kind === "area" || shape.closed ? 0 : 1); i++) {
            const on = project(p, shape.points[i], shape.points[(i + 1) % n]);
            const d = on.t < 0 ? dist(p, shape.points[i]) : on.t > 1 ? dist(p, shape.points[(i + 1) % n]) : on.d;
            if (d < reach) rank = Math.min(rank, d);
          }
          if (rank === Infinity && item.kind === "area" && inside(p, shape.points) && !shape.holes.some((h) => inside(p, h))) {
            const xs = shape.points.map((q) => q.x);
            const ys = shape.points.map((q) => q.y);
            rank = 1e6 + (Math.max(...xs) - Math.min(...xs)) * (Math.max(...ys) - Math.min(...ys));
          }
        }
        if (rank < (best?.rank ?? Infinity)) best = { item, shape, corner, rank };
      }
    }
    return best;
  }

  /** Pull a point onto a corner or line, of ours or the drawing's. */
  snap(p: Pt, own: Pt[] = [], use: "new" | "old" = "new"): { p: Pt; kind: "corner" | "line" } | null {
    if (!this.options.snap || !this.sheet) return null;
    const reach = this.px(10);
    let [best, near]: [Pt | null, number] = [null, reach];
    const look = (q: Pt) => {
      const d = dist(p, q);
      if (d < near) [best, near] = [q, d];
    };
    own.forEach(look);
    if (use === "new") for (const i of this.doc.items) if (!i.hidden && i.kind !== "count") for (const s of i.shapes) if (s.sheetId === this.sheetId) s.points.forEach(look);
    if (use === "old") {
      const prev = this.sheet.prev;
      const old = this.page(prev);
      if (!prev || !old || "failed" in old) return null;
      const s = Math.hypot(prev.t.a, prev.t.b);
      const hit = old.snaps?.find(applyT(inverseT(prev.t), p), reach / s, this.px(5) / s);
      return hit ? { p: applyT(prev.t, hit.p), kind: hit.kind } : null;
    }
    const page = this.page(this.sheet);
    const line = page && !("failed" in page) ? (page.snaps?.find(p, this.px(8), this.px(5)) ?? null) : null;
    // Whichever corner is nearest, so a measurement can be moved off an old corner that's close by.
    if (best && !(line?.kind === "corner" && dist(p, line.p) < near)) return { p: best, kind: "corner" };
    return line;
  }

  // ── The view ──────────────────────────────────────────────────────────────
  toPage = (p: Pt): Pt => ({ x: this.view.x + p.x / this.view.k, y: this.view.y + p.y / this.view.k });
  toScreen = (p: Pt): Pt => ({ x: (p.x - this.view.x) * this.view.k, y: (p.y - this.view.y) * this.view.k });
  private fitK() {
    const s = this.sheet;
    return s && this.size.w ? Math.min((this.size.w - 24) / s.w, (this.size.h - 24) / s.h) : 1;
  }
  pan(dx: number, dy: number) {
    this.setView({ ...this.view, x: this.view.x - dx / this.view.k, y: this.view.y - dy / this.view.k });
  }
  /** Zoom keeping the drawing still under a point on screen. */
  zoom(factor: number, at: Pt = { x: this.size.w / 2, y: this.size.h / 2 }) {
    const p = this.toPage(at);
    const fit = this.fitK();
    const k = Math.min(fit * 80, Math.max(fit * 0.5, this.view.k * factor));
    this.setView({ k, x: p.x - at.x / k, y: p.y - at.y / k });
  }
  /** Never let the drawing be lost off the edge. */
  private setView(v: View) {
    const s = this.sheet;
    if (s) {
      const [w, h] = [this.size.w / v.k, this.size.h / v.k];
      v = { k: v.k, x: Math.min(s.w - w * 0.2, Math.max(-w * 0.8, v.x)), y: Math.min(s.h - h * 0.2, Math.max(-h * 0.8, v.y)) };
    }
    this.view = v;
    this.changed();
  }
  /** Whether there's been a drawing to fit yet: before that, the view means nothing. */
  private fitted = false;
  fit() {
    const s = this.sheet;
    this.fitted = Boolean(s && this.size.w);
    if (!s || !this.size.w) return;
    const k = this.fitK();
    this.view = { k, x: s.w / 2 - this.size.w / 2 / k, y: s.h / 2 - this.size.h / 2 / k };
    this.changed();
  }
  /** Bring an item into view, on whichever drawing it's on. */
  show(itemId: string, shapeId: string | null = null) {
    const item = this.doc.items.find((i) => i.id === itemId);
    if (!item) return;
    const shapes = shapeId ? item.shapes.filter((s) => s.id === shapeId) : item.shapes;
    const here = shapes.filter((s) => s.sheetId === this.sheetId);
    const on = here.length ? here : shapes.filter((s) => s.sheetId === shapes[0]?.sheetId);
    if (on.length && !here.length) this.openSheet(on[0].sheetId);
    this.select(itemId, shapeId);
    const pts = on.flatMap((s) => s.points);
    if (!pts.length || !this.size.w) return;
    const [x0, x1] = [Math.min(...pts.map((p) => p.x)), Math.max(...pts.map((p) => p.x))];
    const [y0, y1] = [Math.min(...pts.map((p) => p.y)), Math.max(...pts.map((p) => p.y))];
    const [a, b] = [this.toScreen({ x: x0, y: y0 }), this.toScreen({ x: x1, y: y1 })];
    const visible = a.x >= 0 && a.y >= 0 && b.x <= this.size.w && b.y <= this.size.h && Math.max(b.x - a.x, b.y - a.y) > 40;
    if (visible) return;
    const k = Math.min(this.fitK() * 12, (this.size.w * 0.6) / Math.max(1, x1 - x0), (this.size.h * 0.6) / Math.max(1, y1 - y0));
    this.setView({ k, x: (x0 + x1) / 2 - this.size.w / 2 / k, y: (y0 + y1) / 2 - this.size.h / 2 / k });
  }
}

export function useTakeoff(ed: TakeoffEditor) {
  useSyncExternalStore(
    ed.subscribe,
    () => ed.version,
    () => 0,
  );
  return ed;
}
