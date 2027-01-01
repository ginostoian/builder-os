import { describe, expect, it } from "vitest";
import { addRoom, placeOpening } from "@/core/floorplan/edit";
import { emptyPlan, type PlanDoc } from "@/core/floorplan/plan";
import { checkKitchen } from "./checks";
import { fixesFor, tooNarrow, widestSpace } from "./fixes";
import { autoKitchen, KITCHEN_LAYOUTS } from "./layouts";
import type { Kitchen, Unit } from "./model";
import { emptyKitchen, newUnit, placeUnit, withUnits } from "./place";
import { edgesOf } from "./space";

/** A room measured inside: its top left corner is 0,0. */
const room = (w: number, h: number): PlanDoc => addRoom(emptyPlan(), { x: -50, y: -50 }, { x: w + 50, y: h + 50 }, 100);
const withOpening = (doc: PlanDoc, type: string, x: number, y: number, change = {}): PlanDoc => ({ ...doc, openings: [...doc.openings, { ...placeOpening(doc, type, { x, y }, 300)!, ...change }] });
const k0 = emptyKitchen();
/** Exactly here, whether or not it fits. */
const at = (type: string, x: number, y: number, change: Partial<Unit> = {}): Unit => ({ ...newUnit(k0, type), x, y, ...change });
const kit = (...us: Unit[]) => withUnits(k0, us);
const kinds = (doc: PlanDoc, k: Kitchen) => checkKitchen(doc, k).filter((c) => c.serious).map((c) => c.id.split(":")[0]);
const one = (doc: PlanDoc, k: Kitchen, kind: string) => checkKitchen(doc, k).find((c) => c.id.startsWith(`${kind}:`))!;

describe("units that don't fit", () => {
  const doc = room(4000, 3000);
  // 590 mm between two units: the first ends at 600 and the second starts at 1190.
  const gap = kit(at("base-door", 300, 290), at("base-drawers", 1490, 290));
  it("says how wide the space is when a 600 goes in a 590 gap", () => {
    const k = withUnits(gap, [...gap.units, at("base-sink", 895, 290)]);
    const c = one(doc, k, "clash");
    expect(c.serious).toBe(true);
    expect(c.text).toContain("The space there is 590 mm wide and the sink unit is 600 mm.");
  });
  it("offers the biggest size that fits, with a filler, and that clears it", () => {
    const k = withUnits(gap, [...gap.units, at("base-door", 895, 290)]);
    const fix = fixesFor(doc, k, one(doc, k, "clash"))[0];
    expect(fix.label).toBe("Use a 500 mm one and a 90 mm filler");
    expect(kinds(doc, fix.kitchen)).toEqual([]);
    expect(fix.kitchen.units.find((u) => u.type === "filler")).toMatchObject({ w: 90, h: 720 });
  });
  it("never shrinks a unit below what's in its worktop", () => {
    const k = withUnits(gap, [...gap.units, at("base-hob", 895, 290)]);
    for (const f of fixesFor(doc, k, one(doc, k, "clash"))) expect(f.label).toMatch(/^Move/);
  });
  it("catches 3 mm, and lets 2 mm of rounding go", () => {
    expect(kinds(doc, kit(at("base-door", 300, 290), at("base-door", 897, 290)))).toEqual(["clash"]);
    expect(kinds(doc, kit(at("base-door", 300, 290), at("base-door", 898, 290)))).toEqual([]);
    expect(kinds(doc, kit(at("base-door", 297, 290)))).toEqual(["wall"]);
    expect(kinds(doc, kit(at("base-door", 300, 285)))).toEqual(["wall"]);
  });
  it("knows when it's dropped on a space that's too narrow", () => {
    const edges = edgesOf(doc);
    const u = newUnit(gap, "base-door");
    expect(tooNarrow(doc, gap, u, { x: 900, y: 300 }, edges)?.space).toBe(590);
    expect(tooNarrow(doc, gap, { ...u, w: 500 }, { x: 900, y: 300 }, edges)).toBeNull();
    expect(placeUnit(doc, gap, u, { x: 900, y: 300 }, edges).x).not.toBe(900);
  });
  it("finds the widest space left", () => {
    expect(widestSpace(room(4000, 500), k0, newUnit(k0, "base-door"), edgesOf(room(4000, 500)))).toBe(4000);
  });
  it("flags sizes that aren't sold, and more firmly for appliances", () => {
    expect(one(doc, kit(at("base-door", 295, 290, { w: 590 })), "size").serious).toBe(false);
    expect(one(doc, kit(at("dishwasher-built", 295, 290, { w: 590 })), "size")).toMatchObject({ serious: true, text: expect.stringContaining("450 or 600 mm") });
  });
  it("spots a thin gap and fills it", () => {
    const k = kit(at("base-door", 300, 290), at("base-door", 980, 290));
    const c = one(doc, k, "gap");
    expect(c.text).toContain("is 80 mm");
    const [fix] = fixesFor(doc, k, c);
    expect(fix.label).toBe("Add an 80 mm filler");
    expect(checkKitchen(doc, fix.kitchen).filter((x) => x.id.startsWith("gap:"))).toEqual([]);
  });
  it("warns when a wall is filled with nothing to spare", () => {
    const d = room(1800, 3000);
    const full = kit(...[300, 900, 1500].map((x) => at("base-door", x, 290)));
    expect(one(d, full, "full").serious).toBe(false);
  });
});

