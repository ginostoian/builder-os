/**
 * Putting right what the checks find, or what won't go where it was dropped. Every fix is tried first, and only
 * offered if it leaves the kitchen with fewer problems than before.
 */
import type { Pt } from "@/core/floorplan/geometry";
import { newKey, type PlanDoc } from "@/core/floorplan/plan";
import { topType, unitType } from "./catalogue";
import { checkKitchen, spaceAt, type Check } from "./checks";
import { KITCHEN_LIMITS, type Kitchen, type Unit } from "./model";
import { fitAlong, newUnit, onWall, SNUG, withUnits } from "./place";
import { along, edgeBehind, edgesOf, freeAlong, spanOf, turnOf, type Edge, type Span } from "./space";

export type Fix = { label: string; kitchen: Kitchen };

const replace = (k: Kitchen, u: Unit, extra: Unit[] = []) => withUnits(k, [...(k.units.some((x) => x.id === u.id) ? k.units.map((x) => (x.id === u.id ? u : x)) : [...k.units, u]), ...extra]);
/** "An 80 mm filler", "a 90 mm filler". */
const a = (n: number) => (/^(8|11$|18$)/.test(String(n)) ? "an" : "a");
const serious = (doc: PlanDoc, k: Kitchen) => checkKitchen(doc, k).filter((c) => c.serious).length;

/** A filler to match, or null where one wouldn't belong, such as beside a freestanding cooker. */
function fillerFor(k: Kitchen, beside: Unit, e: Edge, f: Span): Unit | null {
  const mount = unitType(beside.type).mount;
  const type = mount === "base" ? "filler" : mount === "wall" ? "filler-wall" : mount === "tall" ? "filler-tall" : null;
  const w = Math.floor(f.to - f.from);
  if (!type || w < 10 || w > 150 || k.units.length >= KITCHEN_LIMITS.units) return null;
  return onWall(e, { ...newUnit(k, type), id: newKey(), w, h: beside.h, d: beside.d, ...(beside.z !== undefined && { z: beside.z }) }, (f.from + f.to) / 2);
}

/** The widest size of this unit that goes in the space, with a filler for what's left. */
export function fitInto(k: Kitchen, u: Unit, e: Edge, f: Span): Fix | null {
  const t = unitType(u.type);
  if (t.corner || t.layout === "panel" || t.layout === "fill") return null;
  const space = f.to - f.from;
  const w = Math.max(0, ...t.widths.filter((x) => x <= space + SNUG && x < u.w && x >= (topType(u.top)?.w ?? 0)));
  if (!w) return null;
  const small = onWall(e, { ...u, w }, f.from + w / 2);
  const filler = fillerFor(k, small, e, { from: f.from + w, to: f.to });
  return { label: `Use ${a(w)} ${w} mm one${filler ? ` and ${a(filler.w)} ${filler.w} mm filler` : ""}`, kitchen: replace(k, small, filler ? [filler] : []) };
}

/** Fixes for one thing the checks found, best first. */
export function fixesFor(doc: PlanDoc, k: Kitchen, c: Check): Fix[] {
  const kind = c.id.split(":")[0];
  const edges = edgesOf(doc);
  const before = serious(doc, k);
  const better = (f: Fix | null): f is Fix => Boolean(f) && (c.serious ? serious(doc, f!.kitchen) < before : serious(doc, f!.kitchen) <= before && !checkKitchen(doc, f!.kitchen).some((x) => x.id === c.id));
  const us = c.units.flatMap((id) => k.units.filter((u) => u.id === id));
  if (kind === "gap") {
    const e = us[0] && edgeBehind(edges, us[0]);
    if (!e) return [];
    const at = Number(c.id.split(":")[2]);
    const f = freeAlong(doc, k, e, spanOf(k, us[0]), 250).find((x) => Math.abs(x.from - at) < 2);
    const filler = f && fillerFor(k, us[0], e, f);
    return [filler ? { label: `Add ${a(filler.w)} ${filler.w} mm filler`, kitchen: replace(k, filler) } : null].filter(better);
  }
  if (!["clash", "wall", "out", "float", "open", "way", "swing", "size", "shut", "item"].includes(kind)) return [];
  for (const u of kind === "clash" ? us : us.slice(0, 1)) {
    const e = edgeBehind(edges, u) ?? edges.filter((x) => Math.abs(along(x, u).out - u.d / 2) < 700 && turnOf(x) === u.r).sort((a, b) => Math.abs(along(a, u).out - u.d / 2) - Math.abs(along(b, u).out - u.d / 2))[0];
    if (!e) continue;
    const f = spaceAt(doc, k, e, u);
    const s = along(e, u).s;
    const to = fitAlong(doc, k, e, u, s, 130);
    const fixes = [
      f && (f.to - f.from < u.w - SNUG || kind === "size") ? fitInto(k, u, e, f) : null,
      to && to.moved < 2_500 ? { label: to.moved < 1 ? "Put it back against the wall" : `Move it ${Math.round(to.moved).toLocaleString("en-GB")} mm to where it fits`, kitchen: replace(k, onWall(e, u, to.s)) } : null,
    ].filter(better);
    if (fixes.length) return fixes;
  }
  return [];
}

/** When something's dropped on a space that's too narrow for it: how wide the space is, and where. */
export function tooNarrow(doc: PlanDoc, k: Kitchen, u: Unit, p: Pt, edges: Edge[]): { e: Edge; f: Span; space: number } | null {
  const e = edges
    .map((x) => ({ x, at: along(x, p) }))
    .filter(({ x, at }) => at.out > -300 && at.s > 0 && at.s < x.length && at.out - u.d / 2 < 450)
    .sort((a, b) => Math.abs(a.at.out - u.d / 2) - Math.abs(b.at.out - u.d / 2))[0]?.x;
  if (!e) return null;
  const s = along(e, p).s;
  const f = freeAlong(doc, k, e, spanOf(k, u), u.d, u.id).find((x) => s > x.from && s < x.to);
  return f && f.to - f.from < u.w - SNUG && f.to - f.from >= 100 ? { e, f, space: Math.floor(f.to - f.from + 0.01) } : null;
}

/** The widest free stretch of wall for something like this, in millimetres. */
export const widestSpace = (doc: PlanDoc, k: Kitchen, u: Unit, edges: Edge[]) => Math.floor(Math.max(0, ...edges.flatMap((e) => freeAlong(doc, k, e, spanOf(k, u), u.d, u.id).map((f) => f.to - f.from))));
