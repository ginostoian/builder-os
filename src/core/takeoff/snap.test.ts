import { expect, it } from "vitest";
import { SnapIndex, segmentsOf, type Ops } from "./snap";

const ops: Ops = { save: 1, restore: 2, transform: 3, constructPath: 4, paintFormXObjectBegin: 5, paintFormXObjectEnd: 6 };
const box = [new Float32Array([0, 0, 0, 1, 100, 0, 1, 100, 50, 1, 0, 50, 4])];

it("reads a page's straight lines through moves, scaling and nested groups", () => {
  const list = {
    fnArray: [1, 3, 4, 2, 5, 4, 6, 4],
    argsArray: [
      null,
      [2, 0, 0, 2, 10, 20],
      [0, box, null],
      null,
      [[1, 0, 0, 1, 5, 5], null],
      [0, box, null],
      null,
      [0, [new Float32Array([0, 0, 0, 2, 1, 1, 2, 2, 9, 9, 1, 40, 9])], null],
    ],
  };
  // The page's own flip: y runs down the screen.
  const s = [...segmentsOf(list, ops, [1, 0, 0, -1, 0, 1_000])];
  expect(s.slice(0, 8)).toEqual([10, 980, 210, 980, 210, 980, 210, 880]);
  expect(s.slice(16, 20)).toEqual([5, 995, 105, 995]);
  // After a curve, the next line starts where the curve ended.
  expect(s.slice(32)).toEqual([9, 991, 40, 991]);
});

it("prefers a corner to a line, and finds nothing out of reach", () => {
  const i = new SnapIndex(new Float32Array([0, 0, 100, 0, 100, 0, 100, 60]));
  expect(i.find({ x: 97, y: 2 }, 5, 4)).toEqual({ p: { x: 100, y: 0 }, kind: "corner" });
  expect(i.find({ x: 50, y: 2 }, 5, 4)).toEqual({ p: { x: 50, y: 0 }, kind: "line" });
  expect(i.find({ x: 50, y: 20 }, 5, 4)).toBeNull();
});
