/**
 * Counts everything in a kitchen, prices it, and turns it into quote lines. Prices live apart from the plan (they
 * never go to clients): each row has a `key`, and a price book is a list of key → price.
 */
import { z } from "zod";
import type { PlanDoc } from "@/core/floorplan/plan";
import { findRooms, type Room } from "@/core/floorplan/rooms";
import { INSIDES, TAPS, topType, unitType } from "./catalogue";
import { ORDERED, panels } from "./fronts";
import { FINISHES, FRONT_STYLES, HANDLES } from "./finishes";
import type { Front, Kitchen, Unit } from "./model";
import { edgesOf } from "./space";
import { endPanels, frontOf, handleOf, plinthLength, showsBack, splashPieces, worktopRuns } from "./tops";

export const PART_GROUPS = ["Units", "Doors and drawer fronts", "Handles", "Inside the units", "Worktops", "Sinks, taps and hobs", "Appliances", "Panels and plinths", "Splashback", "Flooring"] as const;
export type PartGroup = (typeof PART_GROUPS)[number];
export type PartUnit = "each" | "m" | "m²";
export type Part = { key: string; group: PartGroup; name: string; detail?: string; code?: string; qty: number; unit: PartUnit };

const styleName = (f: Front) => FRONT_STYLES.find((s) => s.id === f.style)?.label ?? "Flat";
export const frontName = (f: Front) => [f.name, styleName(f).toLowerCase(), f.tex ? null : FINISHES.find((x) => x.id === f.finish)?.label.toLowerCase()].filter(Boolean).join(", ");
const r2 = (n: number) => Math.round(n * 100) / 100;
/** "600 × 720 × 560 mm" */
const size = (...mm: number[]) => `${mm.map((n) => Math.round(n)).join(" × ")} mm`;

/** The room the kitchen's in: the one most of its units stand in. */
export function kitchenRoom(doc: PlanDoc, k: Kitchen, rooms: Room[] = findRooms(doc)): Room | null {
  let best: { room: Room; n: number } | null = null;
  for (const room of rooms) {
    const xs = room.outline.map((p) => p.x);
    const ys = room.outline.map((p) => p.y);
    const n = k.units.filter((u) => u.x > Math.min(...xs) && u.x < Math.max(...xs) && u.y > Math.min(...ys) && u.y < Math.max(...ys)).length;
    if (!best || n > best.n || (n === best.n && /kitchen/i.test(room.label?.text ?? ""))) best = { room, n };
  }
  return best?.room ?? null;
}

