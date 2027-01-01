/** Builds each unit and appliance. Everything is in the unit's own space: x right, y up from its bottom, z towards you. */
import { CatmullRomCurve3, ExtrudeGeometry, Group, Matrix4, Path, Shape, TorusGeometry, TubeGeometry, Vector3 } from "three";
import { unitType } from "@/core/kitchen/catalogue";
import { blindOf, legOf, panels, type Panel } from "@/core/kitchen/fronts";
import type { Front, Handle, Kitchen, Unit } from "@/core/kitchen/model";
import { footprint, type Rect } from "@/core/kitchen/space";
import { bowls, hobWidth, rings } from "@/core/kitchen/symbols";
import { frontOf, handleOf, worktopOf, type Side } from "@/core/kitchen/tops";
import { Bag } from "./bag";
import type { Mat, Materials } from "./materials";

/** A door or drawer that opens. `set(0)` is shut, `set(1)` is open. */
export type Mover = { set: (open: number) => void };
export type Built = { group: Group; movers: Mover[] };

const FRONT = 20;
const SHEET = 18;

// ── Doors ────────────────────────────────────────────────────────────────────

/** One front, from its bottom left corner, 20 mm thick. */
function door(bag: Bag, m: Materials, f: Front, w: number, h: number, glass: boolean) {
  const mat = m.front(f);
  const rail = Math.min(f.style === "slim" ? 32 : 78, w * 0.28, h * 0.28);
  if (glass || ["shaker", "slim", "inframe"].includes(f.style)) {
    const r = glass ? Math.min(f.style === "slim" || f.style === "slab" ? 36 : 70, w * 0.25) : rail;
    bag.box(mat, 0, 0, 0, r, h, FRONT).box(mat, w - r, 0, 0, r, h, FRONT).box(mat, r, 0, 0, w - r * 2, r, FRONT).box(mat, r, h - r, 0, w - r * 2, r, FRONT);
    bag.box(glass ? m.glass() : mat, r, r, glass ? 8 : 2, w - r * 2, h - r * 2, glass ? 4 : 9);
  } else if (f.style === "groove") {
    bag.box(mat, 0, 0, 0, w, h, 15);
    const n = Math.max(2, Math.round(w / 90));
    for (let i = 0; i < n; i++) bag.box(mat, (w / n) * i + (i ? 2 : 0), 0, 15, w / n - (i ? 2 : 0) - (i < n - 1 ? 2 : 0), h, 5);
  } else if (f.style === "reeded") {
    bag.box(mat, 0, 0, 0, w, h, 11);
    const n = Math.max(3, Math.round(w / 24));
    for (let i = 0; i < n; i++) bag.rod(mat, "y", (w / n) * (i + 0.5), 0, 10, h, w / n / 2 - 1, undefined, 10);
  } else bag.box(mat, 0, 0, 0, w, h, FRONT);
}

function grip(bag: Bag, m: Materials, handle: Handle, p: Panel, w: number, h: number) {
  const mat = m.metal(handle.colour);
  const across = p.kind === "drawer" || p.kind === "pull" || p.kind === "lift";
  const z = FRONT;
  // Away from the hinges, and at the height a hand finds it.
  const x = across ? w / 2 : p.hinge === "r" ? 38 : w - 38;
  const top = p.grip === "top";
  const y = p.kind === "lift" ? 45 : across ? (h > 400 ? h - 60 : h > 220 ? h - 65 : h / 2) : top ? h - 120 : p.grip === "bottom" ? 120 : h / 2;
  const style = handle.style === "cup" ? (p.kind === "drawer" || p.kind === "pull" ? "cup" : "knob") : handle.style;
  const long = across ? Math.min(w * 0.55, 320) : Math.min(h * 0.4, 192);
  if (style === "knob") bag.rod(mat, "z", x, y, z, 16, 7).ball(mat, x, y, z + 22, 16, 16, 11);
  else if (style === "cup") {
    bag.ball(mat, x, y - 8, z, 48, 30, 26, true).box(mat, x - 48, y - 9, z, 96, 2, 3);
  } else if (style === "edge") {
    if (across || top) bag.box(mat, (across ? w / 2 : x) - Math.min(w * 0.4, 100) * (across ? 1 : 0) - (across ? 0 : 60), h - 2, z - 14, across ? Math.min(w * 0.8, 200) : 98, 3, 34);
    else bag.box(mat, x - 60, -1, z - 14, 98, 3, 34);
  } else if (style === "bar" || style === "slim") {
    const r = style === "bar" ? 7 : 4;
    const out = z + 30;
    if (across) {
      if (style === "bar") bag.rod(mat, "x", x - long / 2, y, out, long, r);
      else bag.box(mat, x - long / 2, y - 5, out - 5, long, 10, 7);
      for (const s of [-1, 1]) bag.rod(mat, "z", x + s * (long / 2 - 18), y, z, 30, 5);
    } else {
      const y0 = top ? h - 45 - long : p.grip === "bottom" ? 45 : h / 2 - long / 2;
      if (style === "bar") bag.rod(mat, "y", x, y0, out, long, r);
      else bag.box(mat, x - 5, y0, out - 5, 10, long, 7);
      for (const s of [18, long - 18]) bag.rod(mat, "z", x, y0 + s, z, 30, 5);
    }
  }
}

