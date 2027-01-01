/** The planner's state, outside React so dragging stays smooth. The same shape as the floor plan editor's. */
import { useSyncExternalStore } from "react";
import type { Pt } from "@/core/floorplan/geometry";
import type { PlanDoc } from "@/core/floorplan/plan";
import type { Kitchen, Unit } from "@/core/kitchen/model";
import { addUnit, duplicateUnit, hitsSomething, kitchenOf, moveUnit, newUnit, patchUnit, placeUnit, removeUnits, withUnits } from "@/core/kitchen/place";
import { fitInto, fixesFor, tooNarrow, widestSpace, type Fix } from "@/core/kitchen/fixes";
import { checkKitchen, name } from "@/core/kitchen/checks";
import { unitType } from "@/core/kitchen/catalogue";
import { edgeBehind, edgesOf, type Edge } from "@/core/kitchen/space";

const HISTORY = 200;

export class KitchenEditor {
  private committed: PlanDoc;
  private live: PlanDoc | null = null;
  private past: PlanDoc[] = [];
  private future: PlanDoc[] = [];
  private listeners = new Set<() => void>();
  private keepers = new Set<() => void>();
  private lastKey = "";
  private edgeCache: { walls: unknown; openings: unknown; edges: Edge[] } | null = null;
  version = 0;
  selected: string | null = null;
  /** Why the last thing didn't go where it was put, and what would make it fit. */
  notice: { text: string; fix: Fix | null } | null = null;
  /** Whichever view is showing tells us where on the floor a point on screen is. */
  pointer: ((x: number, y: number) => Pt | null) | null = null;
  setPointer(fn: KitchenEditor["pointer"]) {
    this.pointer = fn;
  }

  constructor(doc: PlanDoc) {
    this.committed = doc;
  }
  get doc() {
    return this.live ?? this.committed;
  }
  get saved() {
    return this.committed;
  }
  get kitchen(): Kitchen {
    return kitchenOf(this.doc);
  }
  get unit(): Unit | null {
    return this.kitchen.units.find((u) => u.id === this.selected) ?? null;
  }
  get edges() {
    const { walls, openings } = this.committed;
    if (this.edgeCache?.walls !== walls || this.edgeCache.openings !== openings) this.edgeCache = { walls, openings, edges: edgesOf(this.committed) };
    return this.edgeCache.edges;
  }
  get canUndo() {
    return this.past.length > 0;
  }
  get canRedo() {
    return this.future.length > 0;
  }

  subscribe = (fn: () => void) => {
    this.listeners.add(fn);
    return () => void this.listeners.delete(fn);
  };
  onCommit = (fn: () => void) => {
    this.keepers.add(fn);
    return () => void this.keepers.delete(fn);
  };
  private changed() {
    this.version++;
    for (const fn of this.listeners) fn();
  }

  /** One undo step. Changes with the same key in a row, such as dragging a colour slider, count as one. */
  commitDoc(doc: PlanDoc, key = "") {
    this.live = null;
    this.notice = null;
    if (doc !== this.committed) {
      if (!key || key !== this.lastKey) this.past = [...this.past.slice(-HISTORY), this.committed];
      this.committed = doc;
      this.future = [];
      for (const fn of this.keepers) fn();
    }
    this.lastKey = key;
    this.changed();
  }
  commit(k: Kitchen, key = "") {
    this.commitDoc({ ...this.committed, kitchen: k }, key);
  }
  preview(k: Kitchen | null) {
    this.live = k && { ...this.committed, kitchen: k };
    this.notice = null;
    this.changed();
  }
  private jump(from: PlanDoc[], to: PlanDoc[]) {
    const doc = from.pop();
    if (!doc) return;
    to.push(this.committed);
    this.committed = doc;
    this.live = null;
    this.notice = null;
    this.lastKey = "";
    for (const fn of this.keepers) fn();
    this.changed();
  }
  undo = () => this.jump(this.past, this.future);
  redo = () => this.jump(this.future, this.past);

