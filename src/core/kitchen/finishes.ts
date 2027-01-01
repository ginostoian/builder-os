/**
 * What a kitchen can look like: door styles, finishes, colours, handles, worktops, splashbacks and floors. Names are
 * our own, never a brand's. To add one, add an entry. Never rename or remove an `id`: saved plans refer to it.
 */
import type { Front, Handle, Surface, Worktop } from "./model";

/** Photo textures in public/kitchen, and how many millimetres one picture covers. */
export const TEXTURES = {
  oak: { label: "Oak", mm: 1_200, hex: "#b6935f" },
  "pale-oak": { label: "Pale oak", mm: 900, hex: "#d6bea5" },
  "dark-oak": { label: "Dark oak", mm: 900, hex: "#4a453e" },
  walnut: { label: "Walnut", mm: 700, hex: "#6d5340" },
  "oak-block": { label: "Oak block", mm: 1_400, hex: "#b58f52" },
  "walnut-block": { label: "Walnut block", mm: 1_400, hex: "#5d4630" },
  herringbone: { label: "Oak herringbone", mm: 2_600, hex: "#a27a4e" },
  "pale-planks": { label: "Pale oak boards", mm: 1_700, hex: "#b99c7c" },
  "brown-planks": { label: "Brown oak boards", mm: 1_700, hex: "#7c5f42" },
  slate: { label: "Slate tiles", mm: 2_300, hex: "#4c5054" },
  terracotta: { label: "Terracotta tiles", mm: 1_600, hex: "#9a5038" },
  /** Drawn rather than photographed, so they come in any colour. */
  marble: { label: "Marble", mm: 2_400, hex: "#eceae6", drawn: true },
  speckle: { label: "Speckled stone", mm: 800, hex: "#8d8c89", drawn: true },
  concrete: { label: "Concrete", mm: 1_800, hex: "#a3a19c", drawn: true },
  "tile-metro": { label: "Brick tiles", mm: 600, hex: "#f2f1ed", drawn: true },
  "tile-stack": { label: "Stacked tiles", mm: 600, hex: "#f2f1ed", drawn: true },
  "tile-square": { label: "Square tiles", mm: 600, hex: "#f2f1ed", drawn: true },
  "tile-large": { label: "Large tiles", mm: 1_200, hex: "#d9d5cd", drawn: true },
  "tile-check": { label: "Chequered tiles", mm: 1_200, hex: "#e9e6df", drawn: true },
} as const satisfies Record<string, { label: string; mm: number; hex: string; drawn?: boolean }>;
export type TextureId = keyof typeof TEXTURES;
export const isTexture = (v: string | undefined): v is TextureId => v !== undefined && Object.hasOwn(TEXTURES, v);

export const FRONT_STYLES = [
  { id: "slab", label: "Flat" },
  { id: "shaker", label: "Shaker" },
  { id: "slim", label: "Slim shaker" },
  { id: "inframe", label: "In-frame shaker" },
  { id: "groove", label: "Grooved" },
  { id: "reeded", label: "Fluted" },
] as const;
export type FrontStyle = (typeof FRONT_STYLES)[number]["id"];

export const FINISHES = [
  { id: "matt", label: "Matt", rough: 0.82 },
  { id: "satin", label: "Satin", rough: 0.5 },
  { id: "gloss", label: "Gloss", rough: 0.12 },
] as const;
export type Finish = (typeof FINISHES)[number]["id"];

/** Painted or foil colours. Any other colour can be picked too. */
export const COLOURS = [
  { name: "White", hex: "#f4f3ef" },
  { name: "Porcelain", hex: "#ece8de" },
  { name: "Ivory", hex: "#e9dfc9" },
  { name: "Mushroom", hex: "#cbbfae" },
  { name: "Cashmere", hex: "#c4b8ab" },
  { name: "Stone", hex: "#a79e90" },
  { name: "Light grey", hex: "#c9cbca" },
  { name: "Dove grey", hex: "#9fa3a3" },
  { name: "Dust grey", hex: "#767a7b" },
  { name: "Graphite", hex: "#45494c" },
  { name: "Charcoal", hex: "#2e3133" },
  { name: "Black", hex: "#1c1d1e" },
  { name: "Powder blue", hex: "#a9bcc6" },
  { name: "Denim", hex: "#5b7488" },
  { name: "Navy", hex: "#25364b" },
  { name: "Ink", hex: "#1b2836" },
  { name: "Pale sage", hex: "#bcc5b2" },
  { name: "Sage", hex: "#8f9d86" },
  { name: "Olive", hex: "#6a6d4f" },
  { name: "Forest", hex: "#2f4439" },
  { name: "Teal", hex: "#2f5a5d" },
  { name: "Blush", hex: "#dcbdb0" },
  { name: "Terracotta", hex: "#b06a4e" },
  { name: "Plum", hex: "#553543" },
  { name: "Mustard", hex: "#c19a45" },
] as const;
export const FRONT_WOODS: TextureId[] = ["pale-oak", "oak", "walnut", "dark-oak"];