/** The box behind a drawer front. */
function drawerBox(bag: Bag, mat: Mat, w: number, h: number, d: number) {
  const tall = Math.min(h * 0.62, 190);
  const x = 20;
  const y = 18;
  bag.box(mat, x, y, -d, w - 40, 12, d).box(mat, x, y, -d, 13, tall, d).box(mat, w - x - 13, y, -d, 13, tall, d).box(mat, x, y, -d, w - 40, tall, 13);
}

// ── Appliances in the front ──────────────────────────────────────────────────

function ovenFront(bag: Bag, m: Materials, w: number, h: number, micro: boolean) {
  const black = m.black();
  const steel = m.steel();
  const strip = micro ? 0 : 95;
  bag.box(black, 0, 0, 0, w, h, FRONT + 2);
  if (micro) {
    bag.box(m.get("#26292d", { rough: 0.25 }), w * 0.06, h * 0.14, FRONT + 2, w * 0.66, h * 0.72, 1);
    bag.box(m.get("#7fb6d6", { glow: 0.7 }), w * 0.82, h * 0.72, FRONT + 2, w * 0.1, 14, 1);
    bag.rod(steel, "y", w * 0.765, h * 0.16, FRONT + 30, h * 0.68, 7);
    return;
  }
  bag.box(steel, 0, h - strip, FRONT, w, strip, 6);
  for (const x of [0.16, 0.84]) bag.rod(m.get("#2b2d30", { rough: 0.4 }), "z", w * x, h - strip / 2, FRONT + 6, 18, 20);
  bag.box(m.get("#a8d4ea", { glow: 0.6 }), w / 2 - 45, h - strip / 2 - 9, FRONT + 6, 90, 18, 1);
  bag.box(m.get("#2a2521", { rough: 0.15 }), w * 0.11, h * 0.12, FRONT + 2, w * 0.78, h * 0.5, 1);
  bag.rod(steel, "x", w * 0.07, h - strip - 42, FRONT + 42, w * 0.86, 9);
  for (const x of [0.12, 0.88]) bag.rod(steel, "z", w * x, h - strip - 42, FRONT, 42, 6);
}

// ── Cabinets ─────────────────────────────────────────────────────────────────