/** Everything in the kitchen, counted. The same things are added together. */
export function partsOf(doc: PlanDoc, k: Kitchen): Part[] {
  const rows = new Map<string, Part>();
  const put = (p: Part) => {
    const id = `${p.key}|${p.detail ?? ""}`;
    const had = rows.get(id);
    rows.set(id, had ? { ...had, qty: had.qty + p.qty } : p);
  };
  const edges = edgesOf(doc);
  let plinth = 0;
  for (const u of k.units) {
    const t = unitType(u.type);
    const front = frontOf(k, u);
    const look = frontName(front);
    if (u.type === "worktop-gap") {
      // Only worktop.
    } else if (u.type === "stool") put({ key: "stool", group: "Appliances", name: t.label, qty: 1, unit: "each" });
    else if (t.layout === "panel" || t.layout === "fill") put({ key: `panel:${u.w}x${u.h}x${u.d}`, group: "Panels and plinths", name: `${t.label} ${size(u.w, u.h, u.d)}`, detail: look, code: front.code, qty: 1, unit: "each" });
    else if (u.type === "shelf") put({ key: `shelf:${u.w}`, group: "Units", name: `Floating shelf ${u.w} mm`, detail: look, qty: 1, unit: "each" });
    else if (!t.bare) {
      put({ key: `unit:${u.type}:${u.w}x${u.h}x${u.d}`, group: "Units", name: `${t.label} ${size(u.w, u.h, u.d)}`, qty: 1, unit: "each" });
      const handle = handleOf(k, u);
      for (const p of panels(u)) {
        if (ORDERED.includes(p.kind)) {
          const glass = u.glass && (p.kind === "door" || p.kind === "lift");
          const what = glass ? "Glass door" : p.kind === "drawer" ? "Drawer front" : p.kind === "fill" ? "Panel" : "Door";
          put({ key: `front:${glass ? "glass:" : ""}${Math.round(p.w)}x${Math.round(p.h)}`, group: "Doors and drawer fronts", name: `${what} ${size(p.w, p.h)}`, detail: look, code: front.code, qty: 1, unit: "each" });
        }
        if (["door", "drawer", "pull", "lift"].includes(p.kind) && !["push", "channel"].includes(handle.style)) {
          const style = handle.style === "cup" ? (p.kind === "drawer" || p.kind === "pull" ? "Cup handle" : "Knob") : `${HANDLES.find((h) => h.id === handle.style)?.label ?? "Handle"}${handle.style === "knob" ? "" : " handle"}`;
          put({ key: `handle:${style.toLowerCase().replace(/ /g, "-")}`, group: "Handles", name: style, detail: handle.name, code: handle.code, qty: 1, unit: "each" });
        }
      }
      if (u.inside && u.inside !== "shelves" && u.inside !== "empty") {
        const label = INSIDES.find((i) => i.id === u.inside)?.label;
        if (label) put({ key: `inside:${u.inside}:${u.w}`, group: "Inside the units", name: `${label}, for a ${u.w} mm unit`, qty: 1, unit: "each" });
      }
      const ends = endPanels(doc, k, u, edges).length;
      if (ends) put({ key: `end:${u.h}x${u.d}`, group: "Panels and plinths", name: `End panel ${size(u.h, u.d)}`, detail: look, code: front.code, qty: ends, unit: "each" });
      if (showsBack(u, edges, k)) put({ key: `back:${u.h}`, group: "Panels and plinths", name: `Island back panel, ${u.h} mm high`, detail: look, qty: u.w / 1_000, unit: "m" });
    }
    const top = topType(u.top);
    if (top) put({ key: `top:${top.id}`, group: "Sinks, taps and hobs", name: top.label, qty: 1, unit: "each" });
    if (top?.kind === "sink" && u.tap) {
      const tap = TAPS.find((x) => x.id === u.tap);
      if (tap) put({ key: `tap:${tap.id}`, group: "Sinks, taps and hobs", name: tap.label, detail: handleOf(k, u).name, qty: 1, unit: "each" });
    }
    for (const a of t.appliance?.split("+") ?? []) {
      const name = a === "hood-built" ? "Built-in extractor" : `${t.group === "housing" || t.group === "wall" ? "Built-in " : ""}${a}`;
      put({ key: `app:${a.replace(/ /g, "-")}:${u.w}`, group: "Appliances", name: `${name[0].toUpperCase()}${name.slice(1)}, ${u.w} mm`, qty: 1, unit: "each" });
    }
    plinth += plinthLength(doc, k, u, edges);
  }
  if (plinth) put({ key: "plinth", group: "Panels and plinths", name: `Plinth, ${k.heights.plinth} mm high`, detail: k.style.plinth ? undefined : frontName(k.style.fronts.base), qty: plinth / 1_000, unit: "m" });

  const runs = worktopRuns(doc, k, edges);
  for (const w of new Set(runs.map((r) => r.worktop))) {
    const mine = runs.filter((r) => r.worktop === w);
    for (const depth of [...new Set(mine.map((r) => r.depth))].sort((a, b) => a - b)) {
      const pieces = mine.filter((r) => r.depth === depth).map((r) => r.length).sort((a, b) => b - a);
      put({ key: `worktop:${depth}x${w.t}`, group: "Worktops", name: `${w.name}, ${w.t} mm thick, ${depth} mm deep`, detail: `${pieces.length === 1 ? "1 piece" : `${pieces.length} pieces`}: ${pieces.map((p) => `${(p / 1_000).toFixed(2)} m`).join(", ")}`, code: w.code, qty: pieces.reduce((a, b) => a + b, 0) / 1_000, unit: "m" });
    }
  }
  const splash = splashPieces(doc, k, edges);
  if (splash.length) {
    const s = k.style.splash;
    if (s.kind === "upstand") put({ key: "splash:upstand", group: "Splashback", name: `Upstand, ${k.style.worktop.name}`, qty: splash.reduce((n, p) => n + p.w, 0) / 1_000, unit: "m" });
    else put({ key: `splash:${s.kind}`, group: "Splashback", name: s.kind === "tiles" ? (s.surface?.name ?? "Tiles") : `Full splashback, ${s.surface?.name ?? k.style.worktop.name}`, code: s.surface?.code, qty: splash.reduce((n, p) => n + p.w * p.h, 0) / 1e6, unit: "m²" });
  }
  const room = kitchenRoom(doc, k);
  if (room && k.units.length) put({ key: "floor", group: "Flooring", name: k.style.floor.name, detail: "The whole room, with no waste added", code: k.style.floor.code, qty: room.area / 1e6, unit: "m²" });

  return [...rows.values()].map((p) => ({ ...p, qty: r2(p.qty) })).sort((a, b) => PART_GROUPS.indexOf(a.group) - PART_GROUPS.indexOf(b.group));
}