export const HANDLES = [
  { id: "bar", label: "Bar" },
  { id: "slim", label: "Slim pull" },
  { id: "cup", label: "Cup and knob" },
  { id: "knob", label: "Knob" },
  { id: "edge", label: "Edge pull" },
  { id: "channel", label: "Handleless" },
  { id: "push", label: "Push to open" },
] as const;
export type HandleStyle = (typeof HANDLES)[number]["id"];
export const METALS = [
  { name: "Brushed steel", hex: "#b9bbbc" },
  { name: "Chrome", hex: "#dfe3e6" },
  { name: "Brass", hex: "#b8934f" },
  { name: "Aged brass", hex: "#7f6439" },
  { name: "Copper", hex: "#b06f4d" },
  { name: "Pewter", hex: "#77746f" },
  { name: "Black", hex: "#1f2021" },
  { name: "White", hex: "#f0efeb" },
] as const;

export const WORKTOPS: Worktop[] = [
  { name: "White marble-look quartz", kind: "Quartz", colour: "#f1efeb", tex: "marble", t: 20 },
  { name: "Grey marble-look quartz", kind: "Quartz", colour: "#b4b3b1", tex: "marble", t: 20 },
  { name: "White quartz", kind: "Quartz", colour: "#f2f1ee", t: 20 },
  { name: "Light grey quartz", kind: "Quartz", colour: "#c8c7c4", tex: "speckle", t: 20 },
  { name: "Charcoal quartz", kind: "Quartz", colour: "#3a3b3d", tex: "speckle", t: 20 },
  { name: "Black granite", kind: "Granite", colour: "#232426", tex: "speckle", t: 30 },
  { name: "Oak block", kind: "Solid wood", colour: "#ffffff", tex: "oak-block", t: 38 },
  { name: "Walnut block", kind: "Solid wood", colour: "#ffffff", tex: "walnut-block", t: 38 },
  { name: "Concrete-look laminate", kind: "Laminate", colour: "#a5a39e", tex: "concrete", t: 38 },
  { name: "Pale oak laminate", kind: "Laminate", colour: "#ffffff", tex: "pale-oak", t: 38 },
  { name: "White laminate", kind: "Laminate", colour: "#efeeea", t: 38 },
  { name: "Black laminate", kind: "Laminate", colour: "#232425", t: 22 },
  { name: "Stainless steel", kind: "Steel", colour: "#c3c6c8", t: 30 },
];
export const WORKTOP_KINDS = ["Quartz", "Granite", "Solid wood", "Laminate", "Solid surface", "Compact laminate", "Porcelain", "Steel"] as const;
export const WORKTOP_THICKNESS = [12, 20, 22, 30, 38, 40] as const;

export const FLOORS: Surface[] = [
  { name: "Pale oak boards", colour: "#ffffff", tex: "pale-planks" },
  { name: "Brown oak boards", colour: "#ffffff", tex: "brown-planks" },
  { name: "Oak herringbone", colour: "#ffffff", tex: "herringbone" },
  { name: "Large stone tiles", colour: "#d6d0c5", tex: "tile-large" },
  { name: "Large grey tiles", colour: "#a8a9a8", tex: "tile-large" },
  { name: "White square tiles", colour: "#efeeea", tex: "tile-square" },
  { name: "Chequered tiles", colour: "#ece9e1", tex: "tile-check" },
  { name: "Slate tiles", colour: "#ffffff", tex: "slate" },
  { name: "Terracotta tiles", colour: "#ffffff", tex: "terracotta" },
  { name: "Polished concrete", colour: "#b3b1ac", tex: "concrete" },
  { name: "Grey vinyl", colour: "#9fa1a0" },
];

