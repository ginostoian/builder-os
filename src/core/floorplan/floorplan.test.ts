import { describe, expect, it } from "vitest";
import { CATALOGUE, CATEGORIES, ITEMS, OPENINGS, searchCatalogue } from "./catalogue";
import { addRoom, addWall, duplicate, hit, moveBy, nameRoom, newItem, placeItem, placeOpening, remove, snapPoint, splitWall } from "./edit";
import { area, parseLength } from "./geometry";
import { emptyPlan, migratePlan, planCreateInput, planDoc, type PlanDoc } from "./plan";
import { findRooms, planTotals } from "./rooms";
import { buildScene, planBounds } from "./scene";
import { starter, STARTERS } from "./templates";
import { centreLength, insideLength, moveCorners, setInsideLength, wallLength, wallOutline } from "./walls";

/** 4 × 3 m inside, 100mm walls. */
const room = () => addRoom(emptyPlan(), { x: -50, y: -50 }, { x: 4050, y: 3050 }, 100);
const withDoor = (doc: PlanDoc, x: number, y: number) => ({ ...doc, openings: [...doc.openings, placeOpening(doc, "door", { x, y }, 200)!] });

describe("lengths", () => {
  it("reads what people type", () => {
    for (const [text, mm] of [["3200", 3200], ["3200mm", 3200], ["3.2m", 3200], ["3.2", 3200], ["320 cm", 3200], ["3,200", 3200], ["3,2", 3200], ["12", 12000], ["100", 100]] as const) expect(parseLength(text), text).toBe(mm);
    for (const bad of ["", "abc", "0", "-3", "3m2", "1e9"]) expect(parseLength(bad), bad).toBeNull();
  });
  it("measures inside, wall face to wall face", () => {
    const d = room();
    expect(d.walls.map((w) => insideLength(w, d.walls))).toEqual([4000, 3000, 4000, 3000]);
  });
  it("draws a typed length so the finished room measures it", () => {
    let d = emptyPlan();
    let at = { x: 0, y: 0 };
    for (const [dir, len] of [[{ x: 1, y: 0 }, 5000], [{ x: 0, y: 1 }, 3000], [{ x: -1, y: 0 }, 5000]] as const) {
      const l = centreLength(len, at, dir, 300, d.walls);
      const to = { x: at.x + dir.x * l, y: at.y + dir.y * l };
      d = addWall(d, at, to, 300);
      at = to;
    }
    d = addWall(d, at, { x: 0, y: 0 }, 300);
    expect(d.walls.map((w) => insideLength(w, d.walls))).toEqual([5000, 3000, 5000, 3000]);
  });
});

describe("rooms", () => {
  it("measures a room to its inside faces", () => {
    const [r] = findRooms(room());
    expect(r.area).toBeCloseTo(12e6, -2);
    expect(r.perimeter).toBeCloseTo(14_000, 0);
    expect(planTotals(room())).toMatchObject({ rooms: 1 });
    expect(planTotals(room()).walls).toBeCloseTo(14_000 * 2400, -3);
  });
  it("splits at a wall that butts into another, or crosses it", () => {
    expect(findRooms(addWall(room(), { x: 2000, y: -50 }, { x: 2000, y: 3050 }, 100)).map((r) => Math.round(r.area / 1e4))).toEqual([585, 585]);
    expect(findRooms(addWall(room(), { x: 2000, y: -900 }, { x: 2000, y: 3900 }, 100))).toHaveLength(2);
    expect(findRooms(addWall(room(), { x: 2000, y: -50 }, { x: 2000, y: 1500 }, 100))).toHaveLength(1);
  });
  it("ignores gaps, walls to remove, and shapes that aren't closed", () => {
    const d = room();
    expect(findRooms({ ...d, walls: d.walls.slice(1) })).toHaveLength(0);
    expect(findRooms({ ...d, walls: d.walls.map((w, i) => (i ? w : { ...w, kind: "remove" as const })) })).toHaveLength(0);
    expect(findRooms(emptyPlan())).toEqual([]);
  });
  it("measures an L-shape and puts the name inside it", () => {
    const c = [[0, 0], [6000, 0], [6000, 2000], [2000, 2000], [2000, 6000], [0, 6000]].map(([x, y]) => ({ x, y }));
    const d = c.reduce((doc, p, i) => addWall(doc, p, c[(i + 1) % 6], 100), emptyPlan());
    const [r] = findRooms(d);
    expect(r.area).toBeCloseTo(5900 * 1900 + 1900 * 4000, -3);
    expect(hit({ ...d, labels: [{ id: "l", ...r.centre, text: "L" }] }, r.centre, 20)).toEqual({ kind: "label", id: "l" });
    const named = nameRoom(d, r, " Lounge ");
    expect(findRooms(named)[0].label?.text).toBe("Lounge");
    expect(nameRoom(named, findRooms(named)[0], "").labels).toEqual([]);
  });
});

