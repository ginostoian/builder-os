/** Ready-made plans to start from. Sizes are inside the walls, as you'd measure them. */
import { nameRoom, newItem, placeItem, placeOpening, addWall, addRoom } from "./edit";
import { inside, type Pt } from "./geometry";
import { emptyPlan, type PlanDoc } from "./plan";
import { findRooms } from "./rooms";

export type Starter = { id: string; name: string; description: string; build: () => PlanDoc };

const OUT = 300;
const IN = 100;

/** A small builder, so a template reads like a list of what's in it. */
class Draft {
  doc = emptyPlan();
  /** Outer walls around a space `w` by `h` inside. Its inside corner is 0,0. */
  shell(w: number, h: number, t = OUT) {
    this.doc = addRoom(this.doc, { x: -t / 2, y: -t / 2 }, { x: w + t / 2, y: h + t / 2 }, t);
    return this;
  }
  wall(ax: number, ay: number, bx: number, by: number, t = IN) {
    this.doc = addWall(this.doc, { x: ax, y: ay }, { x: bx, y: by }, t);
    return this;
  }
  /** A door or window in the nearest wall, opening towards the point's side. */
  open(type: string, x: number, y: number, w?: number, flip = false) {
    const o = placeOpening(this.doc, type, { x, y }, 400);
    if (!o) throw new Error(`No wall for ${type} at ${x},${y}`);
    this.doc = { ...this.doc, openings: [...this.doc.openings, { ...o, w: w ?? o.w, flip }] };
    return this;
  }
  /** An item, against the nearest wall if it belongs there. */
  put(type: string, x: number, y: number, size: Partial<{ w: number; d: number; r: number }> = {}) {
    const item = placeItem(this.doc, { ...newItem(type), ...size }, { x, y }, 260);
    this.doc = { ...this.doc, items: [...this.doc.items, size.r === undefined ? item : { ...item, r: size.r, x, y }] };
    return this;
  }
  name(x: number, y: number, text: string) {
    const at: Pt = { x, y };
    const room = findRooms(this.doc).find((r) => inside(at, r.outline));
    if (!room) throw new Error(`No room at ${x},${y}`);
    this.doc = nameRoom(this.doc, { ...room, centre: at }, text);
    return this;
  }
}

