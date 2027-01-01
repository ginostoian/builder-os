/** The room round the kitchen: walls with their doors and windows, the floor, and the furniture from the floor plan. */
import { Group, ShapeGeometry, ExtrudeGeometry, Matrix4, Shape, Vector2 } from "three";
import { dist, type Pt } from "@/core/floorplan/geometry";
import type { Item, Opening, PlanDoc, Wall } from "@/core/floorplan/plan";
import type { Room } from "@/core/floorplan/rooms";
import { openingType } from "@/core/floorplan/catalogue";
import { wallDir, wallLength } from "@/core/floorplan/walls";
import { openingSpan } from "@/core/kitchen/space";
import type { Kitchen } from "@/core/kitchen/model";
import { Bag } from "./bag";
import type { Materials } from "./materials";

/** Joined ends run on to the far side of the wall they meet. */
const reach = (doc: PlanDoc, w: Wall, p: Pt) => Math.max(0, ...doc.walls.filter((o) => o.id !== w.id && o.kind !== "remove" && [o.a, o.b].some((q) => dist(p, q) < 4)).map((o) => o.t / 2));

/** One wall, along x from its end `a`, centred on z. Its openings go with it. */
export function buildWall(doc: PlanDoc, w: Wall, k: Kitchen, m: Materials): Group {
  const g = new Group();
  const len = wallLength(w);
  const H = doc.settings.ceiling;
  const s = new Shape();
  const [x0, x1] = [-reach(doc, w, w.a), len + reach(doc, w, w.b)];
  s.moveTo(x0, 0).lineTo(x1, 0).lineTo(x1, H).lineTo(x0, H).closePath();
  const openings = doc.openings.filter((o) => o.wallId === w.id);
  for (const o of openings) {
    const { from, to } = openingSpan(o);
    const [a, b, lo, hi] = [o.at - o.w / 2, o.at + o.w / 2, Math.max(1, from), Math.min(H - 1, to)];
    if (hi - lo > 10) s.holes.push(new Shape([new Vector2(a, lo), new Vector2(b, lo), new Vector2(b, hi), new Vector2(a, hi)]));
  }
  const bag = new Bag();
  bag.add(m.get(k.style.walls, { rough: 0.95 }), new ExtrudeGeometry(s, { depth: w.t, bevelEnabled: false }), new Matrix4().setPosition(0, 0, -w.t / 2));
  for (const o of openings) opening(bag, m, o, w.t);
  const d = wallDir(w);
  g.position.set(w.a.x, 0, w.a.y);
  g.rotation.y = -Math.atan2(d.y, d.x);
  return bag.into(g);
}

function opening(bag: Bag, m: Materials, o: Opening, t: number) {
  const { from, to } = openingSpan(o);
  const [x, h] = [o.at - o.w / 2, to - from];
  const white = m.get("#f6f6f4", { rough: 0.5 });
  const grey = m.get("#3a3e42", { rough: 0.5 });
  const frame = (mat: typeof white, bar: number, deep: number) => bag.box(mat, x, from, -deep / 2, bar, h, deep).box(mat, x + o.w - bar, from, -deep / 2, bar, h, deep).box(mat, x, to - bar, -deep / 2, o.w, bar, deep);
  const pane = (n: number, mat: typeof white, bar: number) => {
    frame(mat, bar, 70);
    bag.box(mat, x, from, -35, o.w, bar, 70);
    for (let i = 1; i < n; i++) bag.box(mat, x + (o.w * i) / n - bar / 2, from, -35, bar, h, 70);
    bag.box(m.glass(), x + bar, from + bar, -4, o.w - bar * 2, h - bar * 2, 8);
  };
  switch (o.type) {
    case "opening":
    case "door-pocket":
      frame(white, 20, t + 10);
      break;
    case "door-sliding":
      pane(2, grey, 55);
      break;
    case "door-bifold":
      pane(Math.max(2, Math.round(o.w / 800)), grey, 50);
      break;
    case "door-garage":
      bag.box(white, x, from, -25, o.w, h, 50);
      break;
    case "door":
    case "door-front":
    case "door-double": {
      const n = o.type === "door-double" ? 2 : 1;
      const mat = o.type === "door-front" ? m.get("#2f4439", { rough: 0.5 }) : white;
      frame(white, 30, t + 16);
      for (let i = 0; i < n; i++) {
        const dw = (o.w - 60) / n;
        const dx = x + 30 + dw * i;
        bag.box(mat, dx + 2, from + 5, -22, dw - 4, h - 38, 44);
        for (const z of [-26, 22]) for (const [py, ph] of [[0.1, 0.34], [0.52, 0.4]]) bag.box(mat, dx + dw * 0.16, from + h * py, z, dw * 0.68, h * ph, 4);
        const hx = (i === 0) !== o.flip && n === 1 ? dx + dw - 90 : n === 1 ? dx + 40 : i ? dx + 30 : dx + dw - 110;
        for (const z of [-60, 46]) bag.rod(m.steel(), "x", hx, from + 1_000, z, 90, 8);
      }
      break;
    }
    default:
      if (openingType(o.type).category === "windows") {
        pane(o.type === "window-triple" ? 3 : o.type === "window" ? 1 : 2, white, 55);
        bag.box(white, x - 30, from - 25, -t / 2 - 25, o.w + 60, 25, t + 50);
      } else frame(white, 25, t + 10);
  }
}

