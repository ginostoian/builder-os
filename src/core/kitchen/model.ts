/**
 * The kitchen inside a floor plan (`plan.kitchen`). It shares the plan's walls, doors and windows, so the room planner
 * and the kitchen planner always agree. Plain JSON. All lengths are whole millimetres, heights are above the floor.
 *
 * Prices are never in here: this document goes to clients.
 */
import { z } from "zod";

export const KITCHEN_LIMITS = { units: 200, coord: 200_000, name: 80 } as const;

const key = z.string().min(1).max(40);
const text = z.string().trim().min(1).max(KITCHEN_LIMITS.name);
const code = z.string().trim().max(60).optional();
const hex = z.string().regex(/^#[0-9a-f]{6}$/i);
const mm = z.number().int().min(0).max(6_000);

const front = z.object({ style: key, finish: key, colour: hex, name: text, /** A photo texture, tinted by `colour`. */ tex: key.optional(), code });
const handle = z.object({ style: key, colour: hex, name: text, code });
const surface = z.object({ name: text, colour: hex, tex: key.optional(), code });
const worktop = surface.extend({ kind: text, /** Thickness. */ t: z.number().int().min(6).max(120) });

const unit = z.object({
  id: key,
  /** Catalogue id. */
  type: key,
  /** The centre of its footprint. Its back faces the top of the page when `r` is 0. */
  x: z.number().int().min(-KITCHEN_LIMITS.coord).max(KITCHEN_LIMITS.coord),
  y: z.number().int().min(-KITCHEN_LIMITS.coord).max(KITCHEN_LIMITS.coord),
  r: z.number().min(0).max(360).default(0),
  w: z.number().int().min(10).max(6_000),
  d: z.number().int().min(10).max(3_000),
  /** Height of the unit itself, without legs or worktop. */
  h: z.number().int().min(10).max(4_000),
  /** Bottom of a wall unit, when it isn't at the kitchen's usual height. */
  z: mm.optional(),
  /** Hinges, or the blind side of a corner unit, on the other side. */
  flip: z.boolean().default(false),
  /** How the front is split into doors and drawers. */
  layout: key.optional(),
  /** What's inside behind the doors. */
  inside: key.optional(),
  shelves: z.number().int().min(0).max(8).optional(),
  glass: z.boolean().optional(),
  /** Sink or hob in the worktop above it. */
  top: key.optional(),
  tap: key.optional(),
  /** Counts as the island: its own colour, and worktop overhanging all round. */
  island: z.boolean().optional(),
  /** Extra worktop past the back, to sit at. */
  bar: z.number().int().min(0).max(900).optional(),
  /** Different from the rest of the kitchen. */
  front: front.optional(),
  handle: handle.optional(),
  note: z.string().trim().max(200).optional(),
});

export const DEFAULT_HEIGHTS = { plinth: 150, wall: 1_400 } as const;
/** Base units are this high, so worktops line up. */
export const BASE_HEIGHT = 720;

export const kitchenDoc = z.object({
  units: z.array(unit).max(KITCHEN_LIMITS.units),
  style: z.object({
    fronts: z.object({ base: front, wall: front.optional(), tall: front.optional(), island: front.optional() }),
    handle,
    worktop,
    islandTop: worktop.optional(),
    splash: z.object({ kind: key, surface: surface.optional() }),
    floor: surface,
    walls: hex,
    carcass: surface,
    /** A plinth in its own colour. Left out, it matches the doors. */
    plinth: hex.optional(),
    /** Lights under the wall units. */
    lights: z.boolean().default(true),
    /** Matching panels where the side of a unit shows. */
    ends: z.boolean().default(true),
  }),
  heights: z.object({ plinth: z.number().int().min(0).max(300).default(DEFAULT_HEIGHTS.plinth), wall: z.number().int().min(900).max(2_400).default(DEFAULT_HEIGHTS.wall) }).default({ ...DEFAULT_HEIGHTS }),
  /** The company's own range it was planned with. */
  rangeId: z.uuid().optional(),
});

export type Kitchen = z.infer<typeof kitchenDoc>;
export type Unit = Kitchen["units"][number];
export type KitchenStyle = Kitchen["style"];
export type Front = z.infer<typeof front>;
export type Handle = z.infer<typeof handle>;
export type Surface = z.infer<typeof surface>;
export type Worktop = z.infer<typeof worktop>;
export { front as frontSchema, handle as handleSchema, surface as surfaceSchema, worktop as worktopSchema };