export const STARTERS: Starter[] = [
  {
    id: "bathroom",
    name: "Family bathroom",
    description: "2.4 × 2.1 m with bath, basin and toilet",
    build: () => new Draft().shell(2400, 2100, 200).open("window", 1500, -100, 900).open("door", 500, 2150, 762).put("bath", 850, 350).put("toilet", 2070, 900).put("vanity", 2170, 1650, { w: 600 }).put("towel-rail", 50, 1300).name(1250, 1250, "Bathroom").doc,
  },
  {
    id: "ensuite",
    name: "En-suite shower room",
    description: "2.2 × 1.5 m with shower, basin and toilet",
    build: () => new Draft().shell(2200, 1500, 100).open("door-pocket", 1500, 1550, 762).put("shower", 450, 450, { w: 900, d: 900 }).put("toilet", 1300, 330).put("basin", 1880, 220).name(1550, 1080, "En-suite").doc,
  },
  {
    id: "kitchen",
    name: "Galley kitchen",
    description: "4.2 × 2.6 m with units down both sides",
    build: () => new Draft().shell(4200, 2600, 200).open("window", 2100, -100, 1500).open("door", 4250, 1300, 838)
      .put("fridge", 300, 325).put("unit", 900, 300).put("sink", 1700, 300, { w: 1000 }).put("dishwasher", 2500, 300).put("washer", 3100, 300)
      .put("unit-tall", 300, 2300).put("unit", 900, 2300).put("hob", 1500, 2300).put("unit-drawers", 2100, 2300).put("unit", 2700, 2300)
      .name(1900, 1300, "Kitchen").doc,
  },
  {
    id: "kitchen-diner",
    name: "Kitchen extension",
    description: "6 × 4.5 m kitchen-diner with island and bifolds",
    build: () => new Draft().shell(6000, 4500).open("door-bifold", 3700, 4650, 3600).open("door", 5300, -100, 838).open("window", -150, 2900, 1200)
      .put("unit-tall", 300, 300).put("fridge", 900, 325).put("unit", 1500, 300).put("hob", 2100, 300).put("unit", 2700, 300).put("unit-drawers", 3300, 300)
      .put("sink", 300, 2000).put("dishwasher", 300, 2800).put("island", 2500, 1750, { r: 0, w: 2200, d: 900 }).put("table-6", 4300, 3100, { r: 0 }).put("rooflight", 1500, 3500, { r: 0 })
      .name(4700, 1700, "Kitchen-diner").doc,
  },
  {
    id: "loft",
    name: "Loft bedroom with en-suite",
    description: "5.4 × 4.4 m dormer loft with stairs",
    build: () => new Draft().shell(5400, 4400, 200).wall(3500, 2650, 5500, 2650).wall(3500, 2650, 3500, 4500).wall(-100, 3300, 2200, 3300).wall(2200, 3300, 2200, 4500).open("window-double", 2400, -100).open("window", 5500, 3500, 600)
      .open("door", 3550, 3150, 686).open("door", 1700, 3250, 762, true).put("bed-king", 1500, 1050).put("bedside", 480, 200).put("bedside", 2520, 200).put("wardrobe", 5100, 1100, { w: 1800 })
      .put("stairs", 1100, 3870, { r: 270, w: 860, d: 2000 }).put("shower", 4950, 4000, { w: 800, d: 800 }).put("toilet", 4950, 3020).put("basin", 4100, 4200)
      .name(3700, 1900, "Bedroom").name(4200, 3400, "En-suite").name(1100, 3870, "Stairs").doc,
  },
  {
    id: "terrace",
    name: "Terraced house, ground floor",
    description: "Hall, living room, dining room and kitchen",
    build: () => new Draft().shell(4900, 9200).wall(1150, -150, 1150, 7000).wall(1150, 3850, 5050, 3850).wall(-150, 7000, 5050, 7000).open("door-front", 520, -50, 838).open("window-bay", 3050, -50, 2200)
      .open("door", 1250, 3100, 762).open("door", 1250, 6300, 762).open("door", 600, 7100, 762).open("window", 5000, 5400, 1200).open("door-double", 3800, 9300, 1500).open("window", 1500, 9400, 1200)
      .put("stairs", 700, 4600, { r: 0, w: 800, d: 2900 }).put("sofa-3", 3000, 3300).put("chimney", 4650, 1900).put("armchair", 1750, 1300).put("table-6", 3000, 5400, { r: 0 })
      .put("sink", 300, 8300, { w: 1000 }).put("unit", 1500, 8900).put("hob", 2100, 8900).put("fridge", 4575, 7400).put("unit-tall", 4600, 8000)
      .name(560, 1500, "Hall").name(2800, 1900, "Living room").name(3900, 6500, "Dining room").name(2600, 7900, "Kitchen").doc,
  },
  {
    id: "flat",
    name: "One-bedroom flat",
    description: "About 45 m²: open-plan living, bedroom and bathroom",
    build: () => new Draft().shell(8000, 5800, 250).wall(4700, -125, 4700, 5925).wall(4700, 3500, 8125, 3500).wall(6100, 3500, 6100, 5925).open("door-front", 5400, 5850).open("window-double", 1300, -100).open("window", 3500, -100).open("window-double", 6400, -100)
      .open("door", 4600, 4600, 762).open("door", 5500, 3400, 762).open("door", 6200, 4900, 686).put("sofa-3", 450, 1800).put("tv", 4500, 1800, { w: 1400 }).put("coffee-table", 1700, 1800, { r: 90 }).put("table-4", 1700, 3700, { r: 0, w: 1200, d: 1320 })
      .put("unit-tall", 300, 5500).put("sink", 1100, 5500).put("hob", 1900, 5500).put("unit", 2500, 5500).put("fridge", 3100, 5475)
      .put("bed-double", 7000, 1700).put("wardrobe", 5000, 1300, { w: 1500 }).put("bath", 7650, 4850, { w: 1700 }).put("toilet", 6650, 3880).put("basin", 6700, 5580)
      .name(2700, 2700, "Living and kitchen").name(6000, 2500, "Bedroom").name(6680, 4480, "Bathroom").name(5350, 4500, "Hall").doc,
  },
];

export const starter = (id: string) => STARTERS.find((s) => s.id === id);
