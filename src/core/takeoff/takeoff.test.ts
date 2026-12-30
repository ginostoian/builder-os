import { describe, expect, it } from "vitest";
import { parseCsv } from "@/core/csv";
import { emptyTakeoff, newItem, takeoffDoc, workLine, type Item, type Sheet, type TakeoffDoc } from "./doc";
import { asRatio, checkScale, crosses, holeFits, lineQty, measureForUnit, measureItem, round2, scaleFromLength, scaleFromRatio, slope } from "./measure";
import { quoteSections, takeoffCsv } from "./quote";
import { SAME, alignPoints, applyT, confirmShapes, inverseT, realign, replacePage, thenT } from "./revise";
import { STARTER_SETS } from "./sets";

const FILE = "11111111-1111-4111-8111-111111111111";
const FILE2 = "22222222-2222-4222-8222-222222222222";
const SERVICE = "33333333-3333-4333-8333-333333333333";
/** An A1 sheet at 1:50. `at` turns real metres into page points, so every answer is known. */
const sheet = (more: Partial<Sheet> = {}): Sheet => ({
  id: "s",
  name: "Ground floor",
  fileId: FILE,
  page: 1,
  w: 2384,
  h: 1684,
  scale: scaleFromRatio(50),
  check: null,
  prev: null,
  ...more,
});
const at = (x: number, y: number) => ({ x: (x * 1000) / ((25.4 / 72) * 50), y: (y * 1000) / ((25.4 / 72) * 50) });
const rect = (x: number, y: number, w: number, h: number) => [at(x, y), at(x + w, y), at(x + w, y + h), at(x, y + h)];
const shape = (points: { x: number; y: number }[], more: Partial<Item["shapes"][number]> = {}) => ({
  id: Math.random().toString(36).slice(2),
  sheetId: "s",
  points,
  holes: [],
  closed: false,
  check: false,
  ...more,
});
const doc = (...items: Item[]): TakeoffDoc => ({ ...emptyTakeoff(), sheets: [sheet()], items });
const values = (it: Item) => measureItem(doc(it), it).values;
const line = (more: object) => workLine.parse({ id: "l", name: "Work", unit: "m²", measure: "area", ...more });

describe("scale", () => {
  it("reads 1:50 the way a scale rule does", () => {
    // 20 mm on paper is 1 m at 1:50.
    expect((20 / (25.4 / 72)) * scaleFromRatio(50).mm).toBeCloseTo(1000, 9);
  });
  it("works the scale out from a known length, at any angle", () => {
    const s = scaleFromLength(at(1, 1), at(4, 5), 5_000);
    expect(asRatio(s.mm)).toBeCloseTo(50, 9);
  });
  it("catches a second measurement that doesn't agree", () => {
    expect(checkScale({ stated: 4_000, measured: 4_020 }).ok).toBe(true);
    // An A1 drawing saved at A3 is out by half.
    expect(checkScale({ stated: 4_000, measured: 2_000 })).toEqual({ off: -0.5, ok: false });
  });
});

