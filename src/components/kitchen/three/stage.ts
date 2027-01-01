/**
 * The 3D view itself: camera, light, and keeping the scene in step with the plan. It only draws when something has
 * changed, so it doesn't drain a phone. Nothing in here knows about React.
 */
import {
  ACESFilmicToneMapping, AmbientLight, BoxGeometry, Color, DirectionalLight, EdgesGeometry, Group, LineBasicMaterial, LineSegments, Mesh, PCFShadowMap, PerspectiveCamera, Plane, PMREMGenerator,
  PointLight, Raycaster, Scene, ShadowMaterial, PlaneGeometry, Vector2, Vector3, WebGLRenderer, type Object3D,
} from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import { RoomEnvironment } from "three/addons/environments/RoomEnvironment.js";
import { add, boxOf, mul, rotate, type Pt } from "@/core/floorplan/geometry";
import type { PlanDoc } from "@/core/floorplan/plan";
import { findRooms, type Room } from "@/core/floorplan/rooms";
import { unitType } from "@/core/kitchen/catalogue";
import type { Kitchen, Unit } from "@/core/kitchen/model";
import { kitchenRoom } from "@/core/kitchen/parts";
import { kitchenOf } from "@/core/kitchen/place";
import { bottomOf, edgeBehind, edgesOf, spanOf, turnOf, worktopBottom, type Edge } from "@/core/kitchen/space";
import { endPanels, frontOf, handleOf, hasWorktop, showsBack, splashPieces, topRects, worktopOf } from "@/core/kitchen/tops";
import { Bag } from "./bag";
import { Materials } from "./materials";
import { buildFloor, buildItem, buildWall } from "./room";
import { buildTop, buildUnit, type Mover } from "./units";

const MM = 0.001;
const BRAND = "#4f6bed";

type Made = { key: string; group: Group; movers: Mover[]; open: number; edge: Edge | null };
export type StageEvents = {
  onPick?: (id: string | null) => void;
  /** Dragging a unit: where its middle would be on the floor. `done` on release. */
  onDrag?: (id: string, to: Pt) => void;
  /** Let go of after dragging. `cancelled` when the browser took over, so it should go back. */
  onDrop?: (cancelled: boolean) => void;
  onDouble?: (id: string) => void;
};
export type View = { id: string; label: string; from: Vector3; to: Vector3; fov: number; inside: boolean };

export class KitchenStage {
  private renderer: WebGLRenderer;
  private scene = new Scene();
  private camera = new PerspectiveCamera(42, 1, 0.15, 90);
  private controls: OrbitControls;
  private root = new Group();
  private walls = new Group();
  private fixed = new Group();
  private units = new Group();
  private extras = new Group();
  private lights = new Group();
  private frame: LineSegments;
  /** Red boxes round anything that won't fit. */
  private alarms = new Group();
  private wrong: string[] = [];
  private red = new LineBasicMaterial({ color: "#d32f2f", depthTest: false });
  private sun = new DirectionalLight("#fff4e4", 1.9);
  private materials: Materials;
  private made = new Map<string, Made>();
  private wallsKey = "";
  private wanted = false;
  private gone = false;
  private doc: PlanDoc | null = null;
  private kitchen: Kitchen | null = null;
  private room: Room | null = null;
  private openAll = false;
  private openIds = new Set<string>();
  private selected: string | null = null;
  private ground!: Object3D;
  private down: { id: string | null; x: number; y: number; grab: Pt; plane: Plane; dragging: boolean; can: boolean } | null = null;
  private inside = false;