export const SPLASHES = [
  { id: "none", label: "None" },
  { id: "upstand", label: "Upstand" },
  { id: "panel", label: "Full panel" },
  { id: "tiles", label: "Tiles" },
] as const;
export type SplashKind = (typeof SPLASHES)[number]["id"];
export const SPLASH_TILES: Surface[] = [
  { name: "White brick tiles", colour: "#f4f3ef", tex: "tile-metro" },
  { name: "Stacked white tiles", colour: "#f1f0ec", tex: "tile-stack" },
  { name: "Sage brick tiles", colour: "#9fae97", tex: "tile-metro" },
  { name: "Navy stacked tiles", colour: "#2b3c52", tex: "tile-stack" },
  { name: "Cream square tiles", colour: "#ebe3d3", tex: "tile-square" },
  { name: "Blush square tiles", colour: "#dbb9ab", tex: "tile-square" },
  { name: "Black brick tiles", colour: "#2a2b2c", tex: "tile-metro" },
];
export const WALL_COLOURS = [
  { name: "Soft white", hex: "#f3f1ec" },
  { name: "Warm white", hex: "#efe9dd" },
  { name: "Pale grey", hex: "#dfe0de" },
  { name: "Clay", hex: "#dccbbb" },
  { name: "Pale sage", hex: "#d2d8ca" },
  { name: "Pale blue", hex: "#d3dde2" },
  { name: "Blush", hex: "#ead6cb" },
  { name: "Deep green", hex: "#3c4f45" },
  { name: "Deep blue", hex: "#2e3e50" },
] as const;
export const CARCASSES: Surface[] = [
  { name: "White", colour: "#f2f2ef" },
  { name: "Light grey", colour: "#cfd0ce" },
  { name: "Graphite", colour: "#4b4e50" },
  { name: "Oak", colour: "#ffffff", tex: "oak" },
];

export const paint = (name: string, hex: string, style: FrontStyle = "shaker", finish: Finish = "matt"): Front => ({ style, finish, colour: hex, name });
export const wood = (tex: TextureId, style: FrontStyle = "slab"): Front => ({ style, finish: "matt", colour: "#ffffff", tex, name: TEXTURES[tex].label });
export const DEFAULT_HANDLE: Handle = { style: "bar", colour: "#b9bbbc", name: "Brushed steel" };

export type Look = { id: string; name: string; fronts: { base: Front; wall?: Front; tall?: Front; island?: Front }; handle: Handle; worktop: Worktop; floor: Surface; splash: { kind: SplashKind; surface?: Surface }; walls: string };
const top = (name: string) => WORKTOPS.find((w) => w.name === name)!;
const floor = (name: string) => FLOORS.find((f) => f.name === name)!;
/** Whole schemes to start from, in one click. */
export const LOOKS: Look[] = [
  { id: "sage", name: "Sage shaker", fronts: { base: paint("Sage", "#8f9d86") }, handle: { style: "cup", colour: "#b8934f", name: "Brass" }, worktop: top("White marble-look quartz"), floor: floor("Oak herringbone"), splash: { kind: "upstand" }, walls: "#f3f1ec" },
  { id: "navy", name: "Navy and white", fronts: { base: paint("Navy", "#25364b"), wall: paint("Porcelain", "#ece8de"), tall: paint("Navy", "#25364b") }, handle: { style: "knob", colour: "#b8934f", name: "Brass" }, worktop: top("White quartz"), floor: floor("Pale oak boards"), splash: { kind: "tiles", surface: SPLASH_TILES[0] }, walls: "#f3f1ec" },
  { id: "oak", name: "Oak and white", fronts: { base: wood("oak"), wall: paint("White", "#f4f3ef", "slab") }, handle: { style: "channel", colour: "#1f2021", name: "Black" }, worktop: top("White quartz"), floor: floor("Large stone tiles"), splash: { kind: "panel" }, walls: "#efe9dd" },
  { id: "graphite", name: "Graphite handleless", fronts: { base: paint("Graphite", "#45494c", "slab"), island: wood("walnut") }, handle: { style: "channel", colour: "#1f2021", name: "Black" }, worktop: top("Light grey quartz"), floor: floor("Large grey tiles"), splash: { kind: "panel" }, walls: "#dfe0de" },
  { id: "classic", name: "Classic in-frame", fronts: { base: paint("Mushroom", "#cbbfae", "inframe"), island: paint("Forest", "#2f4439", "inframe") }, handle: { style: "cup", colour: "#7f6439", name: "Aged brass" }, worktop: top("Oak block"), floor: floor("Chequered tiles"), splash: { kind: "tiles", surface: SPLASH_TILES[4] }, walls: "#efe9dd" },
  { id: "gloss", name: "White gloss", fronts: { base: paint("White", "#f4f3ef", "slab", "gloss") }, handle: { style: "slim", colour: "#b9bbbc", name: "Brushed steel" }, worktop: top("Charcoal quartz"), floor: floor("Brown oak boards"), splash: { kind: "upstand" }, walls: "#dfe0de" },
];
