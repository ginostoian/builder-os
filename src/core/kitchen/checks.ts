/**
 * Things worth a second look before ordering. These are common rules of thumb, not regulations: what the appliance
 * makers and the fitters say comes first.
 */
import { itemType, openingType } from "@/core/floorplan/catalogue";
import { dist, inside, turn } from "@/core/floorplan/geometry";
import type { PlanDoc } from "@/core/floorplan/plan";
import { itemCorners } from "@/core/floorplan/scene";
import { wallOutline } from "@/core/floorplan/walls";
import { findRooms } from "@/core/floorplan/rooms";
import { topType, unitType } from "./catalogue";
import type { Kitchen, Unit } from "./model";
import { along, clash, corners, doorways, edgeBehind, edgesOf, footprint, freeAlong, meets, openingsOn, openingSpan, overlaps, spanOf, toWorld, worktopTop, type Edge, type Span } from "./space";
import { throughWall } from "./place";

export type Check = { id: string; text: string; units: string[]; serious: boolean };
/** What to call it mid-sentence, where its label wouldn't read well. */
const SAID: Record<string, string> = { "base-door": "base unit", "base-drawerline": "drawer and door unit", "base-drawers": "three-drawer unit", "base-pan": "pan drawer unit", "base-hob": "hob unit", "base-bin": "bin unit", "base-open": "open shelf unit", "panel-tall": "tall end panel", "worktop-gap": "worktop" };
export const name = (u: Pick<Unit, "type">) => SAID[u.type] ?? unitType(u.type).label.replace(/^(?!American|L-)./, (x) => x.toLowerCase());
const isHob = (u: Unit) => topType(u.top)?.kind === "hob" || u.type === "range";
const isSink = (u: Unit) => topType(u.top)?.kind === "sink";
const isFiller = (u: Unit) => u.type.startsWith("filler");
const isPanel = (u: Unit) => u.type.startsWith("panel");
/** Has a door, drawer or flap of its own that needs room in front. */
const opens = (u: Unit) => !isFiller(u) && !isPanel(u) && !unitType(u.type).corner && !["stool", "shelf", "worktop-gap", "hood", "hood-island"].includes(u.type) && !["open", "wine"].includes(u.layout ?? unitType(u.type).layout ?? "");
const list = (ns: number[]) => (ns.length > 1 ? `${ns.slice(0, -1).join(", ")} or ${ns[ns.length - 1]}` : String(ns[0]));

/** The stretch of wall it's standing in, up to whatever is either side, or null if its middle is behind something. */
export function spaceAt(doc: PlanDoc, k: Kitchen, e: Edge, u: Unit): Span | null {
  const s = along(e, u).s;
  return freeAlong(doc, k, e, spanOf(k, u), u.d, u.id).find((f) => s > f.from && s < f.to) ?? null;
}