function cabinet(u: Unit, k: Kitchen, m: Materials, ends: Side[], island: boolean): Built {
  const t = unitType(u.type);
  const group = new Group();
  const movers: Mover[] = [];
  const f = frontOf(k, u);
  const face = m.front(f);
  const inside = m.surface(k.style.carcass, 0.6);
  const handle = handleOf(k, u);
  const [L, B] = [-u.w / 2, -u.d / 2];
  const deep = u.d - FRONT - 2;
  const bag = new Bag(u.x);
  const ps = panels(u);
  const open = ps.some((p) => p.kind === "open" || p.kind === "wine");
  const topBoard = t.mount !== "base";

  if (t.layout === "panel" || t.layout === "fill") {
    // A plain sheet: panels stand edge on, fillers sit flush with the doors.
    if (t.layout === "panel") bag.box(face, L, 0, B, u.w, u.h, u.d);
    else bag.box(face, L, 0, u.d / 2 - FRONT, u.w, u.h, FRONT).box(inside, L, 0, B, u.w, u.h, deep);
    return { group: bag.into(group), movers };
  }

  if (t.corner === "L") {
    const shelves = u.shelves ?? (u.h > 800 ? 2 : 1);
    for (const r of footprint(u)) {
      const back = r.y === B;
      const d = r.h - (back ? FRONT : 0);
      const w = r.w - (back ? 0 : FRONT);
      const x = r.x + (back || !u.flip ? 0 : FRONT);
      bag.box(inside, x, 0, r.y, w, SHEET, d);
      if (topBoard) bag.box(inside, x, u.h - SHEET, r.y, w, SHEET, d);
      for (let i = 1; i <= shelves; i++) bag.box(inside, r.x + 20, (u.h * i) / (shelves + 1), r.y + 20, r.w - 50, SHEET, r.h - 50);
    }
    const leg = legOf(u);
    const s = u.flip ? 1 : -1;
    const out = B + leg - FRONT - 2;
    const run = u.w - leg;
    for (const y of [0, u.h - SHEET]) bag.box(face, s < 0 ? L + leg - FRONT : L, y, out, run + FRONT, SHEET + 1, 2).box(face, s < 0 ? L + leg - FRONT - 2 : u.w / 2 - leg + FRONT, y, out, 2, SHEET + 1, u.d - leg + FRONT);
    // A slim post where the two doors meet, so the cabinet doesn't show through the gap.
    bag.box(face, s < 0 ? L + leg - FRONT - 12 : u.w / 2 - leg + FRONT, 2, out - 10, 12, u.h - 4, 12);
    bag.box(inside, L, 0, B, u.w, u.h, 8);
    bag.box(inside, s < 0 ? L : u.w / 2 - 8, 0, B, 8, u.h, u.d);
    bag.box(face, s < 0 ? u.w / 2 - SHEET : L, 0, B, SHEET, u.h, leg - FRONT);
    bag.box(face, s < 0 ? L : u.w / 2 - leg + FRONT, 0, u.d / 2 - SHEET, leg - FRONT, u.h, SHEET);
  } else {
    bag.box(inside, L, 0, B, SHEET, u.h, deep).box(inside, u.w / 2 - SHEET, 0, B, SHEET, u.h, deep);
    bag.box(inside, L + SHEET, 0, B, u.w - SHEET * 2, SHEET, deep).box(open ? face : inside, L + SHEET, SHEET, B, u.w - SHEET * 2, u.h - SHEET, 8);
    if (topBoard) bag.box(inside, L + SHEET, u.h - SHEET, B, u.w - SHEET * 2, SHEET, deep);
    // The front edges take the door colour, so the gaps between doors look right.
    const edge = u.d / 2 - FRONT - 2;
    bag.box(face, L, 0, edge, SHEET, u.h, 2).box(face, u.w / 2 - SHEET, 0, edge, SHEET, u.h, 2).box(face, L, 0, edge, u.w, SHEET, 2).box(face, L, u.h - SHEET, edge, u.w, SHEET, 2);
  }
  // The outsides take the door colour, so ends look finished when a wall is cut away.
  // They stop just short of the edges: two surfaces in the same place flicker.
  if (t.corner !== "L") bag.box(face, L - 0.5, 2, B + 4, 1, u.h - 4, deep - 6).box(face, u.w / 2 - 0.5, 2, B + 4, 1, u.h - 4, deep - 6);
  for (const s of ends) bag.box(face, s === "l" ? L - 2 : u.w / 2 - 16, 0, B, SHEET, u.h, u.d - (t.corner === "L" ? u.d - legOf(u) : 0));
  if (island) bag.box(face, L, -k.heights.plinth, B - 14, u.w, u.h + k.heights.plinth, 14);

  for (const p of ps) {
    const channel = handle.style === "channel" && ["door", "drawer", "pull", "lift"].includes(p.kind) && !u.glass;
    const cut = channel ? 26 : 0;
    const low = p.grip === "bottom" || p.kind === "lift";
    const frame = f.style === "inframe" && !["oven", "micro", "open", "wine", "sink"].includes(p.kind) ? 20 : 0;
    const [w, h] = [p.w - frame * 2, p.h - cut - frame * 2];
    const [px, py] = [p.x + frame, p.y + frame + (low ? cut : 0)];
    // Where the front hangs, and which way it faces.
    const hang = new Group();
    const side = p.side ? legOf(u) : 0;
    if (p.side) {
      hang.rotation.y = u.flip ? -Math.PI / 2 : Math.PI / 2;
      hang.position.set(u.flip ? u.w / 2 - side + FRONT : L + side - FRONT, py, u.flip ? B + side + px : u.d / 2 - px);
    } else hang.position.set(L + px, py, (t.corner === "L" ? B + legOf(u) : u.d / 2) - FRONT);
    const face0 = (t.corner === "L" ? B + legOf(u) : u.d / 2) - FRONT;
    if (!p.side && frame) {
      const x = L + p.x;
      const rail = frame - 2;
      bag.box(face, x, p.y, face0, rail, p.h, FRONT).box(face, x + p.w - rail, p.y, face0, rail, p.h, FRONT).box(face, x + rail, p.y, face0, p.w - rail * 2, rail, FRONT).box(face, x + rail, p.y + p.h - rail, face0, p.w - rail * 2, rail, FRONT);
    }
    if (channel && !p.side) bag.box(m.metal(handle.colour), L + p.x, low ? p.y : p.y + p.h - cut, face0 - 2, p.w, cut, 6);
    const leaf = new Group();
    const pb = new Bag(u.x + p.x);
    const glass = Boolean(u.glass) && (p.kind === "door" || p.kind === "lift");

    if (p.kind === "oven" || p.kind === "micro") {
      ovenFront(pb, m, w, h, p.kind === "micro");
    } else if (p.kind === "sink") {
      // The sink itself fills this space: see worktop().
    } else if (p.kind === "open" || p.kind === "wine") {
      if (p.kind === "wine") {
        const n = Math.max(1, Math.round(w / 100));
        const rows = Math.round(h / 105);
        for (let i = 0; i <= n; i++) pb.box(face, (w / n) * i - 6, 0, -deep + 10, 12, h, deep);
        for (let j = 0; j <= rows; j++) pb.box(face, 0, (h / rows) * j - 6, -deep + 10, w, 12, deep);
        for (let i = 0; i < n; i++) for (let j = 0; j < rows; j++) if ((i * 3 + j * 2) % 5 < 3) pb.rod(m.get("#26382b", { rough: 0.15 }), "z", (w / n) * (i + 0.5), (h / rows) * (j + 0.42), -250, 245, 34, 30, 12);
      } else {
        const n = u.shelves ?? Math.max(1, Math.round(h / 330) - 1);
        for (let i = 1; i <= n; i++) pb.box(face, SHEET - 2, (h * i) / (n + 1), -deep + 10, w - SHEET * 2 + 4, 20, deep - 14);
      }
    } else {
      door(pb, m, f, w, h, glass);
      if (p.kind !== "fill" && handle.style !== "push" && handle.style !== "channel") grip(pb, m, handle, p, w, h);
      if (p.kind === "drawer" || p.kind === "pull") {
        if (p.kind === "drawer") drawerBox(pb, inside, w, h, Math.min(deep - 30, 500));
        else if (u.inside === "bins") {
          const n = w > 430 ? 2 : 1;
          for (let i = 0; i < n; i++) pb.box(m.get("#5b5f63"), w * 0.12 + ((w * 0.76) / n) * i, 60, -460, (w * 0.76) / n - 10, 380, 400);
        } else {
          const wire = m.metal("#b9bbbc");
          const rows = Math.max(2, Math.round(h / 330));
          for (let j = 0; j < rows; j++) {
            const y = 40 + ((h - 80) / rows) * j;
            pb.box(inside, 30, y, -480, w - 60, 10, 470);
            for (const x of [30, w - 36]) pb.box(wire, x, y + 60, -480, 6, 6, 470).box(wire, x, y + 10, -480, 6, 56, 6);
            for (let i = 0; i < 4; i++) pb.rod(m.get(["#b06a4e", "#6a6d4f", "#c19a45", "#45494c"][(i + j) % 4]), "y", w / 2, y + 10, -90 - i * 110, 120, Math.min(32, w / 2 - 45), undefined, 12);
          }
        }
        movers.push({ set: (o) => leaf.position.setZ(o * Math.min(430, deep * 0.8)) });
      } else if (p.kind === "lift") {
        leaf.position.set(0, h, 0);
        movers.push({ set: (o) => void (leaf.rotation.x = -o * 1.75) });
      } else if (p.kind === "door") {
        const r = p.hinge === "r";
        leaf.position.setX(r ? w : 0);
        movers.push({ set: (o) => void (leaf.rotation.y = (r ? 1 : -1) * o * 1.7) });
      }
    }
    const inner = new Group();
    pb.into(inner);
    // Turn about the hinge, or the top edge.
    inner.position.set(p.kind === "door" && p.hinge === "r" ? -w : 0, p.kind === "lift" ? -h : 0, 0);
    leaf.add(inner);
    hang.add(leaf);
    group.add(hang);

    if (p.kind === "door" && !p.side && t.corner !== "L" && !p.hides && (p.hinge === "l" || ps.filter((x) => x.kind === "door" && x.y === p.y).length === 1)) {
      // Shelves and fittings behind the doors, once for a pair.
      const pair = ps.filter((x) => x.kind === "door" && x.y === p.y);
      const wide = pair.reduce((n, x) => n + x.w, 0) + (t.corner === "blind" ? blindOf(u) : 0) - SHEET * 2;
      const x0 = t.corner === "blind" || pair.length > 1 ? L + SHEET : L + p.x + SHEET;
      const n = u.inside === "empty" || u.inside === "drawers" ? 0 : (u.shelves ?? Math.max(1, Math.round(p.h / 380) - 1));
      for (let i = 1; i <= n; i++) bag.box(inside, x0, p.y + (p.h * i) / (n + 1), B + 10, wide, 16, deep - 40);
      if (u.inside === "drawers") for (let i = 0; i < Math.max(2, Math.round(p.h / 230)); i++) bag.box(m.get("#d9d9d6"), x0 + 20, p.y + 30 + i * 220, B + 40, wide - 40, 90, deep - 80);
    }
    if (p.hides) {
      bag.box(m.get("#eef0f1", { rough: 0.3 }), L + p.x + 22, p.y + 8, B + 20, p.w - 44, p.h - 16, deep - 30);
    }
    if (p.kind === "oven" || p.kind === "micro") bag.box(m.get("#2a2c2f"), L + 22, p.y + 4, B + 20, u.w - 44, p.h - 8, deep - 24);
  }
  if (t.appliance === "hood-built") bag.box(m.steel(), L + 30, -14, B + 30, u.w - 60, 16, u.d - 60).box(m.get("#fff3d6", { glow: 1.4 }), -60, -16, 0, 120, 3, 40);
  bag.into(group);
  return { group, movers };
}

