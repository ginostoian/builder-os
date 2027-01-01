/** Paint, wood, stone, metal and glass for the 3D view. Photo textures come from /kitchen; tiles and stone are drawn here. */
import { CanvasTexture, Color, MeshStandardMaterial, RepeatWrapping, SRGBColorSpace, TextureLoader, type Texture } from "three";
import { FINISHES, isTexture, TEXTURES, type TextureId } from "@/core/kitchen/finishes";
import type { Front, Surface } from "@/core/kitchen/model";

/** The same "random" every time, so a worktop's veins don't move between visits. */
function seeded(seed: number) {
  let s = seed;
  return () => {
    s = (s * 16_807) % 2_147_483_647;
    return s / 2_147_483_647;
  };
}

const SIZE = 1_024;
function draw(id: TextureId): HTMLCanvasElement {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = SIZE;
  const g = canvas.getContext("2d")!;
  const rnd = seeded(id.length * 7_919 + id.charCodeAt(0));
  g.fillStyle = "#fff";
  g.fillRect(0, 0, SIZE, SIZE);
  const tile = (w: number, h: number, shift: (row: number) => number, grout = 4, shade: (row: number, col: number) => number = () => 1) => {
    g.fillStyle = "#c9c6bf";
    g.fillRect(0, 0, SIZE, SIZE);
    for (let row = 0, y = 0; y < SIZE; y += h, row++) {
      for (let col = -1, x = -w + shift(row); x < SIZE + w; x += w, col++) {
        const v = Math.round((247 + rnd() * 8) * shade(row, col));
        g.fillStyle = `rgb(${v},${v},${v})`;
        g.fillRect(x + grout / 2, y + grout / 2, w - grout, h - grout);
      }
    }
  };
  // Veins and blotches are drawn nine times over, so the edges meet when the picture repeats.
  const repeat = (fn: () => void) => {
    for (const dx of [-SIZE, 0, SIZE]) for (const dy of [-SIZE, 0, SIZE]) { g.save(); g.translate(dx, dy); fn(); g.restore(); }
  };
  if (id === "marble") {
    for (let v = 0; v < 13; v++) {
      const pts: [number, number][] = [];
      let [x, y] = [rnd() * SIZE, rnd() * SIZE];
      let a = -0.7 + rnd() * 0.5;
      for (let i = 0; i < 46; i++) {
        pts.push([x, y]);
        a += (rnd() - 0.5) * 0.55;
        a += (-0.6 - a) * 0.08;
        x += Math.cos(a) * 20;
        y += Math.sin(a) * 20;
      }
      const strong = v < 4;
      for (const [width, alpha] of strong ? [[16, 0.05], [6, 0.1], [2, 0.34]] : [[7, 0.03], [1.2, 0.17]]) {
        repeat(() => {
          g.strokeStyle = `rgba(92,90,88,${alpha})`;
          g.lineWidth = width;
          g.lineJoin = "round";
          g.beginPath();
          pts.forEach(([px, py], i) => (i ? g.lineTo(px, py) : g.moveTo(px, py)));
          g.stroke();
        });
      }
    }
  } else if (id === "speckle") {
    for (let i = 0; i < 17_000; i++) {
      const light = rnd() > 0.55;
      g.fillStyle = light ? `rgba(255,255,255,${0.35 + rnd() * 0.6})` : `rgba(30,28,26,${0.08 + rnd() * 0.3})`;
      const r = 0.5 + rnd() * 1.9;
      g.fillRect(rnd() * SIZE, rnd() * SIZE, r, r);
    }
  } else if (id === "concrete") {
    for (let i = 0; i < 90; i++) {
      const [x, y, r, dark] = [rnd() * SIZE, rnd() * SIZE, 60 + rnd() * 190, rnd() > 0.5];
      repeat(() => {
        const grad = g.createRadialGradient(x, y, 0, x, y, r);
        grad.addColorStop(0, dark ? "rgba(70,68,64,0.10)" : "rgba(255,255,255,0.22)");
        grad.addColorStop(1, "rgba(128,128,128,0)");
        g.fillStyle = grad;
        g.fillRect(x - r, y - r, r * 2, r * 2);
      });
    }
  } else if (id === "tile-metro") tile(SIZE / 3, SIZE / 8, (row) => (row % 2 ? SIZE / 6 : 0));
  else if (id === "tile-stack") tile(SIZE / 8, SIZE / 2, () => 0);
  else if (id === "tile-square") tile(SIZE / 6, SIZE / 6, () => 0);
  else if (id === "tile-large") tile(SIZE / 2, SIZE, () => 0, 4);
  else if (id === "tile-check") tile(SIZE / 4, SIZE / 4, () => 0, 3, (r, c) => ((r + c + 1) % 2 ? 1 : 0.28));
  return canvas;
}