// ── Prices ───────────────────────────────────────────────────────────────────

const pence = z.number().int().min(0).max(100_000_000);
/** Key → what it costs the company, before markup and VAT, and the supplier's code for it. */
export const priceBook = z.record(z.string().min(1).max(80), z.object({ pence, code: z.string().trim().max(60).optional() })).refine((b) => Object.keys(b).length <= 1_500, "Too many prices");
export type PriceBook = z.infer<typeof priceBook>;

export const pricingInput = z.object({ prices: priceBook.default({}), markupBps: z.number().int().min(0).max(100_000).default(0) });
export type Pricing = z.infer<typeof pricingInput>;
export const NO_PRICES: Pricing = { prices: {}, markupBps: 0 };

export type PricedPart = Part & { pence: number | null; total: number };
/** Prices set for this kitchen win over the range's. */
export function priceParts(parts: Part[], own: PriceBook, range: PriceBook = {}): PricedPart[] {
  return parts.map((p) => {
    const at = own[p.key] ?? range[p.key];
    return { ...p, code: p.code || at?.code || range[p.key]?.code, pence: at?.pence ?? null, total: at ? Math.round(at.pence * p.qty) : 0 };
  });
}
export const withMarkup = (amount: number, markupBps: number) => Math.round(amount * (1 + markupBps / 10_000));
export function totals(parts: PricedPart[], markupBps: number) {
  const cost = parts.reduce((n, p) => n + p.total, 0);
  return { cost, sell: parts.reduce((n, p) => n + withMarkup(p.total, markupBps), 0), unpriced: parts.filter((p) => p.pence === null).length };
}

// ── Quote lines ──────────────────────────────────────────────────────────────

export type KitchenLine = { name: string; qty: number; unit: string; ratePence: number };
export type KitchenSection = { name: string; lines: KitchenLine[] };
export const QUOTE_DETAIL = { items: "Every item on its own line", groups: "One line for each group", one: "One line for the whole kitchen" } as const;
export type QuoteDetail = keyof typeof QUOTE_DETAIL;

/** `priced` leaves out anything without a price, such as doors that are included with the units. */
export function quoteSections(parts: PricedPart[], detail: QuoteDetail, name: string, priced: boolean): KitchenSection[] {
  const used = priced ? parts.filter((p) => p.pence !== null) : parts;
  if (used.length === 0) return [];
  const sum = (ps: PricedPart[]) => ps.reduce((n, p) => n + p.total, 0);
  if (detail === "one") return [{ name, lines: [{ name: "Kitchen supply", qty: 1, unit: "item", ratePence: sum(used) }] }];
  const groups = PART_GROUPS.map((g) => ({ g, parts: used.filter((p) => p.group === g) })).filter((x) => x.parts.length);
  if (detail === "groups") return [{ name, lines: groups.map(({ g, parts: ps }) => ({ name: g, qty: 1, unit: "item", ratePence: sum(ps) })) }];
  return groups.map(({ g, parts: ps }) => ({ name: `${name}: ${g.toLowerCase()}`.slice(0, 200), lines: ps.slice(0, 100).map((p) => ({ name: [p.name, p.group === "Worktops" || p.group === "Flooring" ? null : p.detail].filter(Boolean).join(", ").slice(0, 300), qty: p.qty, unit: p.unit, ratePence: p.pence ?? 0 })) }));
}

/** Every key a range could hold a price for, to fill in once and use on every kitchen. */
export const standardUnitKeys = () =>
  ["base-door", "base-drawerline", "base-drawers", "base-pan", "base-sink", "base-hob", "base-pullout", "base-bin", "corner-l", "corner-blind", "wall-door", "wall-glass", "corner-wall-l", "tall-larder", "oven-single", "oven-double", "oven-under", "fridge-tall", "dishwasher-built"].flatMap((id) => {
    const t = unitType(id);
    return t.widths.map((w) => ({ key: `unit:${id}:${w}x${t.h}x${t.d}`, type: t.label, name: size(w, t.h, t.d) }));
  });

/** What a unit is called in lists: its name and width. */
export const unitName = (u: Unit) => `${unitType(u.type).label}${u.w >= 100 ? `, ${u.w} mm` : ""}`;