export function buildFloor(rooms: Room[], kitchen: Room | null, k: Kitchen, m: Materials): Group {
  const g = new Group();
  for (const r of rooms) {
    const geo = new ShapeGeometry(new Shape(r.outline.map((p) => new Vector2(p.x, -p.y))));
    const bag = new Bag();
    bag.add(r === kitchen || rooms.length === 1 ? m.surface(k.style.floor, k.style.floor.tex?.startsWith("tile") ? 0.3 : 0.6) : m.get("#dcd9d2", { rough: 0.9 }), geo, new Matrix4().makeRotationX(-Math.PI / 2));
    bag.into(g, false);
  }
  return g;
}

/** Furniture from the floor plan, simply shaped: it's there for the sense of space. */
export function buildItem(i: Item, m: Materials): Group | null {
  const bag = new Bag(i.x);
  const [L, B] = [-i.w / 2, -i.d / 2];
  const wood = m.get("#ffffff", { tex: "oak", rough: 0.6 });
  const cloth = m.get("#a9a69f", { rough: 0.95 });
  const dark = m.get("#3b3a38", { rough: 0.6 });
  const white = m.get("#f0f0ed", { rough: 0.35 });
  const id = i.type;
  if (id === "rooflight") return null;
  if (id.startsWith("sofa") || id === "armchair") {
    bag.box(cloth, L, 60, B, i.w, 340, i.d).box(cloth, L, 400, B, i.w, 400, 200).box(cloth, L, 400, B, 170, 220, i.d).box(cloth, i.w / 2 - 170, 400, B, 170, 220, i.d);
  } else if (id.startsWith("table") || id === "desk" || id.startsWith("dining")) {
    const inset = id.startsWith("desk") ? 0 : Math.min(260, i.d * 0.2);
    const top = { z: B + inset, d: i.d - inset * 2 };
    bag.box(wood, L, 715, top.z, i.w, 30, top.d);
    for (const x of [L + 40, i.w / 2 - 100]) for (const z of [top.z + 40, top.z + top.d - 100]) bag.box(wood, x, 0, z, 60, 715, 60);
    if (inset > 100) {
      const n = Math.max(1, Math.round(i.w / 700));
      for (let c = 0; c < n; c++) {
        const x = L + (i.w * (c + 0.5)) / n;
        for (const s of [-1, 1]) {
          const z = s < 0 ? B + 20 : i.d / 2 - 420;
          bag.box(dark, x - 200, 430, z, 400, 35, 400).box(dark, x - 190, 465, s < 0 ? z : z + 375, 380, 380, 25);
          for (const a of [-185, 155]) for (const b of [15, 355]) bag.box(dark, x + a, 0, z + b, 30, 430, 30);
        }
      }
    }
  } else if (id === "radiator" || id === "towel-rail") bag.box(white, L, 150, B, i.w, 600, i.d);
  else if (id === "boiler") bag.box(white, L, 1_300, B, i.w, 750, i.d);
  else if (id === "stairs" || id.startsWith("stairs")) return null;
  else {
    const h = id.includes("wardrobe") || id.includes("fridge") || id === "unit-tall" ? 2_000 : id.includes("bed") ? 500 : id === "unit-wall" ? 0 : id.includes("coffee") || id.includes("tv") ? 420 : id.startsWith("chair") ? 800 : id.includes("rug") ? 10 : 850;
    if (!h) return null;
    bag.box(id.startsWith("unit") || ["sink", "hob", "worktop", "island"].includes(id) ? white : cloth, L, 0, B, i.w, h, i.d);
  }
  const g = bag.into(new Group());
  g.position.set(i.x, 0, i.y);
  g.rotation.y = (-i.r * Math.PI) / 180;
  return g;
}
