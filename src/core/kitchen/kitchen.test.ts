import { describe, expect, it } from "vitest";
import { addRoom, placeOpening } from "@/core/floorplan/edit";
import { emptyPlan, migratePlan, type PlanDoc } from "@/core/floorplan/plan";
import { TOPS, UNITS, unitType } from "./catalogue";
import { checkKitchen } from "./checks";
import { wallViews } from "./elevation";
import { isTexture, LOOKS, TEXTURES, WORKTOPS, FLOORS } from "./finishes";
import { panels } from "./fronts";
import { autoKitchen, fill, KITCHEN_LAYOUTS } from "./layouts";
import { priceParts, partsOf, quoteSections, totals } from "./parts";
import { addUnit, duplicateUnit, emptyKitchen, fromItems, hitsSomething, moveUnit, newUnit, patchUnit, placeUnit, resizeUnit, withUnits } from "./place";
import { edgesOf } from "./space";
import { worktopRuns } from "./tops";

/** A room measured inside: its top left corner is 0,0. */
const room = (w: number, h: number): PlanDoc => addRoom(emptyPlan(), { x: -50, y: -50 }, { x: w + 50, y: h + 50 }, 100);
const withOpening = (doc: PlanDoc, type: string, x: number, y: number): PlanDoc => ({ ...doc, openings: [...doc.openings, placeOpening(doc, type, { x, y }, 300)!] });
const k0 = emptyKitchen();
const put = (doc: PlanDoc, k: typeof k0, type: string, x: number, y: number, change = {}) => withUnits(k, [...k.units, placeUnit(doc, k, { ...newUnit(k, type), ...change }, { x, y })]);

describe("catalogue", () => {
  it("has unique ids, and default sizes that are in the lists", () => {
    expect(new Set(UNITS.map((u) => u.id)).size).toBe(UNITS.length);
    for (const u of UNITS) {
      expect(u.widths).toContain(u.w);
      if (u.heights) expect(u.heights).toContain(u.h);
      if (u.layout && u.layouts) expect(u.layouts).toContain(u.layout);
      if (u.top) expect(TOPS.find((t) => t.id === u.top)?.w).toBeLessThanOrEqual(u.w);
    }
  });
  it("only uses textures that exist", () => {
    for (const s of [...WORKTOPS, ...FLOORS, ...LOOKS.flatMap((l) => Object.values(l.fronts))]) if (s.tex) expect(isTexture(s.tex), s.tex).toBe(true);
    expect(Object.keys(TEXTURES).length).toBeGreaterThan(10);
  });
});

describe("fronts", () => {
  it("fills each front without overlapping or spilling out", () => {
    for (const t of UNITS) {
      for (const layout of t.layouts ?? []) {
        for (const w of t.widths) {
          for (const h of t.heights ?? [t.h]) {
            const u = { ...newUnit(k0, t.id), w, h, layout };
            const ps = panels(u);
            expect(ps.length, `${t.id} ${layout}`).toBeGreaterThan(0);
            for (const p of ps) {
              expect(p.w, `${t.id} ${layout} ${w}`).toBeGreaterThan(10);
              expect(p.h, `${t.id} ${layout} ${h}`).toBeGreaterThan(10);
              expect(p.x).toBeGreaterThanOrEqual(0);
              expect(p.y).toBeGreaterThanOrEqual(0);
              if (!p.side) expect(p.x + p.w).toBeLessThanOrEqual(w + 1);
              expect(p.y + p.h).toBeLessThanOrEqual(h + 1);
            }
            for (const [i, a] of ps.entries()) for (const b of ps.slice(i + 1)) if (!a.side && !b.side) expect(a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h, `${t.id} ${layout} ${w}×${h}`).toBe(false);
          }
        }
      }
    }
  });
  it("splits wide units into two doors", () => {
    expect(panels({ ...newUnit(k0, "base-door"), w: 600 })).toHaveLength(1);
    expect(panels({ ...newUnit(k0, "base-door"), w: 800 })).toHaveLength(2);
  });
});