describe("measuring", () => {
  it("measures a rear extension's floor with a rooflight cut out", () => {
    // L-shaped: 6 × 4 with a 2 × 1.5 corner missing = 21 m². Minus a 1.2 × 1 rooflight.
    const l = [at(0, 0), at(6, 0), at(6, 4), at(2, 4), at(2, 2.5), at(0, 2.5)];
    const v = values(newItem("area", "Floor", 0, { shapes: [shape(l, { holes: [rect(3, 1, 1.2, 1)] })], depth: 150 }));
    expect(v.area).toBeCloseTo(21 - 1.2, 9);
    expect(v.perimeter).toBeCloseTo(20, 9);
    expect(v.volume).toBeCloseTo(19.8 * 0.15, 9);
  });
  it("gives the same area whichever way round it's traced", () => {
    const r = rect(1, 1, 3, 2);
    expect(values(newItem("area", "A", 0, { shapes: [shape(r)] })).area).toBeCloseTo(6, 9);
    expect(values(newItem("area", "A", 0, { shapes: [shape([...r].reverse())] })).area).toBeCloseTo(6, 9);
  });
  it("turns a loft roof's plan area into its real sloping area", () => {
    const v = values(newItem("area", "Roof", 0, { pitch: 40, shapes: [shape(rect(0, 0, 8, 3.5))] }));
    expect(v.flat).toBeCloseTo(28, 9);
    expect(v.area).toBeCloseTo(28 / Math.cos((40 * Math.PI) / 180), 9);
    expect(slope(60)).toBeCloseTo(2, 9);
  });
  it("takes doors and windows off walls, on both sides, and doors off the skirting", () => {
    const wall = newItem("wall", "Walls", 0, {
      height: 2_400,
      sides: 2,
      shapes: [shape([at(0, 0), at(5, 0), at(5, 3)])],
      openings: [
        { id: "d", name: "Door", w: 838, h: 1_981, n: 1, floor: true },
        { id: "w", name: "Window", w: 1_200, h: 1_050, n: 2, floor: false },
      ],
    });
    const v = values(wall);
    const holes = 0.838 * 1.981 + 1.2 * 1.05 * 2;
    expect(v.length).toBeCloseTo(8, 9);
    expect(v.gross).toBeCloseTo(8 * 2.4 * 2, 9);
    expect(v.side).toBeCloseTo(8 * 2.4 - holes, 9);
    expect(v.face).toBeCloseTo((8 * 2.4 - holes) * 2, 9);
    expect(v.base).toBeCloseTo((8 - 0.838) * 2, 9);
  });
  it("goes all the way round a closed wall, and repeats for identical floors", () => {
    const v = values(newItem("wall", "Room", 0, { height: 2_000, times: 3, shapes: [shape(rect(0, 0, 4, 3), { closed: true })] }));
    expect(v.length).toBeCloseTo(42, 9);
    expect(v.face).toBeCloseTo(84, 9);
  });
  it("works out a trench", () => {
    const v = values(newItem("line", "Footing", 0, { width: 600, depth: 1_000, shapes: [shape([at(0, 4), at(0, 0), at(6, 0), at(6, 4)])] }));
    expect(v.length).toBeCloseTo(14, 9);
    expect(v.volume).toBeCloseTo(8.4, 9);
    expect(v.strip).toBeCloseTo(8.4, 9);
  });
  it("counts without a scale, but never guesses a length without one", () => {
    const d = { ...doc(), sheets: [sheet({ scale: null })] };
    const doors = newItem("count", "Doors", 0, { shapes: [shape([at(1, 1), at(2, 2), at(3, 3)])] });
    const floor = newItem("area", "Floor", 0, { shapes: [shape(rect(0, 0, 2, 2))] });
    expect(measureItem(d, doors).values.count).toBe(3);
    expect(measureItem(d, floor)).toMatchObject({ unscaled: 1, values: { area: 0 } });
  });
  it("never goes below nothing when the openings are bigger than the wall", () => {
    const v = values(newItem("wall", "W", 0, { shapes: [shape([at(0, 0), at(0.5, 0)])], openings: [{ id: "o", name: "Bifold", w: 4_000, h: 2_100, n: 1, floor: true }] }));
    expect([v.side, v.face, v.base]).toEqual([0, 0, 0]);
  });
  it("adds shapes from drawings at different scales", () => {
    const it2 = newItem("area", "Floors", 0, { shapes: [shape(rect(0, 0, 2, 2)), shape(rect(0, 0, 2, 2), { sheetId: "t" })] });
    const d = { ...doc(it2), sheets: [sheet(), sheet({ id: "t", scale: scaleFromRatio(100) })] };
    expect(measureItem(d, it2).values.area).toBeCloseTo(4 + 16, 9);
  });
  it("spots an outline that crosses itself, and a cut-out that doesn't fit", () => {
    const r = rect(0, 0, 4, 4);
    expect(crosses(r)).toBe(false);
    expect(crosses([r[0], r[2], r[1], r[3]])).toBe(true);
    expect(holeFits(r, [], rect(1, 1, 1, 1))).toBe(true);
    expect(holeFits(r, [], rect(0, 0, 1, 1))).toBe(true);
    expect(holeFits(r, [], rect(3, 3, 2, 2))).toBe(false);
    expect(holeFits(r, [rect(1, 1, 1, 1)], rect(1.5, 1.5, 1, 1))).toBe(false);
  });
});

describe("work", () => {
  it("adds waste, and buys whole sheets", () => {
    const v = { area: 23.04 };
    expect(lineQty(line({ waste: 10 }), v)).toBe(25.34);
    // 23.04 ÷ 2.88 is exactly 8 sheets: not 9.
    expect(lineQty(line({ per: 1, every: 2.88, roundUp: true }), v)).toBe(8);
    expect(lineQty(line({ per: 1, every: 2.88, roundUp: true, waste: 10 }), v)).toBe(9);
  });
  it("rounds halves the way people do", () => expect([round2(1.005), round2(2.675), round2(0.1 + 0.2)]).toEqual([1.01, 2.68, 0.3]));
  it("matches a library unit to the measurement it needs", () => {
    expect(measureForUnit("wall", "m2")).toBe("face");
    expect(measureForUnit("wall", "lin. m")).toBe("length");
    expect(measureForUnit("line", "m³")).toBe("volume");
    expect(measureForUnit("area", "each")).toBe("count");
    expect(measureForUnit("area", "day")).toBe("area");
  });
  it("has ready-made sets that only use measurements their kind has", () => {
    for (const s of STARTER_SETS) {
      const v = values(newItem(s.kind, s.name, 0, { width: 100, depth: 100, shapes: [shape(rect(0, 0, 2, 2))] }));
      for (const l of s.lines) expect(v[l.measure], `${s.name}: ${l.name}`).toBeGreaterThan(0);
    }
  });
});

