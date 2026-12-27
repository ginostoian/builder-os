/**
 * A company's product catalogue: products with photos, prices and options, the public page they share, and
 * the baskets people save from it. Nothing is bought here: a saved basket is a list with a code. Pure, so
 * the browser and the server work out the same prices.
 *
 * Prices are stored before VAT, like the service library, so a basket drops straight into a quote. Each
 * company chooses how its catalogue shows them.
 */
import { z } from "zod";
import { parseFileKey } from "./files";
import { TEXT } from "./limits";
import { applyBps, type Bps, type Pence } from "./money";
import { email, id, multiLine, pence, phone, singleLine } from "./schemas";

export const MAX_PRODUCTS = 1_000;
export const MAX_PRODUCT_PHOTOS = 8;
export const MAX_PRODUCT_DOCS = 5;
export const MAX_PRODUCT_OPTIONS = 40;
export const MAX_STOCK = 1_000_000;
export const MAX_BASKET_LINES = 100;
export const MAX_BASKET_QTY = 9_999;
/** At most this many baskets saved per company in 10 minutes: enough for a busy showroom, not for a bot. */
export const BASKET_FLOOD_LIMIT = 40;

export type ProductPhoto = { key: string; thumb: string };
export type ProductDoc = { key: string; name: string; size: number };

/** One size, colour or finish. No price of its own: it costs what the product does. */
export const productOption = z.strictObject({
  id,
  name: singleLine(TEXT.name),
  pricePence: pence.nullable(),
  stock: z.int().min(0).max(MAX_STOCK).nullable(),
  sku: singleLine(TEXT.short).nullable(),
});
export type ProductOption = z.infer<typeof productOption>;

export const productInput = z
  .strictObject({
    name: singleLine(TEXT.name),
    category: singleLine(TEXT.name).nullable(),
    description: multiLine(TEXT.description),
    brand: singleLine(TEXT.name).nullable(),
    sku: singleLine(TEXT.short).nullable(),
    size: singleLine(TEXT.name).nullable(),
    leadTime: singleLine(TEXT.name).nullable(),
    /** What one is: each, m², pack. */
    unit: singleLine(TEXT.short),
    pricePence: pence.nullable(),
    /** Null: not counted. */
    stock: z.int().min(0).max(MAX_STOCK).nullable(),
    /** What the options are: Size, Colour, Finish. */
    optionLabel: singleLine(TEXT.short).nullable(),
    options: z.array(productOption).max(MAX_PRODUCT_OPTIONS),
    featured: z.boolean(),
    live: z.boolean(),
  })
  .refine((p) => new Set(p.options.map((o) => o.id)).size === p.options.length, { path: ["options"], message: "Each option can only be there once" })
  .refine((p) => new Set(p.options.map((o) => o.name.toLowerCase())).size === p.options.length, { path: ["options"], message: "Two options have the same name" });
export type ProductInput = z.infer<typeof productInput>;

export const EMPTY_PRODUCT: ProductInput = {
  name: "", category: null, description: "", brand: null, sku: null, size: null, leadTime: null, unit: "each", pricePence: null, stock: null, optionLabel: null, options: [], featured: false, live: false,
};

// ── The catalogue itself ─────────────────────────────────────────────────────

/** How prices are shown: with VAT added, before VAT, or with no mention of it (not VAT registered). */
export const VAT_DISPLAYS = ["inc", "ex", "none"] as const;
export type VatDisplay = (typeof VAT_DISPLAYS)[number];
export const VAT_DISPLAY_LABEL: Record<VatDisplay, string> = { inc: "Including VAT", ex: "Before VAT (+ VAT)", none: "No VAT (not registered)" };

export const catalogueSettings = z.strictObject({
  title: singleLine(TEXT.name).nullable(),
  intro: multiLine(600),
  vat: z.enum(VAT_DISPLAYS),
  showPrices: z.boolean(),
  showStock: z.boolean(),
  /** Whether search engines may list it. */
  findable: z.boolean(),
  /** The order categories are shown in. Ones not listed come after, A to Z. */
  categories: z.array(singleLine(TEXT.name)).max(200),
});
export type CatalogueSettings = z.infer<typeof catalogueSettings>;