describe("walls", () => {
  it("meets neatly at a corner, whatever the thickness", () => {
    let d = addWall(emptyPlan(), { x: 0, y: 0 }, { x: 4000, y: 0 }, 300);
    d = addWall(d, { x: 4000, y: 0 }, { x: 4000, y: 3000 }, 100);
    const pts = d.walls.flatMap((w) => wallOutline(w, d.walls)).map((p) => `${Math.round(p.x)},${Math.round(p.y)}`);
    // The outside and inside corners are shared by both walls.
    for (const corner of ["4050,-150", "3950,150"]) expect(pts.filter((p) => p === corner), corner).toHaveLength(2);
  });
  it("keeps every outline the right way round and close to the wall's own size", () => {
    for (const deg of [20, 45, 90, 135, 170, 200, 300]) {
      let d = addWall(emptyPlan(), { x: 0, y: 0 }, { x: 3000, y: 0 }, 100);
      d = addWall(d, { x: 3000, y: 0 }, { x: 3000 + Math.round(3000 * Math.cos((deg * Math.PI) / 180)), y: Math.round(3000 * Math.sin((deg * Math.PI) / 180)) }, 100);
      for (const w of d.walls) {
        const size = -area(wallOutline(w, d.walls));
        expect(size, `${deg}`).toBeGreaterThan(270_000);
        expect(size, `${deg}`).toBeLessThan(330_000);
      }
    }
  });
  it("stretches the room when a wall moves, and takes butted walls along", () => {
    const d = addWall(room(), { x: 2000, y: -50 }, { x: 2000, y: 3050 }, 100);
    const right = d.walls[1];
    const out = moveBy(d, [{ kind: "wall", id: right.id }], { x: 1000, y: 700 });
    expect(insideLength(out.walls[0], out.walls)).toBe(5000);
    expect(insideLength(out.walls[1], out.walls)).toBe(3000);
    expect(findRooms(out)).toHaveLength(2);
    // The wall between the rooms hasn't moved.
    expect(out.walls[4]).toEqual(d.walls[4]);
    const left = moveBy(d, [{ kind: "wall", id: d.walls[3].id }], { x: -1000, y: 0 });
    expect(left.walls[4]).toEqual(d.walls[4]);
    const top = moveBy(d, [{ kind: "wall", id: d.walls[0].id }], { x: 0, y: -500 });
    expect(top.walls[4].a).toEqual({ x: 2000, y: -550 });
    expect(findRooms(top)).toHaveLength(2);
  });
  it("sets an exact length and keeps the room square", () => {
    const r = room();
    const long = setInsideLength(r, r.walls[0].id, 5200);
    expect(long.walls.map((w) => insideLength(w, long.walls))).toEqual([5200, 3000, 5200, 3000]);
  });
  it("moves one corner", () => {
    const d = moveCorners(room(), [{ from: { x: 4050, y: 3050 }, to: { x: 4500, y: 3500 } }]);
    expect(d.walls.filter((w) => w.b.x === 4500 || w.a.x === 4500)).toHaveLength(2);
    expect(findRooms(d)).toHaveLength(1);
  });
  it("splits a wall and keeps its doors where they were", () => {
    const d = withDoor(room(), 3000, 0);
    const s = splitWall(d, d.walls[0].id, { x: 2000, y: 0 });
    expect(s.walls).toHaveLength(5);
    const w = s.walls.find((x) => x.id === s.openings[0].wallId)!;
    expect(w.a.x + s.openings[0].at).toBe(3000);
    expect(findRooms(s)).toHaveLength(1);
  });
});

