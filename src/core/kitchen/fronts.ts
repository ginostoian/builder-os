/**
 * How the front of a unit is split into doors, drawers and appliances. The wall views, the 3D view and the parts list
 * all use these same rectangles, so what you see is what gets counted.
 */
import { unitType } from "./catalogue";
import type { Unit } from "./model";

export const LAYOUTS = {
  doors: "Doors",
  "door-one": "One door",
  "drawer-doors": "Drawer over doors",
  "drawers-2": "Two deep drawers",
  "drawers-3": "Three drawers",
  "drawers-4": "Four drawers",
  "drawers-5": "Five drawers",
  pullout: "Pull-out front",
  open: "Open shelves",
  wine: "Wine rack",
  lift: "Lift-up door",
  micro: "Microwave below a door",
  belfast: "Doors below the sink",
  corner: "Corner doors",
  "oven-under": "Oven",
  "tall-doors": "Doors, top and bottom",
  "tall-door-drawers": "Doors over drawers",
  "tall-pullout": "Pull-out fronts",
  "tall-oven": "Oven with cupboards",
  "tall-oven-micro": "Oven and microwave",
  "tall-fridge": "Fridge over freezer",
  fill: "Plain panel",
  panel: "End panel",
} as const;
export type LayoutId = keyof typeof LAYOUTS;

export type PanelKind = "door" | "drawer" | "pull" | "lift" | "fill" | "open" | "wine" | "oven" | "micro" | "sink";
/** One rectangle of the front. x from the unit's left as you look at it, y up from its bottom. */
export type Panel = {
  kind: PanelKind;
  x: number;
  y: number;
  w: number;
  h: number;
  /** The side the hinges are on. */
  hinge?: "l" | "r";
  /** Where the handle goes: along the top of base doors, along the bottom of wall doors. */
  grip: "top" | "bottom" | "middle";
  /** Faces sideways, into an L-shaped corner. */
  side?: boolean;
  /** An appliance stands behind it. */
  hides?: string;
};

/** Gap round each front. */
export const GAP = 3;
const DRAWER_TOP = 140;
/** Width of an L-shaped corner unit's legs: the depth of the units it joins. */
export const legOf = (u: Pick<Unit, "type">) => (unitType(u.type).mount === "wall" ? 320 : 580);
/** How much of a blind corner unit runs behind the next run, with the corner post. */
export const blindOf = (u: Pick<Unit, "type" | "w">) => Math.min(u.w - 200, unitType(u.type).mount === "wall" ? 350 : 620);

type Row = { kind: PanelKind | "doors"; h: number; grip?: Panel["grip"]; hides?: string };

/** `h: 0` shares what's left. Rows run from the top down. */
function rowsFor(layout: string, h: number, mount: string, hides?: string): Row[] {
  const grip = mount === "wall" ? "bottom" : "top";
  const each = (n: number): Row[] => Array.from({ length: n }, () => ({ kind: "drawer", h: 0 }));
  // Tall units: the lower door lines up with the base units beside it.
  const low = Math.min(720, Math.round(h * 0.45));
  switch (layout as LayoutId) {
    case "door-one":
      return [{ kind: "door", h: 0, grip: "top", hides }];
    case "drawer-doors":
      return [{ kind: "drawer", h: DRAWER_TOP }, { kind: "doors", h: 0, grip: "top" }];
    case "drawers-2":
      return each(2);
    case "drawers-3":
      return [{ kind: "drawer", h: DRAWER_TOP }, ...each(2)];
    case "drawers-4":
      return each(4);
    case "drawers-5":
      return each(5);
    case "pullout":
      return [{ kind: "pull", h: 0 }];
    case "open":
      return [{ kind: "open", h: 0 }];
    case "wine":
      return [{ kind: "wine", h: 0 }];
    case "lift":
      return [{ kind: "lift", h: 0, grip: "bottom" }];
    case "micro":
      return [{ kind: "doors", h: 0, grip: "bottom" }, { kind: "micro", h: 380 }];
    case "belfast":
      return [{ kind: "sink", h: 225 }, { kind: "doors", h: 0, grip: "top" }];
    case "oven-under":
      return [{ kind: "oven", h: 595 }, { kind: "fill", h: 0 }];
    case "tall-doors":
      return h < 1_400 ? [{ kind: "doors", h: 0, grip: "middle" }] : [{ kind: "doors", h: 0, grip: "bottom" }, { kind: "doors", h: low, grip: "top" }];
    case "tall-door-drawers":
      return [{ kind: "doors", h: 0, grip: "bottom" }, ...Array.from({ length: 3 }, (): Row => ({ kind: "drawer", h: low / 3 }))];
    case "tall-pullout":
      return [{ kind: "pull", h: 0, grip: "bottom" }, { kind: "pull", h: low, grip: "top" }];
    case "tall-oven":
      return h < 1_400
        ? [{ kind: "oven", h: 595 }, { kind: "drawer", h: 0 }, { kind: "drawer", h: 0 }]
        : [{ kind: "doors", h: 0, grip: "bottom" }, { kind: "oven", h: 595 }, { kind: "drawer", h: low / 2 }, { kind: "drawer", h: low / 2 }];
    case "tall-oven-micro":
      return [{ kind: "doors", h: 0, grip: "bottom" }, { kind: "micro", h: 450 }, { kind: "oven", h: 595 }, { kind: "drawer", h: low / 2 }, { kind: "drawer", h: low / 2 }].map((r) => (h < 2_100 && r.kind === "drawer" ? { ...r, h: 250 } : r)) as Row[];
    case "tall-fridge":
      return [{ kind: "door", h: 0, grip: "bottom", hides }, { kind: "door", h: low, grip: "top", hides: "freezer" }];
    case "fill":
    case "panel":
      return [{ kind: "fill", h: 0 }];
    default:
      return [{ kind: "doors", h: 0, grip: mount === "tall" ? "middle" : grip }];
  }
}