  constructor(private host: HTMLElement, private on: StageEvents = {}) {
    this.renderer = new WebGLRenderer({ antialias: true, powerPreference: "high-performance" });
    const r = this.renderer;
    r.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    r.toneMapping = ACESFilmicToneMapping;
    r.toneMappingExposure = 1.02;
    r.shadowMap.enabled = true;
    r.shadowMap.type = PCFShadowMap;
    r.shadowMap.autoUpdate = false;
    r.domElement.style.cssText = "display:block;width:100%;height:100%;touch-action:none;outline:none";
    host.appendChild(r.domElement);
    this.materials = new Materials(() => this.draw(), Math.min(8, r.capabilities.getMaxAnisotropy()));

    const pmrem = new PMREMGenerator(r);
    const env = new RoomEnvironment();
    this.scene.environment = pmrem.fromScene(env, 0.04).texture;
    this.scene.environmentIntensity = 0.42;
    env.dispose();
    pmrem.dispose();
    this.scene.background = new Color("#e9ecee");
    this.sun.castShadow = true;
    this.sun.shadow.mapSize.set(2_048, 2_048);
    this.sun.shadow.bias = -0.0004;
    this.sun.shadow.normalBias = 0.02;
    this.sun.shadow.radius = 5;
    this.scene.add(this.sun, this.sun.target, new AmbientLight("#ffffff", 0.3));
    const ground = new Mesh(new PlaneGeometry(200, 200), new ShadowMaterial({ opacity: 0.1 }));
    ground.rotation.x = -Math.PI / 2;
    ground.position.y = -0.005;
    ground.receiveShadow = true;
    this.root.scale.setScalar(MM);
    this.root.add(this.walls, this.fixed, this.units, this.extras, this.lights);
    this.frame = new LineSegments(new EdgesGeometry(new BoxGeometry(1, 1, 1)), new LineBasicMaterial({ color: BRAND, depthTest: false }));
    this.frame.visible = false;
    this.frame.renderOrder = 10;
    this.root.add(this.frame, this.alarms);
    this.ground = ground;
    this.scene.add(ground, this.root);

    this.controls = new OrbitControls(this.camera, r.domElement);
    Object.assign(this.controls, { enableDamping: false, maxPolarAngle: Math.PI / 2 - 0.02, minDistance: 0.4, maxDistance: 25, zoomToCursor: true });
    this.controls.addEventListener("change", this.draw);
    const el = r.domElement;
    el.addEventListener("pointerdown", this.pointerDown);
    el.addEventListener("pointermove", this.pointerMove);
    el.addEventListener("pointerup", this.pointerUp);
    el.addEventListener("pointercancel", this.pointerUp);
    el.addEventListener("dblclick", this.double);
    this.resizer = new ResizeObserver(() => this.resize());
    this.resizer.observe(host);
    this.resize();
  }
  private resizer: ResizeObserver;

  dispose() {
    this.gone = true;
    this.resizer.disconnect();
    this.controls.dispose();
    this.scene.traverse((o) => (o as Mesh).geometry?.dispose());
    this.scene.environment?.dispose();
    this.materials.dispose();
    this.renderer.dispose();
    this.renderer.domElement.remove();
  }