// ── Freestanding things ──────────────────────────────────────────────────────

function freestanding(u: Unit, k: Kitchen, m: Materials): Built {
  const t = unitType(u.type);
  const bag = new Bag(u.x);
  const [L, B, F] = [-u.w / 2, -u.d / 2, u.d / 2];
  const body = u.front ? m.front(u.front) : undefined;
  const steel = m.steel();
  const black = m.black();
  const white = m.get("#f1f2f2", { rough: 0.3 });
  const dark = m.get("#2b2d30", { rough: 0.5 });
  switch (u.type) {
    case "range": {
      const c = body ?? m.get("#33373b", { rough: 0.3 });
      bag.box(c, L, 90, B, u.w, u.h - 130, u.d - 25).box(dark, L + 15, 0, B + 20, u.w - 30, 90, u.d - 70).box(steel, L, u.h - 40, B, u.w, 40, u.d - 5);
      const n = u.w >= 1_000 ? 3 : u.w >= 900 ? 2 : 1;
      const ow = (u.w - 20) / n;
      for (let i = 0; i < n; i++) {
        const x = L + 10 + ow * i;
        bag.box(c, x + 5, 120, F - 25, ow - 10, u.h - 300, 24).box(black, x + ow * 0.18, 220, F - 2, ow * 0.64, u.h - 540, 3);
        bag.rod(steel, "x", x + ow * 0.1, u.h - 225, F + 30, ow * 0.8, 9).rod(steel, "z", x + ow * 0.16, u.h - 225, F - 2, 34, 6).rod(steel, "z", x + ow * 0.84, u.h - 225, F - 2, 34, 6);
      }
      const knobs = Math.round(u.w / 130);
      for (let i = 0; i < knobs; i++) bag.rod(steel, "z", L + (u.w * (i + 0.5)) / knobs, u.h - 110, F - 25, 42, 20);
      for (const x of [-1, 0, 1]) for (const z of [-130, 110]) bag.rod(black, "y", x * u.w * 0.3, u.h, z, 14, u.w * 0.06).add(dark, new TorusGeometry(u.w * 0.09, 6, 6, 20), new Matrix4().makeRotationX(Math.PI / 2).setPosition(x * u.w * 0.3, u.h + 22, z));
      bag.box(steel, L, u.h, B, u.w, 60, 14);
      break;
    }
    case "fridge-free":
    case "fridge-us": {
      const c = body ?? steel;
      bag.box(m.get("#55595c", { rough: 0.5 }), L, 40, B, u.w, u.h - 40, u.d - 65).box(dark, L + 10, 0, B + 20, u.w - 20, 40, u.d - 90);
      const us = u.type === "fridge-us";
      const doors: [number, number, number, number, "l" | "r"][] = us ? [[L, 50, u.w * 0.45, u.h - 50, "l"], [L + u.w * 0.45 + 4, 50, u.w * 0.55 - 4, u.h - 50, "r"]] : [[L, 50, u.w, u.h * 0.38, "l"], [L, 50 + u.h * 0.38 + 5, u.w, u.h * 0.62 - 55, "l"]];
      for (const [x, y, w, h, hinge] of doors) {
        bag.box(c, x, y, F - 62, w, h, 62);
        const hx = us ? (hinge === "l" ? x + w - 32 : x + 32) : x + w - 40;
        const [hy, hl] = us ? [u.h * 0.35, 620] : h < u.h * 0.5 ? [y + h - 340, 300] : [y + 40, 380];
        bag.rod(steel, "y", hx, hy, F + 34, hl, 9);
        for (const e of [30, hl - 30]) bag.rod(steel, "z", hx, hy + e, F - 2, 36, 6);
      }
      if (us) bag.box(black, L + u.w * 0.1, u.h * 0.55, F, u.w * 0.22, 330, 3);
      break;
    }
    case "washer":
    case "dryer":
    case "dishwasher": {
      const c = body ?? white;
      bag.box(c, L + 2, 10, B, u.w - 4, u.h - 10, u.d - 10);
      bag.box(m.get("#dfe2e3", { rough: 0.3 }), L + 6, u.h - 115, F - 12, u.w - 12, 108, 8);
      bag.box(black, 40, u.h - 85, F - 5, 120, 44, 3);
      if (u.type === "dishwasher") bag.box(dark, L + 60, u.h - 128, F - 11, u.w - 120, 12, 6);
      else {
        bag.rod(dark, "z", -60, u.h - 62, F - 5, 22, 24);
        bag.rod(black, "z", 0, 400, F - 20, 22, 150, 150, 36);
        bag.add(m.get("#c9ccce", { metal: 0.7, rough: 0.3 }), new TorusGeometry(165, 20, 10, 40), new Matrix4().setPosition(0, 400, F));
      }
      break;
    }
    case "hood": {
      const c = body ?? steel;
      bag.box(c, L, 0, B, u.w, 55, u.d);
      const s = new Shape([[-u.w / 2, 0], [u.w / 2, 0], [140, 190], [-140, 190]].map(([x, y]) => new Vector3(x, y, 0) as never));
      bag.add(c, new ExtrudeGeometry(s, { depth: u.d * 0.56, bevelEnabled: false }), new Matrix4().setPosition(0, 55, B));
      bag.box(c, -130, 240, B, 260, Math.max(20, u.h - 240), 250);
      for (const x of [-0.25, 0.25]) bag.box(m.get("#fff3d6", { glow: 1.6 }), x * u.w - 30, -3, 20, 60, 4, 60);
      bag.box(dark, L + 40, -2, B + 60, u.w - 80, 3, u.d - 200);
      break;
    }
    case "hood-island":
      bag.box(m.get("#f3f3f1", { rough: 0.5 }), L, 0, B, u.w, u.h, u.d).box(dark, L + 60, -4, B + 60, u.w - 120, 5, u.d - 120).box(m.get("#fff3d6", { glow: 1.4 }), L + 60, -6, B + 30, u.w - 120, 3, 14);
      break;
    case "wine-cooler": {
      bag.box(dark, L, 0, B, u.w, u.h, u.d - 60).box(black, L, 0, F - 40, u.w, u.h, 30).box(m.get("#3a2f22", { glow: 0.25 }), L + 35, 50, F - 9, u.w - 70, u.h - 100, 1);
      for (let i = 0; i < 6; i++) bag.box(m.get("#a67f4f"), L + 36, 90 + i * 95, F - 8, u.w - 72, 10, 2);
      bag.rod(steel, "y", u.w / 2 - 22, u.h * 0.3, F + 18, u.h * 0.4, 6);
      break;
    }
    case "shelf":
      bag.box(m.front(u.front ?? k.style.fronts.wall ?? k.style.fronts.base), L, 0, B, u.w, u.h, u.d);
      break;
    case "stool": {
      const leg = m.metal(k.style.handle.colour);
      bag.rod(m.get("#4a3f36", { rough: 0.8 }), "y", 0, u.h - 45, 0, 45, 175, 185, 32);
      for (const [x, z] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) bag.add(leg, new TubeGeometry(new CatmullRomCurve3([new Vector3(x * 165, 0, z * 165), new Vector3(x * 105, u.h - 45, z * 105)]), 1, 10, 8));
      bag.add(leg, new TorusGeometry(195, 7, 8, 32), new Matrix4().makeRotationX(Math.PI / 2).setPosition(0, 230, 0));
      break;
    }
    default:
      if (t.bare && u.type !== "worktop-gap") bag.box(white, L, 0, B, u.w, u.h, u.d);
  }
  return { group: bag.into(new Group()), movers: [] };
}

