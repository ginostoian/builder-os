/** Turns a plan's measurements into quote lines: a section per room, a line per piece of work. */
import { catalogueEntry, type CategoryId } from "./catalogue";
import type { PlanDoc } from "./plan";
import { findRooms, type Room } from "./rooms";

/** What can be measured in a room. To add one, add an entry. Amounts are in the unit shown. */
export const MEASURES = {
  floor: { label: "Floor area", unit: "m²", of: (r: Room) => r.area / 1e6 },
  walls: { label: "Wall area", unit: "m²", of: (r: Room, ceiling: number) => (r.perimeter * ceiling) / 1e6 },
  ceiling: { label: "Ceiling area", unit: "m²", of: (r: Room) => r.area / 1e6 },
  around: { label: "Around the walls", unit: "m", of: (r: Room) => r.perimeter / 1e3 },
} as const satisfies Record<string, { label: string; unit: string; of: (r: Room, ceiling: number) => number }>;
export type Measure = keyof typeof MEASURES;
export const MEASURE_IDS = Object.keys(MEASURES) as Measure[];

/** A line to add to each room. With no `serviceId` it goes in unpriced. */
export type PlanWork = { measure: Measure; name: string; unit?: string; serviceId?: string };
export type PlanQuoteLine = { name: string; qty: number; unit: string; serviceId?: string };
export type PlanQuoteSection = { name: string; lines: PlanQuoteLine[] };

const UNITS: Record<string, string> = { "m²": "m²", m2: "m²", sqm: "m²", "sq m": "m²", "square metre": "m²", "square metres": "m²", m: "m", lm: "m", "lin m": "m", "linear m": "m", metre: "m", metres: "m" };
/** Whether a library service is priced in what this measures ("sqm" and "m2" are both m²). */
export const measuredIn = (measure: Measure, unit: string) => UNITS[unit.trim().toLowerCase().replace(/\.$/, "")] === MEASURES[measure].unit;

const round = (n: number) => Math.round(n * 100) / 100;

/** The plan's rooms, each with a name and its measurements. */
export function measureRooms(doc: PlanDoc) {
  return findRooms(doc).map((r, i) => ({
    name: r.label?.text ?? `Room ${i + 1}`,
    amounts: Object.fromEntries(MEASURE_IDS.map((m) => [m, round(MEASURES[m].of(r, doc.settings.ceiling))])) as Record<Measure, number>,
  }));
}
export type MeasuredRoom = ReturnType<typeof measureRooms>[number];

const COUNTED: CategoryId[] = ["doors", "windows", "bathroom", "kitchen"];

/** Doors, windows, bathroom and kitchen items, counted by kind. Furniture isn't part of the job. */
export function countFittings(doc: PlanDoc): PlanQuoteLine[] {
  const count = new Map<string, number>();
  for (const { type } of [...doc.openings, ...doc.items]) count.set(type, (count.get(type) ?? 0) + 1);
  return [...count]
    .flatMap(([type, qty]) => {
      const e = catalogueEntry(type);
      return e && COUNTED.includes(e.category) ? [{ name: e.label, qty, unit: "each", order: COUNTED.indexOf(e.category) }] : [];
    })
    .sort((a, b) => a.order - b.order)
    .map(({ name, qty, unit }) => ({ name, qty, unit }));
}

export function sectionsFromPlan(doc: PlanDoc, choice: { rooms: number[]; work: PlanWork[]; fittings: boolean }): PlanQuoteSection[] {
  const work = choice.work.filter((w) => w.name.trim());
  const sections = measureRooms(doc)
    .filter((_, i) => choice.rooms.includes(i))
    .map((r) => ({
      name: r.name,
      lines: work.map((w) => ({ name: w.name.trim(), qty: r.amounts[w.measure], unit: w.unit ?? MEASURES[w.measure].unit, ...(w.serviceId && { serviceId: w.serviceId }) })).filter((l) => l.qty > 0),
    }));
  if (choice.fittings) sections.push({ name: "Doors, windows and fittings", lines: countFittings(doc) });
  return sections.filter((s) => s.lines.length > 0);
}
