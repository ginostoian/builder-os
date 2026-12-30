/**
 * A saved takeoff: drawings (sheets), and what's been measured on them. Plain JSON, validated on the way in.
 *
 * A sheet is one page of an uploaded file. Points on it are in the page's own units (1/72 inch for a PDF,
 * pixels for a picture), from the top left, so nothing moves when the scale is corrected.
 *
 * An item is something being measured ("Kitchen walls"): its shapes can be on any sheet, and its lines are the
 * work priced from them ("Plasterboard", "Skim", "Paint"), each with its own quantity and waste.
 */
import { z } from "zod";
import { TEXT } from "@/core/limits";

export const TAKEOFF_VERSION = 1;
export const TAKEOFF_LIMITS = { sheets: 40, items: 300, shapes: 500, points: 400, holes: 40, openings: 40, lines: 30, coord: 100_000, chars: 2_000_000 } as const;
/** Largest drawing, sent in parts (Vercel caps one request at 4.5 MB). */
export const MAX_DRAWING_BYTES = 60_000_000;
export const DRAWING_PART_BYTES = 3_500_000;
export const MAX_DRAWINGS = 60;

export const KINDS = ["area", "wall", "line", "count"] as const;
export type Kind = (typeof KINDS)[number];
export const KIND_LABEL: Record<Kind, string> = { area: "Area", wall: "Walls", line: "Length", count: "Count" };
export const KIND_HINT: Record<Kind, string> = {
  area: "Floors, ceilings, roofs and slabs",
  wall: "Traced along the wall, times its height",
  line: "Gutters, foundations, pipes and trims",
  count: "Doors, windows, sockets and lights",
};

/** What a line of work can be priced from. */
export const MEASURES = ["area", "flat", "perimeter", "volume", "face", "side", "gross", "length", "base", "strip", "count"] as const;
export type Measure = (typeof MEASURES)[number];

const coord = z.number().min(-TAKEOFF_LIMITS.coord).max(TAKEOFF_LIMITS.coord);
const point = z.object({ x: coord, y: coord });
const key = z.string().min(1).max(40);
const mm = z.number().int().min(0).max(100_000);
const label = (max: number) => z.string().trim().max(max);

/** Moves, turns and resizes: x' = a·x − b·y + x0, y' = b·x + a·y + y0. */
const similarity = z.object({ a: z.number().finite(), b: z.number().finite(), x: z.number().finite(), y: z.number().finite() });
export type Similarity = z.infer<typeof similarity>;

const page = { fileId: z.uuid(), page: z.number().int().min(1).max(2_000), w: z.number().positive().max(TAKEOFF_LIMITS.coord), h: z.number().positive().max(TAKEOFF_LIMITS.coord) };
const sheet = z.object({
  id: key,
  name: label(TEXT.name).min(1),
  ...page,
  /** Real millimetres for each unit of the page. */
  scale: z
    .object({ mm: z.number().positive().max(1_000_000), how: z.enum(["measured", "ratio", "carried"]), ratio: z.number().positive().max(100_000).nullable().default(null) })
    .nullable()
    .default(null),
  /** A second known measurement, to catch a wrong scale: what the drawing says, and what we measured. */
  check: z.object({ stated: z.number().positive(), measured: z.number().positive() }).nullable().default(null),
  /** The drawing this one replaced, and how it lines up with this one. */
  prev: z
    .object({ ...page, name: label(TEXT.name), t: similarity })
    .nullable()
    .default(null),
});

const shape = z.object({
  id: key,
  sheetId: key,
  points: z.array(point).min(1).max(TAKEOFF_LIMITS.points),
  /** Areas: parts taken out, such as a stairwell. */
  holes: z.array(z.array(point).min(3).max(TAKEOFF_LIMITS.points)).max(TAKEOFF_LIMITS.holes).default([]),
  /** Walls and lengths: the last point joins back to the first. */
  closed: z.boolean().default(false),
  /** Carried over from a replaced drawing, and not looked at yet. */
  check: z.boolean().default(false),
});