/** Prices include VAT when their quotes add it, so nobody is surprised later. */
export const defaultCatalogue = (chargesVat: boolean): CatalogueSettings => ({ title: null, intro: "", vat: chargesVat ? "inc" : "none", showPrices: true, showStock: true, findable: false, categories: [] });

export const SLUG = /^[a-z0-9](?:[a-z0-9-]{1,48})[a-z0-9]$/;
export const catalogueSlug = z.string().trim().toLowerCase().regex(SLUG);

/** A link name from the company's name: "Hale & Sons Ltd" becomes "hale-and-sons". */
export function slugFrom(name: string): string {
  const s = name
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/&/g, " and ")
    .replace(/\b(ltd|limited|llp|plc)\b\.?/g, " ")
    .replace(/['’]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 50)
    .replace(/-+$/, "");
  return SLUG.test(s) ? s : "our-catalogue";
}

/** Categories in the company's order, then the rest A to Z. */
export function orderCategories(used: Iterable<string>, order: string[]): string[] {
  const rank = new Map(order.map((c, i) => [c.toLowerCase(), i]));
  return [...new Set(used)].sort((a, b) => (rank.get(a.toLowerCase()) ?? Infinity) - (rank.get(b.toLowerCase()) ?? Infinity) || a.localeCompare(b, "en-GB"));
}

// ── Prices and stock ─────────────────────────────────────────────────────────

type Priced = { pricePence: Pence | null; stock: number | null; options: ProductOption[] };

export const shownPrice = (pricePence: Pence, vat: VatDisplay, vatBps: Bps): Pence => (vat === "inc" ? pricePence + applyBps(pricePence, vatBps) : pricePence);

export const vatSuffix = (vat: VatDisplay): string => (vat === "inc" ? "inc. VAT" : vat === "ex" ? "+ VAT" : "");

/** What one of these costs before VAT: the option's price, else the product's. Null: ask for a price. */
export const unitPrice = (p: Priced, option: ProductOption | null | undefined): Pence | null => option?.pricePence ?? p.pricePence;

/** The lowest price among a product's options, and whether others cost more. */
export function priceFrom(p: Priced): { pence: Pence; from: boolean } | null {
  if (p.options.length === 0) return p.pricePence === null ? null : { pence: p.pricePence, from: false };
  const prices = p.options.map((o) => unitPrice(p, o));
  const known = prices.filter((x): x is number => x !== null);
  if (known.length === 0) return null;
  const min = Math.min(...known);
  return { pence: min, from: known.length < prices.length || known.some((x) => x !== min) };
}

export type StockState = "in" | "low" | "out" | null;
const LOW = 5;
export const stockState = (stock: number | null): StockState => (stock === null ? null : stock <= 0 ? "out" : stock <= LOW ? "low" : "in");

/** A whole product's stock: its own, or its options' added up. Null when any option isn't counted. */
export function totalStock(p: Priced): number | null {
  if (p.options.length === 0) return p.stock;
  return p.options.some((o) => o.stock === null) ? null : p.options.reduce((n, o) => n + (o.stock ?? 0), 0);
}

/** What the public pages get for each product: nothing the company hasn't chosen to show. */
export type CatalogueProduct = {
  id: string;
  name: string;
  category: string | null;
  brand: string | null;
  sku: string | null;
  unit: string;
  pricePence: Pence | null;
  stock: number | null;
  optionLabel: string | null;
  options: ProductOption[];
  photo: string | null;
  featured: boolean;
};

/** A product as the public may see it: prices and stock are taken out here when they're hidden. */
export function publicOption(o: ProductOption, s: CatalogueSettings): ProductOption {
  return { ...o, pricePence: s.showPrices ? o.pricePence : null, stock: s.showStock ? o.stock : null };
}

// ── Baskets ──────────────────────────────────────────────────────────────────

/** What a browser sends: which products, never what they cost. */
export const basketLineInput = z.strictObject({ productId: id, optionId: id.nullable(), qty: z.int().min(1).max(MAX_BASKET_QTY) });
export type BasketLineInput = z.infer<typeof basketLineInput>;

export const saveBasketInput = z.strictObject({
  lines: z.array(basketLineInput).min(1).max(MAX_BASKET_LINES),
  name: singleLine(TEXT.name).optional(),
  email: email.optional(),
  phone: phone.optional(),
  note: multiLine(TEXT.note).optional(),
  formToken: z.string().max(200),
  /** Hidden from people. Only bots fill it in. */
  website: z.string().max(200).optional(),
});

/** A line as it was when the basket was saved. Prices are before VAT. */
export type BasketLine = { productId: string; optionId: string | null; name: string; option: string | null; sku: string | null; unit: string; qty: number; pricePence: Pence | null };
/** `vat` and `vatBps`: how the prices were shown to the person, so the total never changes afterwards. */
export type BasketContent = { lines: BasketLine[]; vat: VatDisplay; vatBps: Bps };

/** The total as shown: each line's shown price times its quantity. `unpriced`: lines to ask about. */
export function basketTotal(b: { lines: { qty: number; pricePence: Pence | null }[]; vat: VatDisplay; vatBps: Bps }): { pence: Pence; unpriced: number } {
  let total = 0;
  let unpriced = 0;
  for (const l of b.lines) {
    if (l.pricePence === null) unpriced++;
    else total += shownPrice(l.pricePence, b.vat, b.vatBps) * l.qty;
  }
  return { pence: total, unpriced };
}

/** Letters and numbers that are hard to mix up when read out over the phone: no 0/O, 1/I/L, 5/S, 2/Z, 8/B, U/V. */
export const CODE_ALPHABET = "ACDEFGHJKMNPQRTWXY34679";
export const CODE_LENGTH = 7;

/** A code from random bytes. Bytes that would favour some letters are skipped, so ask for plenty. */
export function codeFromBytes(bytes: Uint8Array): string | null {
  const limit = 256 - (256 % CODE_ALPHABET.length);
  let out = "";
  for (const b of bytes) {
    if (b < limit) out += CODE_ALPHABET[b % CODE_ALPHABET.length];
    if (out.length === CODE_LENGTH) return out;
  }
  return null;
}

/** "ACD EFGH", "acd-efgh" and "ACDEFGH" are the same code. Null if it can't be one. */
export function parseCode(text: string): string | null {
  const s = text.toUpperCase().replace(/[^A-Z0-9]/g, "");
  return s.length === CODE_LENGTH && [...s].every((c) => CODE_ALPHABET.includes(c)) ? s : null;
}

/** ACD-EFGH, easier to read out. */
export const formatCode = (code: string) => `${code.slice(0, 3)}-${code.slice(3)}`;

export const basketToQuoteInput = z.strictObject({
  basketId: id,
  target: z.union([
    z.strictObject({ quoteId: id }),
    z.strictObject({ clientId: id, title: singleLine(TEXT.name) }),
    /** Make a client from the details they left. */
    z.strictObject({ newClient: z.literal(true), title: singleLine(TEXT.name) }),
  ]),
});
export type BasketToQuoteInput = z.infer<typeof basketToQuoteInput>;

// ── Looks ────────────────────────────────────────────────────────────────────

/** Black or white, whichever reads better on this colour. */
export function inkOn(hex: string): "#ffffff" | "#10100f" {
  const c = [1, 3, 5].map((i) => {
    const v = parseInt(hex.slice(i, i + 2), 16) / 255;
    return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
  });
  const l = 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
  return 1.05 / (l + 0.05) >= (l + 0.05) / 0.055 ? "#ffffff" : "#10100f";
}

/** Address of a catalogue photo or data sheet. Null if it isn't one, so nothing private can be shown by mistake. */
export const catalogueFile = (key: string): string | null => (parseFileKey(key)?.area === "catalogue" ? `/files/${key}` : null);
