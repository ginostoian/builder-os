/** The saved floor plan. Plain JSON, validated on the way in, so it can be stored, copied and read anywhere. */
import { z } from "zod";
import { kitchenDoc } from "@/core/kitchen/model";

export const PLAN_VERSION = 1;

/** Generous for a large house, small enough to keep the editor quick and the database safe. */
export const PLAN_LIMITS = { walls: 500, openings: 300, items: 600, labels: 200, coord: 200_000, size: 30_000, text: 80 } as const;

export const WALL_KINDS = ["existing", "new", "remove"] as const;
export type WallKind = (typeof WALL_KINDS)[number];
export const WALL_KIND_LABEL: Record<WallKind, string> = { existing: "Existing", new: "New", remove: "To remove" };

const coord = z.number().int().min(-PLAN_LIMITS.coord).max(PLAN_LIMITS.coord);
const size = z.number().int().min(10).max(PLAN_LIMITS.size);
const key = z.string().min(1).max(40);
const point = z.object({ x: coord, y: coord });

const wall = z.object({
  id: key,
  /** The two ends of its centre line. Walls that share a point are joined there. */
  a: point,
  b: point,
  /** Thickness. */
  t: z.number().int().min(20).max(1_000),
  kind: z.enum(WALL_KINDS).default("existing"),
});
/** A door or window. It belongs to a wall, so it moves with it. */
const opening = z.object({
  id: key,
  /** Catalogue id. */
  type: key,
  wallId: key,
  /** Its centre, measured along the wall from end `a`. */
  at: z.number().int().min(0).max(PLAN_LIMITS.coord * 3),
  w: size,
  /** Hinges on the other side. */
  flip: z.boolean().default(false),
  /** Opens the other way. */
  swap: z.boolean().default(false),
  /** Height from the floor to the bottom of a window, and its own height. Left out: the usual sizes. */
  sill: z.number().int().min(0).max(4_000).optional(),
  h: z.number().int().min(100).max(6_000).optional(),
});
const item = z.object({ id: key, type: key, x: coord, y: coord, w: size, d: size, r: z.number().min(0).max(360).default(0), flip: z.boolean().default(false) });
/** Text on the plan. Inside a room, it's the room's name. */
const label = z.object({ id: key, x: coord, y: coord, text: z.string().trim().min(1).max(PLAN_LIMITS.text) });

export const planDoc = z.object({
  v: z.literal(PLAN_VERSION),
  walls: z.array(wall).max(PLAN_LIMITS.walls),
  openings: z.array(opening).max(PLAN_LIMITS.openings),
  items: z.array(item).max(PLAN_LIMITS.items),
  labels: z.array(label).max(PLAN_LIMITS.labels),
  /** The fitted kitchen, if it has one (src/core/kitchen). */
  kitchen: kitchenDoc.optional(),
  settings: z.object({ ceiling: z.number().int().min(1_000).max(10_000).default(2_400) }).default({ ceiling: 2_400 }),
});

export type PlanDoc = z.infer<typeof planDoc>;
export type Wall = PlanDoc["walls"][number];
export type Opening = PlanDoc["openings"][number];
export type Item = PlanDoc["items"][number];
export type Label = PlanDoc["labels"][number];

export const emptyPlan = (): PlanDoc => ({ v: PLAN_VERSION, walls: [], openings: [], items: [], labels: [], settings: { ceiling: 2_400 } });

/**
 * Read a stored plan. When the format changes, convert the old version here, one step at a time
 * (`if (raw.v === 1) raw = toV2(raw)`), so every saved plan still opens.
 */
export function migratePlan(raw: unknown): PlanDoc {
  return planDoc.parse(raw);
}

export const isEmptyPlan = (doc: PlanDoc) => doc.walls.length + doc.items.length + doc.labels.length + (doc.kitchen?.units.length ?? 0) === 0;

export const newKey = () => crypto.randomUUID().slice(0, 12);

// ── What the server accepts ──────────────────────────────────────────────────

const optionalId = z.union([z.uuid(), z.literal("").transform(() => null), z.null()]).default(null);
const planName = z.string().trim().min(1, "Give the plan a name").max(200);

export const planDetailsInput = z.object({ name: planName, projectId: optionalId, clientId: optionalId });
export const planCreateInput = planDetailsInput.extend({
  /** `blank`, `starter:{id}` for a ready-made one, or `plan:{uuid}` to copy one of the company's. */
  from: z.string().regex(/^(blank|starter:[a-z0-9-]{1,40}|plan:[0-9a-f-]{36})$/),
});
export const planSaveInput = z.object({ planId: z.uuid(), revision: z.number().int().min(1), doc: planDoc });
export type PlanDetails = z.infer<typeof planDetailsInput>;