describe("placing units", () => {
  const doc = room(4000, 3000);
  it("stands units flat against the wall, side by side, facing the room", () => {
    let k = put(doc, k0, "base-door", 420, 300);
    expect(k.units[0]).toMatchObject({ x: 300, y: 290, r: 0 });
    k = put(doc, k, "base-drawers", 960, 350);
    expect(k.units[1]).toMatchObject({ x: 900, y: 290 });
    expect(put(doc, k, "base-door", 3600, 1500).units[2]).toMatchObject({ x: 3710, r: 90 });
    expect(put(doc, k, "base-door", 2000, 2700).units[2]).toMatchObject({ y: 2710, r: 180 });
  });
  it("won't put one unit on top of another", () => {
    let k = put(doc, k0, "base-door", 2000, 300);
    k = put(doc, k, "base-door", 2050, 300);
    expect(Math.abs(k.units[1].x - k.units[0].x)).toBe(600);
  });
  it("hangs wall units over base units", () => {
    const k = put(doc, put(doc, k0, "base-door", 2000, 300), "wall-door", 2000, 200);
    expect(k.units[1]).toMatchObject({ x: k.units[0].x, y: 160 });
  });
  it("keeps clear of doors, and hangs wall units clear of windows", () => {
    const d = withOpening(withOpening(room(4000, 3000), "door", 1000, -50), "window", 3000, -50);
    const k = put(d, k0, "base-door", 1000, 300);
    expect(Math.abs(k.units[0].x - 1000)).toBeGreaterThanOrEqual(300 + 419 - 1);
    expect(put(d, k0, "base-sink", 3000, 300).units[0].x).toBe(3000);
    expect(Math.abs(put(d, k0, "wall-door", 3000, 300).units[0].x - 3000)).toBeGreaterThanOrEqual(899);
  });
  it("stands free in the middle as an island, and lines up beside other island units", () => {
    let k = put(doc, k0, "base-pan", 2000, 1600);
    expect(k.units[0]).toMatchObject({ x: 2000, y: 1600, island: true });
    k = put(doc, k, "base-pan", 2850, 1650);
    expect(k.units[1]).toMatchObject({ x: 2800, y: 1600, r: 0 });
    k = put(doc, k, "base-pan", 2020, 1060);
    expect(k.units[2]).toMatchObject({ x: 2000, y: 1020, r: 180 });
  });
  it("puts a new unit next to the one that's selected", () => {
    const k = put(doc, k0, "base-door", 2000, 300);
    const next = addUnit(doc, k, newUnit(k, "base-drawers"), k.units[0]);
    expect(next).toMatchObject({ x: k.units[0].x + 600, y: 290 });
    expect(duplicateUnit(doc, k, k.units[0].id)!.k.units[1].x).toBe(k.units[0].x + 600);
  });
  it("pushes the run along when a unit gets wider", () => {
    let k = put(doc, k0, "base-door", 300, 300);
    k = put(doc, k, "base-door", 900, 300);
    k = resizeUnit(doc, k, k.units[0].id, { w: 800 });
    expect(k.units.map((u) => [u.x, u.w])).toEqual([[400, 800], [1100, 600]]);
  });
  it("turns the room planner's items into units", () => {
    const d: PlanDoc = { ...doc, items: [{ id: "a", type: "sink", x: 1500, y: 300, w: 1000, d: 600, r: 0, flip: false }, { id: "b", type: "sofa", x: 2000, y: 2000, w: 2000, d: 900, r: 0, flip: false }] };
    const next = fromItems(d);
    expect(next.items.map((i) => i.id)).toEqual(["b"]);
    expect(next.kitchen!.units[0]).toMatchObject({ type: "base-sink", w: 1000, x: 1500, y: 290, top: "sink-1" });
    expect(migratePlan(JSON.parse(JSON.stringify(next)))).toEqual(next);
  });
});

describe("worktops and parts", () => {
  const doc = room(4000, 3000);
  const row = [300, 900, 1500].reduce((k, x) => put(doc, k, "base-door", x, 300), k0);
  it("joins worktop over neighbours into one piece", () => {
    expect(worktopRuns(doc, row, edgesOf(doc))).toMatchObject([{ length: 1800, depth: 600 }]);
  });
  it("goes round a corner in two pieces", () => {
    const k = put(doc, put(doc, k0, "corner-l", 450, 450), "base-door", 1200, 300);
    expect(k.units[0]).toMatchObject({ x: 450, y: 450 });
    const runs = worktopRuns(doc, k, edgesOf(doc));
    expect(runs.map((r) => r.length).sort()).toEqual([1500, 300]);
  });
  it("counts units, doors, handles, plinth, worktop and floor", () => {
    const parts = partsOf(doc, row);
    const qty = (key: string) => parts.find((p) => p.key.startsWith(key))?.qty;
    expect(qty("unit:base-door:600x720x580")).toBe(3);
    expect(qty("front:")).toBe(3);
    expect(qty("handle:")).toBe(3);
    expect(qty("worktop:600x20")).toBe(1.8);
    // The front, and back to the wall at the open end.
    expect(qty("plinth")).toBe(2.32);
    expect(qty("end:")).toBe(1);
    expect(qty("floor")).toBe(12);
  });
  it("prices from the range unless this kitchen has its own price, and adds markup", () => {
    const priced = priceParts(partsOf(doc, row), { "worktop:600x20": { pence: 20_000 } }, { "unit:base-door:600x720x580": { pence: 10_000, code: "B60" }, "worktop:600x20": { pence: 1 } });
    expect(priced.find((p) => p.group === "Units")).toMatchObject({ total: 30_000, code: "B60" });
    expect(totals(priced, 2_000)).toMatchObject({ cost: 66_000, sell: 79_200 });
    for (const detail of ["items", "groups", "one"] as const) expect(quoteSections(priced, detail, "Kitchen", true).flatMap((s) => s.lines).reduce((n, l) => n + l.ratePence * l.qty, 0)).toBeCloseTo(66_000, 0);
  });
  it("never puts a price in the plan", () => {
    expect(JSON.stringify(row)).not.toMatch(/pence|price/i);
  });
});