  // ── Drawing ───────────────────────────────────────────────────────────────
  draw = () => {
    if (this.wanted || this.gone) return;
    this.wanted = true;
    requestAnimationFrame(() => {
      this.wanted = false;
      if (!this.gone) this.render();
    });
  };
  private render() {
    this.cutaway(this.camera.position);
    const moving = this.ease();
    this.renderer.render(this.scene, this.camera);
    if (moving) this.draw();
  }
  private resize() {
    const { clientWidth: w, clientHeight: h } = this.host;
    if (!w || !h) return;
    this.renderer.setSize(w, h, false);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.draw();
  }
  /** Doors and drawers glide open and shut. */
  private ease(now = false): boolean {
    let moving = false;
    for (const [id, m] of this.made) {
      const want = this.openAll !== this.openIds.has(id) ? 1 : 0;
      if (m.open === want) continue;
      const next = now || Math.abs(want - m.open) < 0.01 ? want : m.open + (want - m.open) * 0.16;
      m.open = next;
      for (const x of m.movers) x.set(next);
      moving ||= next !== want;
      this.renderer.shadowMap.needsUpdate = true;
    }
    return moving;
  }
  /** Walls between you and the room are left out, with anything hanging on them. */
  private cutaway(eye: Vector3) {
    const c = this.room?.centre;
    const p = { x: eye.x / MM, y: eye.z / MM };
    for (const w of this.walls.children) {
      const { ax, ay, nx, ny } = w.userData as { ax: number; ay: number; nx: number; ny: number };
      const side = (q: Pt) => (q.x - ax) * nx + (q.y - ay) * ny;
      w.visible = this.inside || !c || side(p) * side(c) > 0 || Math.abs(side(c)) < 1;
    }
    for (const u of this.kitchen?.units ?? []) {
      const m = this.made.get(u.id);
      if (!m) continue;
      const hung = unitType(u.type).mount === "wall";
      m.group.visible = this.inside || !hung || !m.edge || (p.x - m.edge.a.x) * m.edge.n.x + (p.y - m.edge.a.y) * m.edge.n.y > 0;
    }
    for (const s of this.extras.children) {
      const e = s.userData.edge as Edge;
      s.visible = this.inside || (p.x - e.a.x) * e.n.x + (p.y - e.a.y) * e.n.y > 0;
    }
  }

  // ── Keeping up with the plan ──────────────────────────────────────────────
  setDoc(doc: PlanDoc) {
    const first = !this.doc;
    this.doc = doc;
    const k = kitchenOf(doc);
    this.kitchen = k;
    const m = this.materials;
    const rooms = findRooms(doc);
    this.room = kitchenRoom(doc, k, rooms) ?? null;
    const edges = edgesOf(doc, rooms);

    const wallsKey = JSON.stringify([doc.walls, doc.openings, doc.items, doc.settings, k.style.walls, k.style.floor, this.room?.centre]);
    if (wallsKey !== this.wallsKey) {
      this.wallsKey = wallsKey;
      clear(this.walls);
      clear(this.fixed);
      for (const w of doc.walls.filter((x) => x.kind !== "remove")) {
        const g = buildWall(doc, w, k, m);
        g.userData = { ax: w.a.x, ay: w.a.y, nx: -(w.b.y - w.a.y), ny: w.b.x - w.a.x };
        this.walls.add(g);
      }
      this.fixed.add(buildFloor(rooms, this.room, k, m));
      for (const i of doc.items) {
        const g = buildItem(i, m);
        if (g) this.fixed.add(g);
      }
      this.aimSun();
    }

    const here = new Set(k.units.map((u) => u.id));
    for (const [id, x] of this.made) {
      if (here.has(id)) continue;
      clear(x.group);
      x.group.removeFromParent();
      this.made.delete(id);
    }
    for (const u of k.units) this.place(u, k, edges);

    clear(this.extras);
    const splash = k.style.splash;
    if (splash.kind !== "none") {
      const mat = m.surface(splash.kind === "upstand" ? k.style.worktop : (splash.surface ?? k.style.worktop), 0.22);
      for (const p of splashPieces(doc, k, edges)) {
        const thick = splash.kind === "upstand" ? k.style.worktop.t : 8;
        const g = new Bag().box(mat, p.s, p.z, 0, p.w, p.h, thick).into(new Group());
        g.position.set(p.edge.a.x, 0, p.edge.a.y);
        g.rotation.y = -Math.atan2(p.edge.dir.y, p.edge.dir.x);
        g.userData.edge = p.edge;
        this.extras.add(g);
      }
    }
    this.lightUp(k, edges);
    this.outline();
    this.renderer.shadowMap.needsUpdate = true;
    if (first) this.look(this.views()[0]);
    this.draw();
  }

