/**
 * The editor's state, separate from React so the canvas can redraw at full speed while you drag. React reads it
 * with `useEditor`. Tools change the plan through `commit` (one undo step) or `preview` (while dragging).
 */
import { useSyncExternalStore } from "react";
import { tidy, getEntity, type Ref } from "@/core/floorplan/edit";
import { inside, type Pt } from "@/core/floorplan/geometry";
import type { PlanDoc, WallKind } from "@/core/floorplan/plan";
import { findRooms, type Room } from "@/core/floorplan/rooms";
import { planBounds } from "@/core/floorplan/scene";
import type { Tool, ToolId, ToolInfo } from "./tools/types";

export type View = { x: number; y: number; /** Millimetres per pixel. */ scale: number };
export type Options = { thickness: number; wallKind: WallKind; dimensions: boolean; snap: boolean };

const HISTORY = 200;
export const MIN_SCALE = 0.8;
export const MAX_SCALE = 120;

export class PlanEditor {
  private committed: PlanDoc;
  private live: PlanDoc | null = null;
  private past: PlanDoc[] = [];
  private future: PlanDoc[] = [];
  private listeners = new Set<() => void>();
  private keepers = new Set<() => void>();
  private lastKey = "";
  private roomsFor: PlanDoc | null = null;
  private roomsCache: Room[] = [];
  private tools: Record<ToolId, Tool>;

  version = 0;
  selection: Ref[] = [];
  /** A point in the room whose details are showing. */
  roomPoint: Pt | null = null;
  toolId: ToolId = "select";
  /** What the place tool is putting down (a catalogue id). */
  placing: string | null = null;
  view: View = { x: 0, y: 0, scale: 12 };
  size = { w: 0, h: 0 };
  options: Options = { thickness: 100, wallKind: "existing", dimensions: true, snap: true };

  /** Key → tool. */
  shortcuts: Record<string, ToolId>;

  constructor(doc: PlanDoc, tools: Record<ToolId, ToolInfo>) {
    this.committed = doc;
    const list = Object.values(tools);
    this.tools = Object.fromEntries(list.map((t) => [t.id, t.make(this)])) as Record<ToolId, Tool>;
    this.shortcuts = Object.fromEntries(list.filter((t) => t.shortcut).map((t) => [t.shortcut, t.id]));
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
  get rooms() {
    if (this.roomsFor !== this.doc) {
      this.roomsCache = findRooms(this.doc);
      this.roomsFor = this.doc;
    }
    return this.roomsCache;
  }
  get room() {
    const p = this.roomPoint;
    return p ? (this.rooms.filter((r) => inside(p, r.outline)).at(-1) ?? null) : null;
  }
  get canUndo() {
    return this.past.length > 0;
  }
  get canRedo() {
    return this.future.length > 0;
  }
  /** So many screen pixels, in millimetres. */
  px = (n: number) => n * this.view.scale;

  subscribe = (fn: () => void) => {
    this.listeners.add(fn);
    return () => void this.listeners.delete(fn);
  };
  /** Hear about each change that should be saved (not every drag movement). */
  onCommit = (fn: () => void) => {
    this.keepers.add(fn);
    return () => void this.keepers.delete(fn);
  };
  changed() {
    this.version++;
    for (const fn of this.listeners) fn();
  }

  // ── Changing the plan ─────────────────────────────────────────────────────
  /** Show a change without keeping it, while something's being dragged. */
  preview(doc: PlanDoc | null) {
    this.live = doc;
    this.changed();
  }
  /** Keep a change. Repeats with the same `key` (typing, nudging) count as one undo step. */
  commit(doc: PlanDoc, key = "") {
    this.live = null;
    const next = tidy(doc);
    if (next !== this.committed) {
      if (!key || key !== this.lastKey) this.past = [...this.past.slice(-HISTORY + 1), this.committed];
      this.lastKey = key;
      this.future = [];
      this.committed = next;
      this.pruneSelection();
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
  private step(from: PlanDoc[], to: PlanDoc[]) {
    this.tool.cancel?.();
    const doc = from.pop();
    if (!doc) return;
    to.push(this.committed);
    this.committed = doc;
    this.live = null;
    this.lastKey = "";
    this.pruneSelection();
    for (const fn of this.keepers) fn();
    this.changed();
  }
  private pruneSelection() {
    this.selection = this.selection.filter((r) => getEntity(this.committed, r));
  }

  // ── Selection and tools ───────────────────────────────────────────────────
  select(refs: Ref[], roomPoint: Pt | null = null) {
    this.selection = refs;
    this.roomPoint = roomPoint;
    this.lastKey = "";
    this.changed();
  }
  setTool(id: ToolId, placing: string | null = null) {
    this.tool.cancel?.();
    this.live = null;
    this.toolId = id;
    this.placing = placing;
    if (id !== "select") {
      this.selection = [];
      this.roomPoint = null;
    }
    this.changed();
  }
  setOptions(change: Partial<Options>) {
    this.options = { ...this.options, ...change };
    this.changed();
  }

  // ── The view ──────────────────────────────────────────────────────────────
  toPlan = (p: Pt): Pt => ({ x: this.view.x + p.x * this.view.scale, y: this.view.y + p.y * this.view.scale });
  toScreen = (p: Pt): Pt => ({ x: (p.x - this.view.x) / this.view.scale, y: (p.y - this.view.y) / this.view.scale });
  pan(dx: number, dy: number) {
    this.view = { ...this.view, x: this.view.x - dx * this.view.scale, y: this.view.y - dy * this.view.scale };
    this.changed();
  }
  /** Zoom keeping the plan still under a point on screen. */
  zoom(factor: number, at: Pt = { x: this.size.w / 2, y: this.size.h / 2 }) {
    const p = this.toPlan(at);
    const scale = Math.min(MAX_SCALE, Math.max(MIN_SCALE, this.view.scale / factor));
    this.view = { scale, x: p.x - at.x * scale, y: p.y - at.y * scale };
    this.changed();
  }
  fit() {
    const { w, h } = this.size;
    if (!w || !h) return;
    const b = planBounds(this.doc) ?? { x: 0, y: 0, w: 8_000, h: 6_000 };
    const pad = Math.min(56, w * 0.08);
    const scale = Math.min(MAX_SCALE, Math.max(MIN_SCALE, b.w / (w - pad * 2), b.h / (h - pad * 2 - 40)));
    this.view = { scale, x: b.x + b.w / 2 - (w / 2) * scale, y: b.y + b.h / 2 - (h / 2 - 10) * scale };
    this.changed();
  }
}

export function useEditor(ed: PlanEditor) {
  useSyncExternalStore(ed.subscribe, () => ed.version, () => 0);
  return ed;
}
