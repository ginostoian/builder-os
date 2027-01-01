/**
 * Things worth a second look before ordering. These are common rules of thumb, not regulations: what the appliance
 * makers and the fitters say comes first.
 */
import { dist, inside } from "@/core/floorplan/geometry";
import type { PlanDoc } from "@/core/floorplan/plan";
import { findRooms } from "@/core/floorplan/rooms";
import { topType, unitType } from "./catalogue";
import type { Kitchen, Unit } from "./model";
import { along, clash, corners, edgeBehind, edgesOf, footprint, meets, openingsOn, openingSpan, overlaps, spanOf, toWorld, worktopTop } from "./space";
import { throughWall } from "./place";

export type Check = { id: string; text: string; units: string[]; serious: boolean };
const name = (u: Unit) => unitType(u.type).label.toLowerCase();
const isHob = (u: Unit) => topType(u.top)?.kind === "hob" || u.type === "range";
const isSink = (u: Unit) => topType(u.top)?.kind === "sink";

export function checkKitchen(doc: PlanDoc, k: Kitchen): Check[] {
  const out: Check[] = [];
  const edges = edgesOf(doc);
  const rooms = findRooms(doc);
  const add = (id: string, text: string, units: Unit[], serious = false) => out.push({ id, text, units: units.map((u) => u.id), serious });
  const us = k.units;

  for (let i = 0; i < us.length; i++) {
    for (let j = i + 1; j < us.length; j++) {
      if (clash(k, us[i], us[j])) add(`clash:${us[i].id}:${us[j].id}`, `The ${name(us[i])} and the ${name(us[j])} overlap.`, [us[i], us[j]], true);
    }
  }
  for (const u of us) {
    if (throughWall(edges, u)) add(`wall:${u.id}`, `The ${name(u)} goes into a wall.`, [u], true);
    else if (rooms.length && u.type !== "hood-island" && !rooms.some((r) => inside(u, r.outline))) add(`out:${u.id}`, `The ${name(u)} is outside the room.`, [u], true);
    const top = topType(u.top);
    if (top && u.w < top.w) add(`fit:${u.id}`, `${top.label} needs a unit at least ${top.w} mm wide.`, [u], true);
    if (spanOf(k, u).to > doc.settings.ceiling) add(`high:${u.id}`, `The ${name(u)} is taller than the ceiling (${doc.settings.ceiling} mm).`, [u], true);
    const e = edgeBehind(edges, u);
    if (!e) continue;
    const s = along(e, u).s;
    for (const o of openingsOn(doc, e)) {
      if (meets(openingSpan(o.o), spanOf(k, u)) && s - u.w / 2 < o.to - 5 && s + u.w / 2 > o.from + 5) add(`open:${u.id}`, `The ${name(u)} is in front of a ${openingSpan(o.o).from > 0 ? "window" : "door"}.`, [u], true);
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
    const ahead = corners(u, { x: -u.w / 2 + 20, y: u.d / 2 + 5, w: u.w - 40, h: 895 });
    if (unitType(u.type).corner) continue;
    const hit = floor.find((o) => o.id !== u.id && Math.abs(Math.abs(o.r - u.r) - 180) < 2 && footprint(o).some((r) => overlaps(ahead, corners(o, r))));
    const blocked = hit ?? (edges.some((e) => { const p = along(e, toWorld(u, { x: 0, y: u.d / 2 + 900 })); return p.out < 0 && p.out > -900 && p.s > 0 && p.s < e.length && along(e, u).out > 0; }) ? u : undefined);
    if (blocked) add(`walk:${u.id}`, `There's less than 900 mm in front of the ${name(u)}. 1,000 to 1,200 mm is more comfortable, and lets doors and drawers open.`, blocked === u ? [u] : [u, blocked]);
  }
  const seen = new Set<string>();
  return out.filter((c) => !seen.has(c.text + c.units.join()) && seen.add(c.text + c.units.join())).sort((a, b) => Number(b.serious) - Number(a.serious));
}