/** The unit's front, as rectangles. Empty for things with no doors of their own. */
export function panels(u: Unit): Panel[] {
  const t = unitType(u.type);
  if (t.bare || t.layout === "panel") return [];
  const layout = u.layout && t.layouts?.includes(u.layout as LayoutId) ? u.layout : (t.layout ?? "fill");
  const hinge = u.flip ? "r" : "l";
  const wall = t.mount === "wall";
  if (layout === "corner") {
    // Two doors that meet in the corner. The plain one is on the long back; the other looks along it.
    const leg = legOf(u);
    const grip = wall ? "bottom" : "top";
    const w = u.w - leg;
    return [
      { kind: "door", x: u.flip ? GAP : leg + GAP, y: GAP, w: w - GAP * 2, h: u.h - GAP * 2, hinge: u.flip ? "l" : "r", grip },
      { kind: "door", x: GAP, y: GAP, w: u.d - leg - GAP * 2, h: u.h - GAP * 2, hinge: u.flip ? "r" : "l", grip, side: true },
    ];
  }
  const blind = t.corner === "blind" ? blindOf(u) : 0;
  // The blind end is on the left, or on the right when flipped.
  const x0 = blind && !u.flip ? blind : 0;
  const w = u.w - blind;
  const rows = rowsFor(layout, u.h, t.mount, t.appliance);
  const spare = Math.max(0, u.h - rows.reduce((n, r) => n + r.h, 0)) / Math.max(1, rows.filter((r) => r.h === 0).length);
  const out: Panel[] = [];
  let top = u.h;
  for (const r of rows) {
    const h = r.h || spare;
    const box = { y: Math.round(top - h) + GAP / 2, h: Math.round(h) - GAP, grip: r.grip ?? "top", ...(r.hides && { hides: r.hides }) };
    top -= h;
    if (r.kind === "doors" && w > 600) {
      out.push({ kind: "door", x: x0 + GAP / 2, w: w / 2 - GAP, hinge: "l", ...box }, { kind: "door", x: x0 + w / 2 + GAP / 2, w: w / 2 - GAP, hinge: "r", ...box });
    } else {
      const kind = r.kind === "doors" ? "door" : r.kind;
      out.push({ kind, x: x0 + GAP / 2, w: w - GAP, ...(kind === "door" && { hinge }), ...box });
    }
  }
  if (blind) out.push({ kind: "fill", x: u.flip ? w : blind - 50, y: GAP / 2, w: 50, h: u.h - GAP, grip: "top" });
  return out;
}

/** The fronts someone has to order: doors, drawer fronts and plain panels. */
export const ORDERED: PanelKind[] = ["door", "drawer", "pull", "lift", "fill"];
