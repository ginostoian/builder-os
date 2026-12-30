/**
 * Ready-made sets of work to start from. No prices: people link each line to their own service library. Waste
 * is a usual starting point, there to be changed.
 */
import { newKey, workLine, type Item, type Kind, type Measure, type WorkLine } from "./doc";

export type WorkSet = { id: string; name: string; kind: Kind; lines: WorkLine[] };
type Row = [name: string, unit: string, measure: Measure, waste?: number, more?: Partial<WorkLine>];
const set = (id: string, name: string, kind: Kind, rows: Row[]): WorkSet => ({
  id,
  name,
  kind,
  lines: rows.map(([n, unit, measure, waste = 0, more = {}], i) => workLine.parse({ id: `${id}-${i}`, name: n, unit, measure, waste, ...more })),
});

export const STARTER_SETS: WorkSet[] = [
  set("wall-finish", "Board, skim and paint walls", "wall", [
    ["Plasterboard walls", "m²", "face", 10],
    ["Skim walls", "m²", "face"],
    ["Paint walls", "m²", "face"],
    ["Skirting", "m", "base", 10],
  ]),
  set("stud-wall", "New stud wall", "wall", [
    ["Build stud wall", "m²", "side"],
    ["Insulate between studs", "m²", "side", 5],
    ["Plasterboard, both sides", "m²", "face", 10],
    ["Skim, both sides", "m²", "face"],
  ]),
  set("cavity-wall", "Brick and block cavity wall", "wall", [
    ["Facing brickwork", "m²", "side", 5],
    ["Cavity insulation", "m²", "side", 5],
    ["Blockwork inner leaf", "m²", "side", 5],
    ["Wall ties", "each", "side", 0, { per: 2.5, every: 1, roundUp: true }],
  ]),
  set("wall-tiles", "Wall tiling", "wall", [
    ["Wall tiles", "m²", "face", 10],
    ["Fix and grout wall tiles", "m²", "face"],
  ]),
  set("floor", "Floor covering", "area", [
    ["Underlay", "m²", "area", 5],
    ["Flooring", "m²", "area", 10],
    ["Lay flooring", "m²", "area"],
  ]),
  set("ceiling", "Board, skim and paint ceiling", "area", [
    ["Plasterboard ceiling", "m²", "area", 10],
    ["Skim ceiling", "m²", "area"],
    ["Paint ceiling", "m²", "area"],
  ]),
  set("slab", "Concrete floor slab", "area", [
    ["Damp proof membrane", "m²", "area", 15],
    ["Floor insulation", "m²", "area", 5],
    ["Steel mesh", "m²", "area", 15],
    ["Concrete", "m³", "volume", 5],
  ]),
  set("pitched-roof", "Tiled pitched roof", "area", [
    ["Roofing membrane", "m²", "area", 15],
    ["Battens and roof tiles", "m²", "area", 10],
    ["Insulation between rafters", "m²", "area", 5],
  ]),
  set("flat-roof", "Flat roof", "area", [
    ["Roof deck boards", "m²", "area", 10],
    ["Roof insulation", "m²", "area", 5],
    ["Flat roof covering", "m²", "area", 10],
  ]),
  set("trench", "Trench-fill foundation", "line", [
    ["Dig trench and take soil away", "m³", "volume"],
    ["Concrete to trench", "m³", "volume", 5],
  ]),
  set("gutter", "Fascia, soffit and gutter", "line", [
    ["Fascia and soffit", "m", "length", 10],
    ["Guttering", "m", "length", 5],
  ]),
  set("doors", "Internal doors", "count", [
    ["Internal door and lining", "each", "count"],
    ["Hang door", "each", "count"],
    ["Door handles and hinges", "each", "count"],
  ]),
];

/** A set's lines as new ones for an item. */
export const freshLines = (lines: WorkLine[]): WorkLine[] => lines.map((l) => ({ ...l, id: newKey() }));
/** Stud walls are boarded on both faces. */
export const setChanges = (s: Pick<WorkSet, "id">): Partial<Item> => (s.id === "stud-wall" ? { sides: 2 } : s.id === "slab" ? { depth: 100 } : s.id === "trench" ? { width: 600, depth: 1_000 } : {});