export function checkKitchen(doc: PlanDoc, k: Kitchen): Check[] {
  const out: Check[] = [];
  const edges = edgesOf(doc);
  const rooms = findRooms(doc);
  const add = (id: string, text: string, units: Unit[], serious = false) => out.push({ id, text, units: units.map((u) => u.id), serious });
  const us = k.units;

  const on = new Map(us.map((u) => [u.id, edgeBehind(edges, u)]));
  const tight = (u: Unit) => {
    const e = on.get(u.id);
    const f = e && spaceAt(doc, k, e, u);
    return f && f.to - f.from < u.w - 2 ? ` The space there is ${Math.floor(f.to - f.from)} mm wide and the ${name(u)} is ${u.w} mm.` : "";
  };
  const both = (a: Unit, b: Unit) => (name(a) === name(b) ? `Two ${name(a)}s` : `The ${name(a)} and the ${name(b)}`);

  // ── Things that can't be built as drawn ──
  for (let i = 0; i < us.length; i++) {
    for (let j = i + 1; j < us.length; j++) {
      // The newer one is usually the one in the wrong place.
      if (clash(k, us[i], us[j])) add(`clash:${us[i].id}:${us[j].id}`, `${both(us[i], us[j])} overlap.${tight(us[j]) || tight(us[i])}`, [us[j], us[i]], true);
    }
  }
  const doors = doorways(doc);
  for (const u of us) {
    const t = unitType(u.type);
    const shape = footprint(u).map((r) => corners(u, r));
    const e = on.get(u.id) ?? null;
    if (throughWall(doc, edges, u)) add(`wall:${u.id}`, `The ${name(u)} goes into a wall.${tight(u)}`, [u], true);
    else if (rooms.length && !rooms.some((r) => inside(u, r.outline))) add(`out:${u.id}`, `The ${name(u)} is outside the room.`, [u], true);
    else if (t.mount === "wall" && !e && u.type !== "hood-island" && edges.length) add(`float:${u.id}`, `The ${name(u)} isn't against a wall, so there's nothing to hang it on.`, [u], true);
    const top = topType(u.top);
    if (top && u.w < top.w) add(`fit:${u.id}`, `${top.label} needs a unit at least ${top.w} mm wide.`, [u], true);
    if (spanOf(k, u).to > doc.settings.ceiling) add(`high:${u.id}`, `The ${name(u)} is taller than the ceiling (${doc.settings.ceiling} mm).`, [u], true);
    if (!t.widths.includes(u.w) && !isFiller(u) && !isPanel(u) && !["worktop-gap", "shelf", "stool"].includes(u.type)) {
      if (t.appliance && !t.appliance.includes("extractor")) add(`size:${u.id}`, `The ${name(u)} is ${u.w} mm wide, but the appliance comes as ${list(t.widths)} mm.`, [u], true);
      else add(`size:${u.id}`, `${u.w} mm isn't a usual width for the ${name(u)}. Check your supplier makes it, or use a smaller one and a filler.`, [u]);
    }

    for (const o of doc.openings) {
      const span = openingSpan(o);
      if (!meets(span, spanOf(k, u))) continue;
      const here = e && openingsOn(doc, e).find((x) => x.o.id === o.id);
      const s = e ? along(e, u).s : 0;
      if (here && s - u.w / 2 < here.to - 2 && s + u.w / 2 > here.from + 2) {
        add(`open:${u.id}`, `The ${name(u)} is in front of a ${span.from > 0 ? "window" : "door"}.`, [u], true);
        continue;
      }
      if (openingType(o.type).category !== "doors") continue;
      const d = doors.find((x) => x.id === o.id);
      if (!d) continue;
      if (d.ways.some((w) => shape.some((c) => overlaps(c, w, 20)))) add(`way:${u.id}:${o.id}`, `The ${name(u)} blocks the way through a door.`, [u], true);
      else if (d.swing.some((p) => shape.some((c) => inside(p, c)))) add(`swing:${u.id}:${o.id}`, `A door hits the ${name(u)} when it opens. Move the unit, or change which way the door opens in Edit the room.`, [u], true);
    }

    for (const i of doc.items) {
      if (["rooflight", "towel-rail"].includes(i.type)) continue;
      const up = i.type === "boiler" || i.type === "unit-wall" ? { from: 1_300, to: 2_200 } : i.type === "radiator" ? { from: 0, to: 700 } : ["column", "chimney", "stairs", "cylinder", "fridge", "fridge-us", "unit-tall"].includes(i.type) ? { from: 0, to: 2_400 } : { from: 0, to: 900 };
      if (meets(up, spanOf(k, u)) && shape.some((c) => overlaps(c, itemCorners(i), 10))) add(`item:${u.id}:${i.id}`, `The ${name(u)} is in the same place as the ${itemType(i.type).label.toLowerCase()} on your floor plan.`, [u], true);
    }

    // Something square across the front, such as where two runs meet with no corner unit.
    if (opens(u)) {
      const ahead = corners(u, { x: -u.w / 2 + 10, y: u.d / 2 + 5, w: u.w - 20, h: 295 });
      const wide = corners(u, { x: -u.w / 2 - 40, y: u.d / 2 + 5, w: u.w + 80, h: 295 });
      const others = us.filter((o) => o.id !== u.id && o.type !== "stool" && !isPanel(o) && meets(spanOf(k, u), spanOf(k, o)));
      const hit = others.find((o) => footprint(o).some((r) => overlaps(ahead, corners(o, r))));
      if (hit) add(`shut:${u.id}`, `The ${name(u)} can't open, because the ${name(hit)} is right in front of it.`, [u, hit], true);
      else if (doc.walls.some((w) => w.kind !== "remove" && overlaps(ahead, wallOutline(w, doc.walls)))) add(`shut:${u.id}`, `The ${name(u)} can't open, because there's a wall right in front of it.`, [u], true);
      else {
        const beside = others.find((o) => Math.abs(Math.abs(turn(o.r - u.r + 180) - 180) - 90) < 2 && footprint(o).some((r) => overlaps(wide, corners(o, r))));
        if (beside) add(`handle:${u.id}`, `The ${name(u)} is tight into a corner. Leave about 50 mm with a filler, so its door or drawers clear the ${name(beside)}'s handles.`, [u, beside]);
      }
    }
    if (t.mount === "wall" && !t.appliance && u.type !== "shelf") {
      const gap = spanOf(k, u).from - worktopTop(k);
      if (gap >= 0 && gap < 400) add(`low:${u.id}`, `There's only ${Math.round(gap)} mm between the worktop and the ${name(u)}. 450 to 500 mm is usual.`, [u]);
    }
  }

  // ── Gaps too thin for a unit, and runs with no room to spare ──
  for (const e of edges) {
    const standing = us.filter((u) => on.get(u.id) === e);
    for (const [band, units] of [[{ from: 0, to: k.heights.plinth + 700 }, standing.filter((u) => unitType(u.type).mount !== "wall")], [{ from: k.heights.wall, to: k.heights.wall + 300 }, standing.filter((u) => unitType(u.type).mount === "wall" && !unitType(u.type).bare)]] as [Span, Unit[]][]) {
      if (!units.length) continue;
      const holes = openingsOn(doc, e).filter((o) => meets(openingSpan(o.o), band));
      const free = freeAlong(doc, k, e, band, 250);
      for (const f of free) {
        const gap = f.to - f.from;
        const beside = units.find((u) => { const s = along(e, u).s; return Math.abs(s - u.w / 2 - f.to) < 3 || Math.abs(s + u.w / 2 - f.from) < 3; });
        // Beside a window or door, a gap is usually meant.
        if (gap < 4 || gap >= 150 || !beside || holes.some((h) => Math.abs(h.to - f.from) < 3 || Math.abs(h.from - f.to) < 3)) continue;
        add(`gap:${beside.id}:${Math.round(f.from)}`, `The gap beside the ${name(beside)} is ${Math.round(gap)} mm.${gap >= 10 ? " A filler would close it." : " Move it up, or check your sizes."}`, [beside]);
      }
      if (!free.length && !holes.length && !units.some(isFiller) && units.length > 1) add(`full:${units[0].id}`, `The ${band.from ? "wall units" : "units"} fill one wall exactly, with nothing to spare. Walls are rarely straight, so allow about 20 mm and cover it with a filler.`, [units[0]]);
    }
  }

  // Cooking and water.
  const hobs = us.filter(isHob);
  const sinks = us.filter(isSink);
  for (const h of hobs) {
    for (const s of sinks) {
      const gap = dist(h, s) - h.w / 2 - s.w / 2;
      if (gap < 300 && Math.abs(h.r - s.r) < 2) add(`hobsink:${h.id}`, "Leave at least 300 mm of worktop between the hob and the sink.", [h, s]);
    }
    const e = edgeBehind(edges, h);
    if (e) {
      const at = along(e, h).s;
      const beside = us.find((u) => unitType(u.type).mount === "tall" && edgeBehind(edges, u) === e && Math.abs(along(e, u).s - at) < (u.w + h.w) / 2 + 250);
      if (beside) add(`hobtall:${h.id}`, "There's a tall unit right beside the hob. Most makers ask for a gap of 300 mm or more.", [h, beside]);
      const over = us.find((u) => unitType(u.type).mount === "wall" && !unitType(u.type).appliance && u.type !== "shelf" && edgeBehind(edges, u) === e && Math.abs(along(e, u).s - at) < (u.w + h.w) / 2 - 20);
      if (over && spanOf(k, over).from - worktopTop(k) < 750) add(`hobwall:${h.id}`, "There's a wall unit over the hob. Check the height the hob's maker allows.", [h, over]);
      if (openingsOn(doc, e).some((o) => openingSpan(o.o).from > 0 && at > o.from && at < o.to)) add(`hobwindow:${h.id}`, "The hob is under a window. Curtains, blinds and draughts can be a hazard.", [h]);
      const hood = us.some((u) => unitType(u.type).appliance?.includes("hood") || unitType(u.type).appliance?.includes("extractor"));
      if (!hood && h.top !== "hob-venting") add(`hood:${h.id}`, "There's no extractor. Cooking areas need some way to take steam and smells out.", [h]);
    } else if (!us.some((u) => u.type === "hood-island") && h.top !== "hob-venting") add(`hood:${h.id}`, "The island hob has no extractor. Add one over it, or use a venting hob.", [h]);
  }
  const dish = us.find((u) => u.type.startsWith("dishwasher"));
  if (dish && sinks.length && Math.min(...sinks.map((s) => dist(s, dish))) > 2_000) add("dish", "The dishwasher is over 2 m from the sink. Closer makes the plumbing simpler.", [dish]);
  if (us.length > 4 && hobs.length === 0) add("nohob", "There's no hob or cooker yet.", []);
  if (us.length > 4 && sinks.length === 0) add("nosink", "There's no sink yet.", []);

  // Room to walk and open doors: look straight out from the front of everything on the floor.
  const floor = us.filter((u) => unitType(u.type).mount !== "wall" && !["stool", "panel-base", "panel-tall"].includes(u.type));
  for (const u of floor) {
    if (out.some((c) => c.id.startsWith("walk:"))) break;
    if (isFiller(u) || out.some((c) => c.id === `shut:${u.id}`)) continue;
    const ahead = corners(u, { x: -u.w / 2 + 20, y: u.d / 2 + 5, w: u.w - 40, h: 895 });
    if (unitType(u.type).corner) continue;
    const hit = floor.find((o) => o.id !== u.id && Math.abs(Math.abs(o.r - u.r) - 180) < 2 && footprint(o).some((r) => overlaps(ahead, corners(o, r))));
    const blocked = hit ?? (edges.some((e) => { const p = along(e, toWorld(u, { x: 0, y: u.d / 2 + 900 })); return p.out < 0 && p.out > -900 && p.s > 0 && p.s < e.length && along(e, u).out > 0; }) ? u : undefined);
    if (blocked) add(`walk:${u.id}`, `There's less than 900 mm in front of the ${name(u)}. 1,000 to 1,200 mm is more comfortable, and lets doors and drawers open.`, blocked === u ? [u] : [u, blocked]);
  }
  const seen = new Set<string>();
  return out.filter((c) => !seen.has(c.text + c.units.join()) && seen.add(c.text + c.units.join())).sort((a, b) => Number(b.serious) - Number(a.serious));
}