describe("ready-made layouts", () => {
  it("fills a length as closely as units allow", () => {
    expect(fill(1800).reduce((a, b) => a + b)).toBe(1800);
    expect(fill(1030).reduce((a, b) => a + b)).toBe(1000);
    expect(fill(250)).toEqual([]);
  });
  const sizes: [number, number][] = [[2400, 3000], [3000, 3600], [4200, 3600], [5000, 4200], [3000, 2000], [6000, 5000]];
  for (const [w, h] of sizes) {
    for (const l of KITCHEN_LAYOUTS) {
      it(`${l.label} in ${w} × ${h} has a sink and a hob, and nothing overlaps`, () => {
        const doc = withOpening(withOpening(room(w, h), "window", w / 2, -50), "door", w / 2, h + 50);
        const k = autoKitchen(doc, k0, l.id);
        const bad = checkKitchen(doc, k).filter((c) => c.serious);
        expect(bad).toEqual([]);
        expect(k.units.some((u) => u.top?.startsWith("sink"))).toBe(true);
        expect(k.units.some((u) => u.top?.startsWith("hob")) || h < 3300 || l.id.endsWith("island")).toBe(true);
        expect(migratePlan({ ...doc, kitchen: k }).kitchen).toEqual(JSON.parse(JSON.stringify(k)));
      });
    }
  }
});

describe("checks", () => {
  it("says when things overlap, block a door or crowd the hob", () => {
    const doc = room(4000, 3000);
    let k = put(doc, k0, "base-sink", 300, 300);
    k = put(doc, k, "base-hob", 900, 300);
    expect(checkKitchen(doc, k).map((c) => c.id.split(":")[0])).toEqual(expect.arrayContaining(["hobsink", "hood"]));
    k = patchUnit(k, k.units[1].id, { x: 600 });
    expect(checkKitchen(doc, k)[0]).toMatchObject({ serious: true });
  });
});

describe("wall views", () => {
  it("shows each wall from left to right as you face it", () => {
    const doc = withOpening(room(4000, 3000), "window", 2000, -50);
    const k = autoKitchen(doc, k0, "l");
    const views = wallViews(doc, k);
    expect(views.length).toBeGreaterThanOrEqual(2);
    for (const v of views) {
      for (const u of v.units) {
        expect(u.x).toBeGreaterThanOrEqual(-1);
        expect(u.x + u.unit.w).toBeLessThanOrEqual(v.width + 1);
      }
    }
    expect(views.flatMap((v) => v.openings)).toHaveLength(1);
    expect(unitType("base-door").label).toBeTruthy();
  });
});

describe("dragging", () => {
  const along = (k: typeof k0) => [...k.units].sort((a, b) => a.x - b.x).map((u) => [u.id, u.x]);
  const row = (doc: PlanDoc, ...widths: number[]) => {
    let x = 0;
    return widths.reduce((k, w, i) => { x += w; return put(doc, k, "base-door", x - w / 2, 290, { id: "abcdef"[i], w }); }, k0);
  };
  const drag = (doc: PlanDoc, k: typeof k0, id: string, x: number, y: number) => moveUnit(doc, k, k.units.find((u) => u.id === id)!, { x, y });
  it("puts a unit where it's dragged along a wall", () => {
    const doc = room(4000, 3000);
    for (const x of [1500, 2200, 3100]) expect(drag(doc, row(doc, 600), "a", x, 310).units[0]).toMatchObject({ x, y: 290 });
  });
  it("changes places with its neighbours on a full wall", () => {
    const doc = room(2000, 3000);
    const k = row(doc, 600, 400, 1000);
    expect(along(drag(doc, k, "a", 850, 300))).toEqual([["b", 200], ["a", 700], ["c", 1500]]);
    expect(along(drag(doc, k, "a", 1750, 300))).toEqual([["b", 200], ["c", 900], ["a", 1700]]);
    expect(along(drag(doc, k, "c", 100, 300))).toEqual([["c", 500], ["a", 1300], ["b", 1800]]);
  });
  it("stays with the pointer when there's no room, rather than jumping across the kitchen", () => {
    const doc = room(4000, 3000);
    const k = put(doc, row(doc, 1000, 1000, 1000, 600), "base-door", 2000, 2700, { id: "z" });
    const z = drag(doc, k, "z", 1500, 300);
    expect(z.units.find((u) => u.id === "z")).toMatchObject({ x: 1500, y: 290 });
    expect(hitsSomething(doc, z, ["z"])).toBe(true);
  });
  it("never ends up far from the pointer, in any ready-made layout", () => {
    const doc = room(4000, 3000);
    const edges = edgesOf(doc);
    for (const l of KITCHEN_LAYOUTS) {
      const k = autoKitchen(doc, k0, l.id);
      for (const u of k.units) for (const x of [500, 1600, 2700, 3500]) for (const y of [300, 1500, 2700]) {
        const to = moveUnit(doc, k, u, { x, y }, edges).units.find((o) => o.id === u.id)!;
        // A wall unit has to hang on a wall, and a big one can't have its middle in a corner.
        expect(Math.hypot(to.x - x, to.y - y), `${l.id} ${u.type} ${x},${y}`).toBeLessThan(1000);
      }
    }
  }, 20_000);
});