  private place(u: Unit, k: Kitchen, edges: Edge[]) {
    const doc = this.doc!;
    const t = unitType(u.type);
    const ends = endPanels(doc, k, u, edges);
    const back = showsBack(u, edges, k);
    const rects = topRects(doc, k, u, edges);
    const legs = t.mount === "base" || t.mount === "tall";
    const key = JSON.stringify([{ ...u, x: 0, y: 0, r: 0, z: 0, note: 0 }, frontOf(k, u), handleOf(k, u), worktopOf(k, u), k.style.carcass, k.style.plinth, k.heights.plinth, ends, back, rects, u.type === "shelf" && k.style.fronts]);
    let made = this.made.get(u.id);
    if (made?.key !== key) {
      const open = made?.open ?? 0;
      if (made) {
        clear(made.group);
        made.group.removeFromParent();
      }
      const group = new Group();
      const built = buildUnit(u, k, this.materials, ends, back);
      built.group.name = "body";
      group.add(built.group);
      // Wood grain runs on from one piece of worktop to the next.
      const shift = rotate(u, -u.r).x;
      if (hasWorktop(u)) {
        const top = buildTop(u, k, this.materials, rects, shift);
        top.position.y = worktopBottom(k);
        group.add(top);
      }
      if (legs && !(t.layout === "panel")) group.add(this.plinth(u, k, ends, back));
      group.userData.unit = u.id;
      for (const x of built.movers) x.set(open);
      made = { key, group, movers: built.movers, open, edge: null };
      this.made.set(u.id, made);
      this.units.add(group);
    }
    made.edge = edgeBehind(edges, u);
    made.group.position.set(u.x, 0, u.y);
    made.group.rotation.y = (-u.r * Math.PI) / 180;
    made.group.getObjectByName("body")!.position.y = bottomOf(k, u);
  }
  private plinth(u: Unit, k: Kitchen, ends: string[], back: boolean) {
    const bag = new Bag(u.x);
    const mat = k.style.plinth ? this.materials.get(k.style.plinth, { rough: 0.5 }) : this.materials.front(frontOf(k, u));
    const h = k.heights.plinth - 4;
    const set = 50;
    if (unitType(u.type).corner === "L") {
      const leg = (unitType(u.type).mount === "wall" ? 320 : 580) - set;
      bag.box(mat, u.flip ? -u.w / 2 : -u.w / 2 + leg, 0, -u.d / 2 + leg - 16, u.w - leg, h, 16);
      bag.box(mat, u.flip ? u.w / 2 - leg : -u.w / 2 + leg - 16, 0, -u.d / 2 + leg - 16, 16, h, u.d - leg + 16);
    } else {
      const l = ends.includes("l") ? 20 : 0;
      const r = ends.includes("r") ? 20 : 0;
      bag.box(mat, -u.w / 2 + l, 0, u.d / 2 - set - 16, u.w - l - r, h, 16);
      if (l) bag.box(mat, -u.w / 2 + l, 0, -u.d / 2, 16, h, u.d - set);
      if (r) bag.box(mat, u.w / 2 - r - 16, 0, -u.d / 2, 16, h, u.d - set);
      if (back) bag.box(mat, -u.w / 2, 0, -u.d / 2, u.w, h, 10);
    }
    return bag.into(new Group());
  }
  private lightUp(k: Kitchen, edges: Edge[]) {
    clear(this.lights);
    if (!k.style.lights) return;
    const glow = this.materials.get("#ffe9c4", { glow: 1.5 });
    const hung = k.units.filter((u) => unitType(u.type).mount === "wall" && !unitType(u.type).bare && edgeBehind(edges, u));
    const runs = new Map<number, Unit[]>();
    for (const u of hung) {
      const strip = new Bag().box(glow, -u.w / 2 + 20, 0, -u.d / 2 + 40, u.w - 40, 5, 12).into(new Group(), false);
      strip.position.set(u.x, bottomOf(k, u) - 5, u.y);
      strip.rotation.y = (-u.r * Math.PI) / 180;
      strip.userData = { edge: edgeBehind(edges, u) };
      this.extras.add(strip);
      runs.set(u.r, [...(runs.get(u.r) ?? []), u]);
    }
    // A soft pool of light on the worktop: a few lamps, however many units there are.
    for (const us of [...runs.values()].slice(0, 3)) {
      const c = { x: us.reduce((n, u) => n + u.x, 0) / us.length, y: us.reduce((n, u) => n + u.y, 0) / us.length };
      const lamp = new PointLight("#ffdca8", 0.35, 2.6, 1.4);
      const at = add(c, mul(rotate({ x: 0, y: 1 }, us[0].r), 170));
      lamp.position.set(at.x, k.heights.wall - 90, at.y);
      this.lights.add(lamp);
    }
  }
  private bounds() {
    const b = boxOf(this.room?.outline ?? this.doc?.walls.flatMap((w) => [w.a, w.b]) ?? []) ?? { x: 0, y: 0, w: 4_000, h: 3_000 };
    return { c: { x: b.x + b.w / 2, y: b.y + b.h / 2 }, w: Math.max(b.w, 1_500), h: Math.max(b.h, 1_500) };
  }
  private aimSun() {
    const { c, w, h } = this.bounds();
    const r = (Math.hypot(w, h) / 2 + 600) * MM;
    const cam = this.sun.shadow.camera;
    Object.assign(cam, { left: -r, right: r, top: r, bottom: -r, near: 0.1, far: r * 6 });
    cam.updateProjectionMatrix();
    const f = this.facing();
    const side = rotate(f, 38);
    this.sun.target.position.set(c.x * MM, 0.6, c.y * MM);
    this.sun.position.set(c.x * MM + side.x * r * 1.5, 0.6 + r * 2.4, c.y * MM + side.y * r * 1.5);
  }