describe("walls, doors and furniture", () => {
  const doc = room(4000, 3000);
  it("sees a freestanding unit poking through any wall", () => {
    expect(kinds(doc, kit(at("base-pan", 2000, 2800, { island: true })))).toContain("wall");
    expect(kinds(doc, kit(at("base-pan", 2000, 1500, { island: true })))).toEqual([]);
  });
  it("wants wall units on a wall", () => {
    expect(kinds(doc, kit(at("wall-door", 2000, 1500)))).toEqual(["float"]);
    expect(kinds(doc, kit(at("hood-island", 2000, 1500)))).toEqual([]);
  });
  it("sees a door that would hit a unit, whichever way it's hung", () => {
    // The door's in the top wall. It opens into the room one way round, and out of it the other.
    const unit = kit(at("base-door", 290, 1000, { r: 270 }));
    const flat = (flip: boolean, swap: boolean) => kinds(withOpening(doc, "door", 930, -50, { flip, swap }), unit).includes("swing");
    const hits = [[false, false], [false, true], [true, false], [true, true]].filter(([f, s]) => flat(f, s));
    expect(hits).toHaveLength(1);
  });
  it("sees a unit standing in a doorway from the next wall", () => {
    expect(kinds(withOpening(doc, "opening", 800, -50), kit(at("base-door", 290, 400, { r: 270 })))).toContain("way");
  });
  it("sees furniture from the floor plan in the same place", () => {
    const d: PlanDoc = { ...doc, items: [{ id: "c", type: "column", x: 1000, y: 200, w: 300, d: 300, r: 0, flip: false }] };
    expect(one(d, kit(at("base-door", 900, 290)), "item").text).toContain("column");
  });
  it("sees units that can't open where two runs meet", () => {
    expect(kinds(doc, kit(at("base-door", 300, 290), at("base-drawers", 290, 880, { r: 270 })))).toContain("shut");
    // Moved along until it only needs a filler.
    const near = checkKitchen(doc, kit(at("base-door", 890, 290), at("base-drawers", 290, 890, { r: 270 })));
    expect(near.filter((c) => c.serious)).toEqual([]);
    expect(near.some((c) => c.id.startsWith("handle:"))).toBe(true);
  });
});

describe("lots of kitchens", () => {
  // The same numbers every run.
  const random = (seed: number) => () => ((seed = (seed * 16_807) % 2_147_483_647) - 1) / 2_147_483_646;
  it("ready-made layouts never clash, whatever the room, door and window", () => {
    const next = random(7);
    for (let i = 0; i < 150; i++) {
      const [w, h] = [2_400 + Math.floor(next() * 3_200), 2_400 + Math.floor(next() * 3_000)];
      const d = withOpening(withOpening(room(w, h), "window", 700 + next() * (w - 1_400), -50), "door", 600 + next() * (w - 1_200), h + 50);
      for (const l of KITCHEN_LAYOUTS) {
        const bad = checkKitchen(d, autoKitchen(d, k0, l.id)).filter((c) => c.serious);
        expect(bad, `${l.id} in ${w} × ${h}`).toEqual([]);
      }
    }
  }, 30_000);
  it("dropping units anywhere never leaves two overlapping, and every fix makes things better", () => {
    const next = random(11);
    const types = ["base-door", "base-drawers", "base-sink", "base-hob", "tall-larder", "wall-door", "dishwasher-built", "corner-l", "fridge-free"];
    for (let i = 0; i < 25; i++) {
      const [w, h] = [2_600 + Math.floor(next() * 2_000), 2_600 + Math.floor(next() * 2_000)];
      const d = withOpening(room(w, h), "door", w / 2, h + 50);
      const edges = edgesOf(d);
      let k = k0;
      for (let j = 0; j < 10; j++) k = withUnits(k, [...k.units, placeUnit(d, k, newUnit(k, types[Math.floor(next() * types.length)]), { x: next() * w, y: next() * 500 }, edges)]);
      // Then someone shoves one sideways.
      const u = k.units[Math.floor(next() * k.units.length)];
      const pushed = withUnits(k, k.units.map((x) => (x === u ? { ...x, x: x.x + 70 } : x)));
      for (const c of checkKitchen(d, pushed)) {
        for (const f of fixesFor(d, pushed, c)) {
          const count = (q: Kitchen) => checkKitchen(d, q).filter((x) => x.serious).length;
          expect(count(f.kitchen)).toBeLessThanOrEqual(count(pushed) - (c.serious ? 1 : 0));
        }
      }
    }
  }, 30_000);
});