describe("onto a quote", () => {
  const floor = (name: string, section: string) =>
    newItem("area", name, 0, { section, shapes: [shape(rect(0, 0, 4, 3))], lines: [line({ name: "Skim", serviceId: SERVICE }), line({ id: "m", name: "Oak floor", waste: 10 })] });
  it("prices one shape several ways, and adds the same work together", () => {
    const [kitchen, other] = quoteSections(
      doc(floor("Kitchen", "Ground floor"), floor("Hall", "Ground floor"), newItem("area", "Loft", 0, { shapes: [shape(rect(0, 0, 2, 2))] }), newItem("area", "Nothing yet", 0)),
    );
    expect(kitchen.name).toBe("Ground floor");
    expect(kitchen.lines.map((l) => [l.name, l.qty, l.serviceId])).toEqual([
      ["Skim", 24, SERVICE],
      ["Oak floor", 26.4, undefined],
    ]);
    expect(other).toMatchObject({ name: "Measured work", lines: [{ name: "Loft", qty: 4, unit: "m²" }] });
  });
  it("writes a spreadsheet that reads back, and can't run a formula", () => {
    const csv = takeoffCsv(doc(floor('=HYPERLINK("x")', "A, B")));
    const r = parseCsv(csv);
    expect(r.ok && r.rows[1].slice(0, 5)).toEqual(["A, B", `'=HYPERLINK("x")`, "Skim", "12", "m²"]);
    expect(csv.startsWith("\uFEFF")).toBe(true);
  });
});

describe("revised drawings", () => {
  const floor = newItem("area", "Floor", 0, { shapes: [shape(rect(1, 1, 5, 4))] });
  const area = (d: TakeoffDoc) => measureItem(d, d.items[0]).values.area;
  it("carries measurements over to the same size of page, marked to check", () => {
    const d = replacePage(doc(floor), "s", { fileId: FILE2, page: 2, w: 2384, h: 1684 });
    expect(d.sheets[0]).toMatchObject({ fileId: FILE2, page: 2, check: null, prev: { fileId: FILE, page: 1, t: SAME } });
    expect(d.items[0]).toMatchObject({ was: 20, shapes: [{ check: true }] });
    expect(area(d)).toBeCloseTo(20, 3);
  });
  it("keeps the real size when the new page is a different size", () => {
    const d = replacePage(doc(floor), "s", { fileId: FILE2, page: 1, w: 1192, h: 842 });
    expect(area(d)).toBeCloseTo(20, 2);
    expect(asRatio(d.sheets[0].scale!.mm)).toBeCloseTo(100, 6);
  });
  it("lines up a drawing that moved, turned and shrank", () => {
    const real = { a: 0.4, b: 0.3, x: 90, y: -20 };
    const t = alignPoints([at(1, 1), at(6, 5)], [applyT(real, at(1, 1)), applyT(real, at(6, 5))])!;
    for (const k of ["a", "b", "x", "y"] as const) expect(t[k]).toBeCloseTo(real[k], 6);
    const d = realign(replacePage(doc(floor), "s", { fileId: FILE2, page: 1, w: 2384, h: 1684 }), "s", t);
    const want = applyT(real, floor.shapes[0].points[2]);
    expect(d.items[0].shapes[0].points[2].x).toBeCloseTo(want.x, 1);
    expect(d.items[0].shapes[0].points[2].y).toBeCloseTo(want.y, 1);
    expect(area(d)).toBeCloseTo(20, 1);
    expect(alignPoints([at(1, 1), at(1, 1)], [at(1, 1), at(2, 2)])).toBeNull();
  });
  it("leaves confirmed shapes where they are", () => {
    const d = confirmShapes(replacePage(doc(floor), "s", { fileId: FILE2, page: 1, w: 2384, h: 1684 }), () => true);
    expect(d.items[0].shapes[0].check).toBe(false);
    expect(realign(d, "s", { a: 1, b: 0, x: 50, y: 0 }).items[0].shapes[0].points).toEqual(d.items[0].shapes[0].points);
  });
  it("undoes and joins alignments", () => {
    const [t, u] = [
      { a: 0.8, b: 0.6, x: 5, y: 7 },
      { a: 2, b: -1, x: 3, y: 1 },
    ];
    const p = { x: 12, y: -4 };
    const back = applyT(inverseT(t), applyT(t, p));
    expect([back.x, back.y]).toEqual([expect.closeTo(p.x, 9), expect.closeTo(p.y, 9)]);
    const [one, two] = [applyT(thenT(t, u), p), applyT(u, applyT(t, p))];
    expect([one.x, one.y]).toEqual([expect.closeTo(two.x, 9), expect.closeTo(two.y, 9)]);
  });
});

it("refuses a takeoff with impossible values", () => {
  expect(takeoffDoc.safeParse(doc(newItem("area", "A", 0))).success).toBe(true);
  expect(takeoffDoc.safeParse({ ...doc(), sheets: [{ ...sheet(), scale: { mm: 0, how: "measured", ratio: null } }] }).success).toBe(false);
  expect(takeoffDoc.safeParse(doc(newItem("area", "A", 0, {}), { ...newItem("line", "B", 0), pitch: 89 })).success).toBe(false);
});