  // ── Where to look from ────────────────────────────────────────────────────
  /** The way most of the kitchen faces: the best side to see it from. */
  private facing(): Pt {
    const sum = (this.kitchen?.units ?? []).filter((u) => this.made.get(u.id)?.edge ?? !u.island).reduce((s, u) => add(s, mul(rotate({ x: 0, y: 1 }, u.r), u.w)), { x: 0, y: 0 });
    const len = Math.hypot(sum.x, sum.y);
    return len > 200 ? mul(sum, 1 / len) : { x: 0.45, y: 0.89 };
  }
  views(): View[] {
    const { c, w, h } = this.bounds();
    const H = this.doc?.settings.ceiling ?? 2_400;
    const at = (p: Pt, y: number) => new Vector3(p.x * MM, y * MM, p.y * MM);
    const f = this.facing();
    const size = Math.hypot(w, h);
    const corner = (turnBy: number) => at(add(c, mul(rotate(f, turnBy), size * 0.95 + 1_500)), H * 1.35 + size * 0.22);
    const mid = at(c, 750);
    const views: View[] = [
      { id: "right", label: "From the right", from: corner(-30), to: mid, fov: 36, inside: false },
      { id: "left", label: "From the left", from: corner(32), to: mid, fov: 36, inside: false },
    ];
    // Standing in the room, looking at each wall that has units on it, longest first.
    const walls = new Map<Edge, number>();
    for (const u of this.kitchen?.units ?? []) {
      const e = this.made.get(u.id)?.edge;
      if (e) walls.set(e, (walls.get(e) ?? 0) + u.w);
    }
    const byLength = [...walls].sort((a, b) => b[1] - a[1]).slice(0, 2);
    byLength.forEach(([e], i) => {
      const us = this.kitchen!.units.filter((u) => this.made.get(u.id)?.edge && turnOf(this.made.get(u.id)!.edge!) === turnOf(e));
      const centre = mul(us.reduce((s, u) => add(s, u), { x: 0, y: 0 }), 1 / us.length);
      const deep = Math.max(...(this.room?.outline ?? []).map((p) => (p.x - e.a.x) * e.n.x + (p.y - e.a.y) * e.n.y), 2_500);
      const eye = add(centre, mul(e.n, Math.min(deep - 420, 4_200) - 300));
      views.push({ id: `stand-${i}`, label: i ? "Standing, other wall" : "Standing in the room", from: at(eye, 1_600), to: at(add(centre, mul(e.n, -200)), 1_080), fov: 62, inside: true });
    });
    views.push({ id: "top", label: "From above", from: at(add(c, { x: 0, y: 1 }), size + 3_200), to: at(c, 0), fov: 36, inside: false });
    return views;
  }
  look(v: View) {
    this.inside = v.inside;
    // Looking straight down, a shadow beside the house is only confusing.
    this.ground.visible = v.id !== "top";
    this.camera.fov = v.fov;
    this.camera.position.copy(v.from);
    // Tall phone screens need to stand further back.
    const aspect = this.camera.aspect;
    if (!v.inside && aspect < 1.5) this.camera.position.sub(v.to).multiplyScalar(Math.min(2.1, 1.5 / aspect)).add(v.to);
    this.controls.target.copy(v.to);
    this.controls.maxDistance = v.inside ? 6 : 30;
    this.camera.updateProjectionMatrix();
    this.controls.update();
    this.draw();
  }
  zoom(by: number) {
    this.camera.position.sub(this.controls.target).multiplyScalar(1 / by).add(this.controls.target);
    this.controls.update();
    this.draw();
  }
  setOpen(all: boolean) {
    this.openAll = all;
    this.openIds.clear();
    this.draw();
  }
  toggle(id: string) {
    if (!this.openIds.delete(id)) this.openIds.add(id);
    this.draw();
  }
  setProblems(ids: string[]) {
    this.wrong = ids;
    this.outline();
    this.draw();
  }
  setSelected(id: string | null) {
    this.selected = id;
    this.outline();
    this.draw();
  }
  private outline() {
    const round = (box: LineSegments, u: Unit) => {
      const s = spanOf(this.kitchen!, u);
      box.scale.set(u.w + 12, s.to - s.from + 12, u.d + 12);
      box.position.set(u.x, (s.from + s.to) / 2, u.y);
      box.rotation.y = (-u.r * Math.PI) / 180;
    };
    const units = this.kitchen?.units ?? [];
    const u = units.find((x) => x.id === this.selected);
    this.frame.visible = Boolean(u);
    if (u) round(this.frame, u);
    const bad = units.filter((x) => x.id !== this.selected && this.wrong.includes(x.id));
    while (this.alarms.children.length > bad.length) this.alarms.remove(this.alarms.children[0]);
    while (this.alarms.children.length < bad.length) {
      const box = new LineSegments(this.frame.geometry, this.red);
      box.renderOrder = 9;
      this.alarms.add(box);
    }
    bad.forEach((x, i) => round(this.alarms.children[i] as LineSegments, x));
  }