export function buildUnit(u: Unit, k: Kitchen, m: Materials, ends: Side[], back: boolean): Built {
  return unitType(u.type).bare ? freestanding(u, k, m) : cabinet(u, k, m, ends, back);
}

// ── Worktop, sink, tap and hob ───────────────────────────────────────────────

/** From the underside of the worktop up. */
export function buildTop(u: Unit, k: Kitchen, m: Materials, rects: Rect[], shift: number): Group {
  const bag = new Bag(shift);
  const w = worktopOf(k, u);
  const mat = m.surface(w, w.kind === "Solid wood" || w.kind === "Laminate" ? 0.55 : 0.22);
  const holes = bowls(u);
  const steel = m.steel();
  const belfast = u.top === "sink-belfast";
  for (const r of rects) {
    if (!holes.length) {
      bag.box(mat, r.x, 0, r.y, r.w, w.t, r.h);
      continue;
    }
    if (belfast) {
      // The sink runs right to the front, so the worktop goes round three sides of it.
      const b = holes[0];
      const back = b.y - b.d / 2;
      bag.box(mat, r.x, 0, r.y, r.w, w.t, back - r.y).box(mat, r.x, 0, back, b.x - b.w / 2 - r.x, w.t, r.y + r.h - back).box(mat, b.x + b.w / 2, 0, back, r.x + r.w - b.x - b.w / 2, w.t, r.y + r.h - back);
      continue;
    }
    const s = new Shape();
    s.moveTo(r.x, -r.y).lineTo(r.x + r.w, -r.y).lineTo(r.x + r.w, -(r.y + r.h)).lineTo(r.x, -(r.y + r.h)).closePath();
    for (const b of holes) {
      const c = 30;
      const [x0, x1, y0, y1] = [b.x - b.w / 2, b.x + b.w / 2, -(b.y + b.d / 2), -(b.y - b.d / 2)];
      const p = new Path();
      p.moveTo(x0 + c, y0).lineTo(x1 - c, y0).quadraticCurveTo(x1, y0, x1, y0 + c).lineTo(x1, y1 - c).quadraticCurveTo(x1, y1, x1 - c, y1).lineTo(x0 + c, y1).quadraticCurveTo(x0, y1, x0, y1 - c).lineTo(x0, y0 + c).quadraticCurveTo(x0, y0, x0 + c, y0);
      s.holes.push(p);
    }
    bag.add(mat, new ExtrudeGeometry(s, { depth: w.t, bevelEnabled: false, curveSegments: 6 }), new Matrix4().makeRotationX(-Math.PI / 2));
  }
  for (const b of holes) {
    const wall = belfast ? 24 : 3;
    const deep = belfast ? 225 : 190;
    const c = belfast ? m.get("#f6f6f3", { rough: 0.12 }) : steel;
    const [x, z] = [b.x - b.w / 2, b.y - b.d / 2];
    const top = belfast ? w.t - 6 : 0;
    const front = belfast ? u.d / 2 + 14 - z : b.d;
    bag.box(c, x, top - deep, z, b.w, belfast ? 30 : 3, front).box(c, x, top - deep, z, wall, deep, front).box(c, x + b.w - wall, top - deep, z, wall, deep, front).box(c, x, top - deep, z, b.w, deep, wall).box(c, x, top - deep, z + front - wall, b.w, deep, wall);
    bag.rod(m.get("#8f9496", { metal: 0.9, rough: 0.3 }), "y", b.x, top - deep + (belfast ? 30 : 3), b.y, 3, 40);
  }
  if (u.top === "sink-drainer") for (let i = 0; i < 8; i++) bag.box(steel, u.w * 0.08 + i * u.w * 0.045, w.t, -170, 10, 2, 340);
  if (u.top?.startsWith("sink") && u.tap) tap(bag, m, u, handleOf(k, u).colour, w.t);
  if (u.top?.startsWith("hob")) hob(bag, m, u, w.t);
  return bag.into(new Group());
}