  select = (id: string | null) => {
    if (id === this.selected) return;
    this.selected = id;
    this.changed();
  };
  dismiss = () => {
    this.notice = null;
    this.changed();
  };
  private say(text: string, fix: Fix | null = null) {
    this.notice = { text, fix };
    this.changed();
  }
  patch(id: string, change: Partial<Unit>, key = "") {
    this.commit(patchUnit(kitchenOf(this.committed), id, change), key);
  }
  style(change: Partial<Kitchen["style"]>, key = "") {
    const k = kitchenOf(this.committed);
    this.commit({ ...k, style: { ...k.style, ...change } }, key);
  }
  remove = () => {
    if (!this.selected) return;
    const id = this.selected;
    this.selected = null;
    this.commit(removeUnits(kitchenOf(this.committed), [id]));
  };
  duplicate = () => {
    const d = this.selected && duplicateUnit(this.committed, kitchenOf(this.committed), this.selected);
    if (!d) return;
    this.selected = d.id;
    this.commit(d.k);
  };
  /** Next to the selected unit, or in the first space it fits. */
  add(type: string) {
    const k = kitchenOf(this.committed);
    const u = addUnit(this.committed, k, newUnit(k, type, this.committed.settings.ceiling), this.unit ?? undefined);
    this.selected = u.id;
    const full = withUnits(k, [...k.units, u]);
    this.commit(full);
    const t = unitType(type);
    if (["stool", "hood-island"].includes(type) || t.layout === "panel" || edgeBehind(this.edges, u) || this.edges.length === 0) return;
    // Beside an island unit is where it was meant to go.
    if (k.units.some((x) => x.island && Math.hypot(x.x - u.x, x.y - u.y) < (x.w + u.w) / 2 + 300)) return;
    const space = widestSpace(this.committed, k, u, this.edges);
    this.say(`There's no ${u.w} mm space on the walls for the ${name(u)}, so it's in the middle of the room.${space >= 100 ? ` The widest space left is ${space} mm.` : ""}`);
  }

  // ── Dragging, from any view ───────────────────────────────────────────────
  private fresh: Unit | null = null;
  /** What's being dragged, and where it's been asked to go. */
  private aim: { id: string; at: Pt } | null = null;
  drag(id: string, to: Pt) {
    const k = kitchenOf(this.committed);
    const u = k.units.find((x) => x.id === id);
    if (!u) return;
    this.selected = id;
    this.aim = { id, at: to };
    this.preview(moveUnit(this.committed, k, u, to, this.edges));
  }
  dragNew(type: string, at: Pt | null) {
    if (!at) return this.preview(null);
    const k = kitchenOf(this.committed);
    this.fresh = this.fresh?.type === type ? this.fresh : newUnit(k, type, this.committed.settings.ceiling);
    const u = placeUnit(this.committed, k, this.fresh, at, this.edges, true);
    this.selected = u.id;
    this.aim = { id: u.id, at };
    this.preview(withUnits(k, [...k.units, u]));
  }
  /** Stop dragging and leave everything as it was. */
  cancel() {
    this.fresh = null;
    this.aim = null;
    this.preview(null);
  }
  drop() {
    this.fresh = null;
    const aim = this.aim;
    this.aim = null;
    if (!this.live) return;
    this.commitDoc(this.live);
    const k = kitchenOf(this.committed);
    const u = aim && k.units.find((x) => x.id === aim.id);
    if (!u) return;
    const stuck = hitsSomething(this.committed, k, [u.id], this.edges);
    // Close to where it was let go is where it was meant to be.
    if (!stuck && Math.hypot(u.x - aim.at.x, u.y - aim.at.y) < 200) return;
    const small = tooNarrow(this.committed, k, u, aim.at, this.edges);
    if (small) {
      const where = stuck ? "so it overlaps" : edgeBehind(this.edges, u) ? "so it's gone in the nearest place it fits" : "so it's standing in the room";
      this.say(`That space is ${small.space} mm wide and the ${name(u)} is ${u.w} mm, ${where}.`, fitInto(k, u, small.e, small.f));
    } else if (stuck) {
      const check = checkKitchen(this.committed, k).find((c) => c.serious && c.units.includes(u.id));
      this.say(`There isn't room for the ${name(u)} there.`, check ? (fixesFor(this.committed, k, check)[0] ?? null) : null);
    }
  }
}

export function useKitchen(ed: KitchenEditor) {
  return useSyncExternalStore(ed.subscribe, () => ed.version, () => ed.version);
}