  // ── Pointing and dragging ─────────────────────────────────────────────────
  private ray(x: number, y: number) {
    const b = this.renderer.domElement.getBoundingClientRect();
    const r = new Raycaster();
    r.setFromCamera(new Vector2(((x - b.left) / b.width) * 2 - 1, -((y - b.top) / b.height) * 2 + 1), this.camera);
    return r;
  }
  private hit(x: number, y: number): { id: string; p: Vector3 } | null {
    for (const h of this.ray(x, y).intersectObjects([this.units, this.walls], true)) {
      let o: Object3D | null = h.object;
      let shown = true;
      let id: string | undefined;
      while (o) {
        shown &&= o.visible;
        id ??= o.userData.unit as string | undefined;
        o = o.parent;
      }
      if (shown) return id ? { id, p: h.point } : null;
    }
    return null;
  }
  /** The place on the floor under a point on screen, in millimetres. */
  floorAt(x: number, y: number, height = 0): Pt | null {
    const p = this.ray(x, y).ray.intersectPlane(new Plane(new Vector3(0, 1, 0), -height * MM), new Vector3());
    return p && { x: p.x / MM, y: p.z / MM };
  }
  private pointerDown = (e: PointerEvent) => {
    if (e.button !== 0 || !e.isPrimary) return;
    const h = this.hit(e.clientX, e.clientY);
    const u = h && this.kitchen?.units.find((x) => x.id === h.id);
    // With a finger, a unit has to be picked before it can be dragged, so turning the view never moves anything.
    const can = Boolean(u && this.on.onDrag && (e.pointerType === "mouse" || u.id === this.selected));
    this.down = { id: h?.id ?? null, x: e.clientX, y: e.clientY, dragging: false, can, plane: new Plane(new Vector3(0, 1, 0), -(h?.p.y ?? 0)), grab: u && h ? { x: u.x - h.p.x / MM, y: u.y - h.p.z / MM } : { x: 0, y: 0 } };
    if (can) {
      this.controls.enabled = false;
      this.renderer.domElement.setPointerCapture(e.pointerId);
    }
  };
  private pointerMove = (e: PointerEvent) => {
    const d = this.down;
    if (!d) return;
    if (!d.dragging && Math.hypot(e.clientX - d.x, e.clientY - d.y) < 6) return;
    d.dragging = true;
    if (!d.can || !d.id) return;
    const p = this.ray(e.clientX, e.clientY).ray.intersectPlane(d.plane, new Vector3());
    if (p) this.on.onDrag?.(d.id, { x: p.x / MM + d.grab.x, y: p.z / MM + d.grab.y });
  };
  private pointerUp = (e: PointerEvent) => {
    const d = this.down;
    this.down = null;
    this.controls.enabled = true;
    if (!d) return;
    if (!d.dragging) {
      if (e.type === "pointerup") this.on.onPick?.(d.id);
    } else if (d.can && d.id) this.on.onDrop?.(e.type === "pointercancel");
  };
  private double = (e: MouseEvent) => {
    const h = this.hit(e.clientX, e.clientY);
    if (h) this.on.onDouble?.(h.id);
  };