function tap(bag: Bag, m: Materials, u: Unit, hex: string, y: number) {
  const mat = m.metal(hex);
  const z = -u.d / 2 + 62;
  const tube = (pts: [number, number, number][], r: number) => bag.add(mat, new TubeGeometry(new CatmullRomCurve3(pts.map(([a, b, c]) => new Vector3(a, y + b, z + c))), 28, r, 12));
  if (u.tap === "square") {
    bag.box(mat, -12, y, z - 12, 24, 300, 24).box(mat, -12, y + 276, z - 12, 24, 24, 215).box(mat, -10, y + 246, z + 180, 20, 30, 20).box(mat, 12, y + 60, z - 7, 60, 14, 14);
    return;
  }
  if (u.tap === "bridge") {
    bag.rod(mat, "x", -85, y + 70, z, 170, 11);
    for (const s of [-85, 85]) bag.rod(mat, "y", s, y, z, 90, 12).rod(mat, "x", s - 26, y + 100, z, 52, 6).rod(mat, "z", s, y + 100, z - 26, 52, 6);
    tube([[0, 70, 0], [0, 250, 0], [0, 330, 45], [0, 335, 110], [0, 260, 165], [0, 225, 168]], 11);
    return;
  }
  bag.rod(mat, "y", 0, y, z, 55, 24, 20).rod(mat, "x", 18, y + 40, z, 62, 6);
  tube([[0, 40, 0], [0, 260, 0], [0, 350, 35], [0, 380, 95], [0, 340, 165], [0, 265, 180]], u.tap === "spray" ? 11 : 13);
  if (u.tap === "spray") bag.rod(m.get("#2b2d30"), "y", 0, y + 215, z + 180, 80, 19, 15);
  if (u.tap === "boiling") bag.rod(mat, "x", -78, y + 62, z, 62, 8).ball(m.get("#b3322b"), -80, y + 62, z, 11);
}