/** A door or window in the walls. `floor`: reaches the floor, so no skirting there. */
const opening = z.object({ id: key, name: label(80), w: mm, h: mm, n: z.number().int().min(1).max(999), floor: z.boolean().default(false) });

export const workLine = z.object({
  id: key,
  name: label(TEXT.line).min(1),
  unit: label(TEXT.short).min(1),
  measure: z.enum(MEASURES),
  /** So many of the unit, for every so much of the measurement: 1 sheet for every 2.88 m². */
  per: z.number().positive().max(100_000).default(1),
  every: z.number().positive().max(100_000).default(1),
  waste: z.number().min(0).max(100).default(0),
  roundUp: z.boolean().default(false),
  serviceId: z.uuid().nullable().default(null),
});
export type WorkLine = z.infer<typeof workLine>;

const item = z.object({
  id: key,
  name: label(TEXT.name).min(1),
  /** The quote section it goes in. */
  section: label(TEXT.name).default(""),
  kind: z.enum(KINDS),
  colour: z.number().int().min(0).max(7),
  /** Walls. */
  height: mm.default(2_400),
  sides: z.union([z.literal(1), z.literal(2)]).default(1),
  /** Areas and lengths: the slope, in degrees. */
  pitch: z.number().min(0).max(80).default(0),
  /** Areas (slabs) and lengths (trenches): for volumes. */
  depth: mm.default(0),
  width: mm.default(0),
  /** The same thing this many times, such as identical floors. */
  times: z.number().int().min(1).max(999).default(1),
  openings: z.array(opening).max(TAKEOFF_LIMITS.openings).default([]),
  shapes: z.array(shape).max(TAKEOFF_LIMITS.shapes).default([]),
  lines: z.array(workLine).max(TAKEOFF_LIMITS.lines).default([]),
  /** Its main measurement before the drawing was replaced. */
  was: z.number().nullable().default(null),
  hidden: z.boolean().default(false),
});

export const takeoffDoc = z.object({
  v: z.literal(TAKEOFF_VERSION),
  sheets: z.array(sheet).max(TAKEOFF_LIMITS.sheets),
  items: z.array(item).max(TAKEOFF_LIMITS.items),
});
export type TakeoffDoc = z.infer<typeof takeoffDoc>;
export type Sheet = TakeoffDoc["sheets"][number];
export type Item = TakeoffDoc["items"][number];
export type Shape = Item["shapes"][number];
export type Opening = Item["openings"][number];

export const emptyTakeoff = (): TakeoffDoc => ({ v: TAKEOFF_VERSION, sheets: [], items: [] });
/** Read a stored takeoff. If the format changes, convert older ones here so they still open. */
export const migrateTakeoff = (raw: unknown): TakeoffDoc => takeoffDoc.parse(raw);

export const newKey = () => crypto.randomUUID().slice(0, 12);
export const newItem = (kind: Kind, name: string, colour: number, change: Partial<Item> = {}): Item => item.parse({ id: newKey(), kind, name, colour: colour % 8, ...change });

// ── What the server accepts ──────────────────────────────────────────────────

const optionalId = z.union([z.uuid(), z.literal("").transform(() => null), z.null()]).default(null);
export const takeoffDetailsInput = z.object({ name: z.string().trim().min(1, "Give the takeoff a name").max(TEXT.name), projectId: optionalId, clientId: optionalId });
export type TakeoffDetails = z.infer<typeof takeoffDetailsInput>;
export const takeoffSaveInput = z.object({ takeoffId: z.uuid(), revision: z.number().int().min(1), doc: takeoffDoc });
export const drawingStartInput = z.object({ takeoffId: z.uuid(), name: z.string().trim().min(1).max(TEXT.name), bytes: z.number().int().min(1).max(MAX_DRAWING_BYTES) });
export const workSetInput = z.object({ name: z.string().trim().min(1).max(TEXT.name), kind: z.enum(KINDS), lines: z.array(workLine).min(1).max(TAKEOFF_LIMITS.lines) });
export type WorkSetInput = z.infer<typeof workSetInput>;