  // ── Pictures ──────────────────────────────────────────────────────────────
  /** Pictures of each view, once every texture has arrived. */
  async pictures(views: View[], width: number, height: number, type = "image/jpeg"): Promise<string[]> {
    await this.materials.ready();
    if (this.gone) return [];
    const cam = this.camera.clone();
    this.alarms.visible = false;
    const keep = { inside: this.inside, ratio: this.renderer.getPixelRatio(), frame: this.frame.visible };
    this.frame.visible = false;
    this.ease(true);
    this.renderer.setPixelRatio(1);
    this.renderer.setSize(width, height, false);
    const out = views.map((v) => {
      this.inside = v.inside;
      cam.fov = v.fov;
      cam.aspect = width / height;
      cam.position.copy(v.from);
      cam.lookAt(v.to);
      cam.updateProjectionMatrix();
      this.cutaway(cam.position);
      this.renderer.shadowMap.needsUpdate = true;
      this.renderer.render(this.scene, cam);
      return this.renderer.domElement.toDataURL(type, 0.92);
    });
    this.inside = keep.inside;
    this.frame.visible = keep.frame;
    this.alarms.visible = true;
    this.renderer.setPixelRatio(keep.ratio);
    this.resize();
    return out;
  }
  /** Where the camera is now, to take a picture from. */
  current(): View {
    return { id: "now", label: "This view", from: this.camera.position.clone(), to: this.controls.target.clone(), fov: this.camera.fov, inside: this.inside };
  }
}

function clear(g: Group) {
  for (const c of [...g.children]) {
    c.traverse((o) => (o as Mesh).geometry?.dispose());
    c.removeFromParent();
  }
}