function hob(bag: Bag, m: Materials, u: Unit, y: number) {
  const w = hobWidth(u);
  const gas = u.top!.startsWith("hob-gas");
  bag.box(gas ? m.steel() : m.black(), -w / 2, y, -250, w, 7, 500);
  for (const r of rings(u)) {
    if (gas) {
      bag.rod(m.get("#232527"), "y", r.x, y + 7, r.y, 16, r.r * 0.55).rod(m.get("#4b4e51"), "y", r.x, y + 23, r.y, 5, r.r * 0.42);
      for (const a of [0, Math.PI / 2]) bag.add(m.get("#1d1f21"), new ExtrudeGeometry(new Shape([[-r.r - 30, 0], [r.r + 30, 0], [r.r + 30, 9], [-r.r - 30, 9]].map(([a1, b]) => new Vector3(a1, b, 0) as never)), { depth: 9, bevelEnabled: false }), new Matrix4().makeRotationY(a).setPosition(r.x, y + 34, r.y));
    } else bag.add(m.get("#8a8f94", { rough: 0.4 }), new TorusGeometry(r.r, 1.5, 4, 40), new Matrix4().makeRotationX(Math.PI / 2).setPosition(r.x, y + 7, r.y));
  }
  if (u.top === "hob-venting") bag.box(m.get("#2b2d30"), -45, y + 7, -130, 90, 4, 260);
  if (gas) for (let i = 0; i < 4; i++) bag.rod(m.get("#232527"), "y", -90 + i * 60, y + 7, 225, 20, 15);
}
