import { expect, it } from "vitest";
import { emptyPlan, type PlanDoc } from "./plan";
import { countFittings, measureRooms, measuredIn, sectionsFromPlan } from "./quantities";

/** One room, 5 × 3.2 m inside, with 100 mm walls. */
const room: PlanDoc = {
  ...emptyPlan(),
  walls: [[0, 0, 5100, 0], [5100, 0, 5100, 3300], [5100, 3300, 0, 3300], [0, 3300, 0, 0]].map(([ax, ay, bx, by], i) => ({ id: `w${i}`, a: { x: ax, y: ay }, b: { x: bx, y: by }, t: 100, kind: "existing" as const })),
  labels: [{ id: "l", x: 2500, y: 1600, text: "Kitchen" }],
  openings: [{ id: "o", type: "door", wallId: "w0", at: 1000, w: 800, flip: false, swap: false }],
  items: [
    { id: "a", type: "toilet", x: 500, y: 500, w: 400, d: 700, r: 0, flip: false },
    { id: "b", type: "toilet", x: 1500, y: 500, w: 400, d: 700, r: 0, flip: false },
    { id: "c", type: "sofa-3", x: 2500, y: 2500, w: 2000, d: 900, r: 0, flip: false },
    { id: "d", type: "not-a-thing", x: 2500, y: 2500, w: 100, d: 100, r: 0, flip: false },
  ],
};

it("measures each room, with walls at the ceiling height", () => {
  expect(measureRooms(room)).toEqual([{ name: "Kitchen", amounts: { floor: 16, ceiling: 16, around: 16.4, walls: 39.36 } }]);
  expect(measureRooms({ ...room, labels: [] })[0].name).toBe("Room 1");
});

it("makes a section per chosen room, keeping library links and dropping unnamed work", () => {
  const work = [{ measure: "floor" as const, name: " Oak floor ", serviceId: "s1", unit: "sqm" }, { measure: "around" as const, name: "Skirting" }, { measure: "walls" as const, name: " " }];
  expect(sectionsFromPlan(room, { rooms: [0], work, fittings: false })).toEqual([{ name: "Kitchen", lines: [{ name: "Oak floor", qty: 16, unit: "sqm", serviceId: "s1" }, { name: "Skirting", qty: 16.4, unit: "m" }] }]);
  expect(sectionsFromPlan(room, { rooms: [], work, fittings: false })).toEqual([]);
});

it("counts fittings by kind, leaving out furniture and anything unknown", () => {
  expect(countFittings(room).map((l) => [l.qty, l.unit])).toEqual([[1, "each"], [2, "each"]]);
  expect(sectionsFromPlan(room, { rooms: [], work: [], fittings: true })).toHaveLength(1);
});

it("matches services by how they're measured", () => {
  expect(["m²", "m2", "SQM", "sq m"].every((u) => measuredIn("floor", u))).toBe(true);
  expect(measuredIn("around", "lin. m") || measuredIn("around", "m")).toBe(true);
  expect(measuredIn("floor", "m") || measuredIn("walls", "day")).toBe(false);
});