describe("doors, windows and items", () => {
  it("only goes in a wall, and never hangs off the end", () => {
    const d = room();
    expect(placeOpening(d, "door", { x: 2000, y: 1500 }, 200)).toBeNull();
    const o = placeOpening(d, "door", { x: 10, y: -40 }, 200)!;
    expect(o.at - o.w / 2).toBeGreaterThanOrEqual(0);
    // Opens towards the pointer.
    expect(placeOpening(d, "door", { x: 2000, y: 20 }, 200)!.swap).not.toBe(placeOpening(d, "door", { x: 2000, y: -120 }, 200)!.swap);
  });
  it("shrinks with a wall that gets too short, and goes when the wall does", () => {
    const d = withDoor(room(), 2000, 0);
    const short = setInsideLength(d, d.walls[0].id, 500);
    expect(short.openings[0].w).toBeLessThanOrEqual(wallLength(short.walls[0]));
    expect(remove(d, [{ kind: "wall", id: d.walls[0].id }]).openings).toEqual([]);
  });
  it("stays the same distance from the end that didn't move", () => {
    const d = withDoor(room(), 3500, 0);
    const left = d.walls[3];
    const out = moveBy(d, [{ kind: "wall", id: left.id }], { x: -1000, y: 0 });
    expect(out.walls[0].a.x + out.openings[0].at).toBe(3500);
  });
  it("puts items flush to the wall, facing the room", () => {
    const d = room();
    const top = placeItem(d, newItem("toilet"), { x: 2000, y: 400 }, 200);
    expect(top).toMatchObject({ x: 2000, y: 330, r: 0 });
    const right = placeItem(d, newItem("toilet"), { x: 3700, y: 1500 }, 200);
    expect(right).toMatchObject({ x: 4000 - 330, r: 90 });
    expect(placeItem(d, newItem("bath"), { x: 900, y: 400 }, 200)).toMatchObject({ x: 850, y: 350 });
    const next = { ...d, items: [{ ...newItem("unit"), x: 300, y: 300 }] };
    expect(placeItem(next, newItem("unit"), { x: 950, y: 320 }, 200)).toMatchObject({ x: 900, y: 300 });
  });
  it("copies things with new ids", () => {
    const d = withDoor(room(), 2000, 0);
    const { doc, refs } = duplicate(d, d.walls.map((w) => ({ kind: "wall" as const, id: w.id })));
    expect(refs).toHaveLength(4);
    expect(doc.openings).toHaveLength(2);
    expect(new Set([...doc.walls, ...doc.openings].map((e) => e.id)).size).toBe(10);
  });
});

describe("snapping", () => {
  const walls = room().walls;
  it("prefers corners, then walls, then lines, then the grid", () => {
    expect(snapPoint(walls, { x: 4030, y: 3070 }, 60, null)).toMatchObject({ on: "corner", p: { x: 4050, y: 3050 } });
    expect(snapPoint(walls, { x: 1980, y: -20 }, 60, null).p.y).toBe(-50);
    expect(snapPoint(walls, { x: 6000, y: 3080 }, 60, null)).toMatchObject({ on: "guide", p: { y: 3050 } });
    expect(snapPoint([], { x: 1017, y: 388 }, 60, null).p).toEqual({ x: 1000, y: 400 });
  });
  it("holds a straight line from where you started", () => {
    expect(snapPoint([], { x: 2010, y: 143 }, 60, { x: 0, y: 100 }).p).toEqual({ x: 2000, y: 100 });
  });
});

describe("catalogue", () => {
  it("has unique ids, and symbols that draw at any size", () => {
    expect(new Set(CATALOGUE.map((c) => c.id)).size).toBe(CATALOGUE.length);
    for (const c of CATEGORIES) expect(CATALOGUE.some((e) => e.category === c.id), c.id).toBe(true);
    const bad = (v: unknown): boolean => (typeof v === "number" ? !Number.isFinite(v) : typeof v === "object" && v !== null && Object.values(v).some(bad));
    for (const o of OPENINGS) for (const w of [300, o.w, 4000]) expect(bad(o.draw(w, 100)), o.id).toBe(false);
    for (const i of ITEMS) for (const k of [0.5, 1, 2]) expect(bad(i.draw(i.w * k, i.d * k)), i.id).toBe(false);
  });
  it("finds things by other names", () => {
    expect(searchCatalogue("tub").map((e) => e.id)).toContain("bath");
    expect(searchCatalogue("CABINET corner").map((e) => e.id)).toEqual(["unit-corner"]);
  });
});

describe("documents", () => {
  it("rejects nonsense and fills in defaults", () => {
    expect(() => migratePlan({ v: 99 })).toThrow();
    expect(() => planDoc.parse({ ...emptyPlan(), walls: [{ id: "a", a: { x: 0.5, y: 0 }, b: { x: 1, y: 1 }, t: 100 }] })).toThrow();
    expect(planDoc.parse({ v: 1, walls: [], openings: [], items: [], labels: [] })).toEqual(emptyPlan());
    expect(planCreateInput.safeParse({ name: "x", from: "starter:../x" }).success).toBe(false);
  });
  it("draws things from a newer catalogue as plain boxes", () => {
    const d = { ...emptyPlan(), items: [{ id: "i", type: "hoverboard", x: 0, y: 0, w: 500, d: 500, r: 0, flip: false }] };
    expect(buildScene({ doc: d, dimensions: true, scale: 10 })).toHaveLength(1);
  });
  it("has templates that are valid, closed and named", () => {
    for (const s of STARTERS) {
      const d = s.build();
      expect(planDoc.parse(d), s.id).toEqual(d);
      const rooms = findRooms(d);
      expect(rooms.length, s.id).toBe(d.labels.length);
      expect(rooms.every((r) => r.label), s.id).toBe(true);
      const b = planBounds(d)!;
      for (const i of d.items) expect(i.x > b.x && i.x < b.x + b.w, `${s.id} ${i.type}`).toBe(true);
    }
    expect(starter("nope")).toBeUndefined();
  });
});
