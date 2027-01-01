/**
 * What a client sees and can change. The shared copy has no codes, notes or range in it, and a client can only pick
 * from the choices the company put in.
 */
import { z } from "zod";
import type { PlanDoc } from "@/core/floorplan/plan";
import { COLOURS, FLOORS, FRONT_WOODS, HANDLES, TEXTURES, WORKTOPS } from "./finishes";
import { frontSchema, handleSchema, surfaceSchema, worktopSchema, type Front, type Handle, type Kitchen, type KitchenStyle, type Surface, type Worktop } from "./model";
import { priceBook } from "./parts";

const name = z.string().trim().min(1).max(200);

// ── A company's own range ────────────────────────────────────────────────────

/** Its supplier's doors, worktops and handles, and what things cost. Prices use the keys in `parts.ts`. */
export const rangeInput = z.object({
  name,
  supplier: z.string().trim().max(200).default(""),
  finishes: z.object({
    fronts: z.array(frontSchema).max(120).default([]),
    handles: z.array(handleSchema).max(60).default([]),
    worktops: z.array(worktopSchema).max(80).default([]),
    floors: z.array(surfaceSchema).max(60).default([]),
  }),
  prices: priceBook.default({}),
});
export type RangeInput = z.infer<typeof rangeInput>;
export type Finishes = RangeInput["finishes"];
export type KitchenRange = RangeInput & { id: string };

/** What to offer: the range's own finishes, or ours where it has none. Doors keep the style already chosen. */
export function finishesFor(style: KitchenStyle, range?: { finishes: Finishes } | null): Finishes {
  const base = style.fronts.base;
  const own = range?.finishes;
  return {
    fronts: own?.fronts.length
      ? own.fronts
      : [
          ...COLOURS.map((c): Front => ({ style: base.style, finish: base.finish, colour: c.hex, name: c.name })),
          ...FRONT_WOODS.map((t): Front => ({ style: base.style, finish: "satin", colour: "#ffffff", tex: t, name: TEXTURES[t].label })),
        ],
    handles: own?.handles.length ? own.handles : HANDLES.map((h): Handle => ({ style: h.id, colour: style.handle.colour, name: style.handle.name })),
    worktops: own?.worktops.length ? own.worktops : WORKTOPS,
    floors: own?.floors.length ? own.floors : FLOORS,
  };
}

// ── Sharing ──────────────────────────────────────────────────────────────────

export const shareInput = z.object({
  /** What a client may swap. An empty list means that part is fixed. */
  choices: z.object({
    fronts: z.array(frontSchema).max(60).default([]),
    handles: z.array(handleSchema).max(30).default([]),
    worktops: z.array(worktopSchema).max(40).default([]),
    floors: z.array(surfaceSchema).max(30).default([]),
  }),
  showPrice: z.boolean().default(false),
  message: z.string().trim().max(1_000).default(""),
});
export type ShareSettings = z.infer<typeof shareInput>;

const pick = z.number().int().min(0).max(200).optional();
export const PICKS = ["base", "wall", "tall", "island", "handle", "worktop", "islandTop", "floor"] as const;
export type PickId = (typeof PICKS)[number];
/** Positions in the lists of choices, so nothing else can get in. */
export const picksInput = z.object({ base: pick, wall: pick, tall: pick, island: pick, handle: pick, worktop: pick, islandTop: pick, floor: pick });
export type Picks = z.infer<typeof picksInput>;

/** What a client sent back, kept in full so it still makes sense if the choices change. */
export const styleChange = z.object({
  fronts: z.object({ base: frontSchema.optional(), wall: frontSchema.optional(), tall: frontSchema.optional(), island: frontSchema.optional() }).default({}),
  handle: handleSchema.optional(),
  worktop: worktopSchema.optional(),
  islandTop: worktopSchema.optional(),
  floor: surfaceSchema.optional(),
});
export type StyleChange = z.infer<typeof styleChange>;

/** Null if something was picked that isn't on offer. */
export function resolvePicks(choices: ShareSettings["choices"], picks: Picks): StyleChange | null {
  const from = <T>(list: T[], i: number | undefined): T | undefined | null => (i === undefined ? undefined : (list[i] ?? null));
  const fronts = { base: from<Front>(choices.fronts, picks.base), wall: from<Front>(choices.fronts, picks.wall), tall: from<Front>(choices.fronts, picks.tall), island: from<Front>(choices.fronts, picks.island) };
  const rest = { handle: from<Handle>(choices.handles, picks.handle), worktop: from<Worktop>(choices.worktops, picks.worktop), islandTop: from<Worktop>(choices.worktops, picks.islandTop), floor: from<Surface>(choices.floors, picks.floor) };
  if ([...Object.values(fronts), ...Object.values(rest)].includes(null)) return null;
  return styleChange.parse({ fronts, ...rest });
}
export const isEmptyChange = (c: StyleChange) => !Object.values(c.fronts).some(Boolean) && !c.handle && !c.worktop && !c.islandTop && !c.floor;

export function applyStyle(k: Kitchen, c: StyleChange): Kitchen {
  const fronts = { ...k.style.fronts };
  for (const [part, f] of Object.entries(c.fronts)) if (f) fronts[part as keyof typeof fronts] = f;
  return { ...k, style: { ...k.style, fronts, handle: c.handle ?? k.style.handle, worktop: c.worktop ?? k.style.worktop, islandTop: c.islandTop ?? k.style.islandTop, floor: c.floor ?? k.style.floor } };
}

/** "Doors: Navy. Worktop: Oak block." */
export function describeChange(c: StyleChange): [string, string][] {
  const rows: [string, string | undefined][] = [
    ["Doors", c.fronts.base?.name],
    ["Wall unit doors", c.fronts.wall?.name],
    ["Tall unit doors", c.fronts.tall?.name],
    ["Island doors", c.fronts.island?.name],
    ["Handles", c.handle && `${HANDLES.find((h) => h.id === c.handle!.style)?.label ?? "Handle"}, ${c.handle.name}`],
    ["Worktop", c.worktop?.name],
    ["Island worktop", c.islandTop?.name],
    ["Floor", c.floor?.name],
  ];
  return rows.filter((r): r is [string, string] => Boolean(r[1]));
}

/** The plan without anything a client shouldn't see: supplier codes, your notes on units, and which range it is. */
export function clientPlan(doc: PlanDoc): PlanDoc {
  if (!doc.kitchen) return doc;
  const clean = JSON.parse(JSON.stringify(doc.kitchen, (key, value: unknown) => (["code", "note", "rangeId"].includes(key) ? undefined : value))) as Kitchen;
  return { ...doc, kitchen: clean };
}
export const clientChoices = (c: ShareSettings["choices"]) => JSON.parse(JSON.stringify(c, (key, value: unknown) => (key === "code" ? undefined : value))) as ShareSettings["choices"];

/** A name, and a comment or a set of finishes, from someone with the link. */
export const kitchenFeedbackInput = z.object({ name: z.string().trim().min(1).max(200), message: z.string().trim().max(2_000).default(""), picks: picksInput.optional(), website: z.string().max(200).optional(), formToken: z.string().max(300) });