export type Mat = MeshStandardMaterial;

/**
 * Seen right at its edge, any surface reflects like a mirror, and on dark matt doors that left white specks along
 * every gap. Rough surfaces get much less of it; gloss, steel and glass keep theirs.
 */
function matt(m: Mat) {
  m.onBeforeCompile = (shader) => {
    shader.fragmentShader = shader.fragmentShader.replace("#include <lights_physical_fragment>", "#include <lights_physical_fragment>\n  material.specularF90 = mix(1.0, 0.08, smoothstep(0.2, 0.45, roughnessFactor) * (1.0 - metalnessFactor));");
  };
  m.customProgramCacheKey = () => "matt";
}

/** Hands out materials, and keeps one of each so a whole run of doors shares it. */
export class Materials {
  private made = new Map<string, Mat>();
  private textures = new Map<string, Texture>();
  private waiting = new Set<Promise<void>>();
  constructor(private onLoad: () => void, private anisotropy = 4) {}

  /** Every photo texture asked for so far has arrived. */
  async ready() {
    while (this.waiting.size) await Promise.all([...this.waiting]);
  }
  private texture(id: TextureId): Texture {
    const had = this.textures.get(id);
    if (had) return had;
    let t: Texture;
    if ("drawn" in TEXTURES[id]) t = new CanvasTexture(draw(id));
    else {
      let done: () => void = () => {};
      const job = new Promise<void>((resolve) => (done = resolve));
      this.waiting.add(job);
      const finish = () => {
        this.waiting.delete(job);
        done();
        this.onLoad();
      };
      t = new TextureLoader().load(`/kitchen/${id}.webp`, finish, undefined, finish);
    }
    t.wrapS = t.wrapT = RepeatWrapping;
    t.colorSpace = SRGBColorSpace;
    t.anisotropy = this.anisotropy;
    this.textures.set(id, t);
    return t;
  }
  get(hex: string, o: { rough?: number; metal?: number; tex?: string; glow?: number; clear?: number } = {}): Mat {
    const key = JSON.stringify([hex, o]);
    const had = this.made.get(key);
    if (had) return had;
    const m = new MeshStandardMaterial({ color: new Color(hex), roughness: o.rough ?? 0.7, metalness: o.metal ?? 0 });
    matt(m);
    if (isTexture(o.tex)) {
      m.map = this.texture(o.tex);
      m.userData.mm = TEXTURES[o.tex].mm;
    }
    if (o.glow) {
      m.emissive = new Color(hex);
      m.emissiveIntensity = o.glow;
    }
    if (o.clear) {
      m.transparent = true;
      m.opacity = o.clear;
      m.depthWrite = false;
    }
    this.made.set(key, m);
    return m;
  }
  front = (f: Front) => this.get(f.colour, { tex: f.tex, rough: FINISHES.find((x) => x.id === f.finish)?.rough ?? 0.8 });
  surface = (s: Surface, rough = 0.45) => this.get(s.colour, { tex: s.tex, rough });
  metal = (hex: string) => this.get(hex, { metal: new Color(hex).getHSL({ h: 0, s: 0, l: 0 }).l < 0.12 ? 0.35 : 0.9, rough: 0.32 });
  steel = () => this.get("#c4c7c9", { metal: 0.85, rough: 0.36 });
  black = () => this.get("#15171a", { rough: 0.08, metal: 0.2 });
  glass = () => this.get("#d5e4ea", { rough: 0.05, metal: 0.1, clear: 0.28 });

  dispose() {
    for (const m of this.made.values()) m.dispose();
    for (const t of this.textures.values()) t.dispose();
  }
}
