/**
 * The product catalogue: products and their settings for the company, what the public page may show, and the
 * baskets people save from it. Everything public goes through `publicCatalogue`, which leaves out drafts,
 * anything the company has chosen to hide, and products beyond the plan's limit.
 */
import "server-only";
import { randomBytes, randomUUID } from "node:crypto";
import { and, asc, count, desc, eq, gte, ilike, inArray, isNull, or, sql } from "drizzle-orm";
import { FREE_CATALOGUE_PRODUCTS } from "@/core/plans";
import {
  codeFromBytes,
  defaultCatalogue,
  formatCode,
  MAX_PRODUCTS,
  MAX_PRODUCT_DOCS,
  MAX_PRODUCT_PHOTOS,
  orderCategories,
  publicOption,
  slugFrom,
  unitPrice,
  type BasketContent,
  type BasketLineInput,
  type BasketToQuoteInput,
  type CatalogueProduct,
  type CatalogueSettings,
  type ProductDoc,
  type ProductInput,
  type ProductPhoto,
} from "@/core/products";
import { productKey } from "@/core/product-import";
import { TEXT } from "@/core/limits";
import type { QuoteOp } from "@/core/schemas";
import { createClient } from "./clients";
import type { Tx } from "./index";
import { membersWithRoles, notify } from "./notifications";
import { createQuote, getQuote, QuoteError, saveQuote } from "./quotes";
import { clients, organizations, productBaskets, products, quotes } from "./schema";

export type ProductErrorReason = "not_found" | "too_many" | "free_limit" | "too_many_photos" | "too_many_docs" | "slug_taken" | "empty_basket" | "no_name";
export class ProductError extends Error {
  constructor(readonly reason: ProductErrorReason) {
    super(reason);
  }
}

const mine = (orgId: string, productId: string) => and(eq(products.orgId, orgId), eq(products.id, productId));
/** One company's changes to its catalogue at a time, so limits can't be raced past. */
const lock = (tx: Tx, orgId: string) => tx.execute(sql`select pg_advisory_xact_lock(hashtextextended(${`products:${orgId}`}, 0))`);

// ── The company's side ───────────────────────────────────────────────────────

export type ProductFilter = "all" | "live" | "draft" | "out";
export const PRODUCTS_PER_PAGE = 60;

export async function listProducts(tx: Tx, orgId: string, o: { search?: string; category?: string; show?: ProductFilter; page?: number } = {}) {
  const like = o.search ? `%${o.search.replace(/[\\%_]/g, "\\$&")}%` : null;
  const none = sql`(${products.stock} = 0 or exists (select 1 from jsonb_array_elements(${products.options}) x where x->>'stock' = '0'))`;
  const rows = await tx
    .select()
    .from(products)
    .where(
      and(
        eq(products.orgId, orgId),
        like ? or(ilike(products.name, like), ilike(products.brand, like), ilike(products.sku, like), ilike(products.category, like)) : undefined,
        o.category ? eq(sql`lower(${products.category})`, o.category.toLowerCase()) : undefined,
        o.show === "live" ? eq(products.live, true) : o.show === "draft" ? eq(products.live, false) : o.show === "out" ? none : undefined,
      ),
    )
    .orderBy(desc(products.featured), desc(products.createdAt), asc(products.id))
    .limit(PRODUCTS_PER_PAGE + 1)
    .offset(((o.page ?? 1) - 1) * PRODUCTS_PER_PAGE);
  return { products: rows.slice(0, PRODUCTS_PER_PAGE), hasMore: rows.length > PRODUCTS_PER_PAGE };
}

export async function productCounts(tx: Tx, orgId: string) {
  const rows = await tx.select({ category: products.category, live: products.live, n: count() }).from(products).where(eq(products.orgId, orgId)).groupBy(products.category, products.live);
  const categories = new Map<string, number>();
  for (const r of rows) if (r.category) categories.set(r.category, (categories.get(r.category) ?? 0) + r.n);
  return { total: rows.reduce((n, r) => n + r.n, 0), live: rows.reduce((n, r) => n + (r.live ? r.n : 0), 0), categories };
}

export async function getProduct(tx: Tx, orgId: string, productId: string) {
  const [row] = await tx.select().from(products).where(mine(orgId, productId));
  return row ?? null;
}

/** How many more products fit. `limited`: on the Free plan. */
async function room(tx: Tx, orgId: string, limited: boolean) {
  await lock(tx, orgId);
  const [r] = await tx.select({ n: count() }).from(products).where(eq(products.orgId, orgId));
  return (limited ? FREE_CATALOGUE_PRODUCTS : MAX_PRODUCTS) - r.n;
}
const full = (limited: boolean) => new ProductError(limited ? "free_limit" : "too_many");

/** The same category however it's typed: "taps" joins "Taps". */
async function sameCategory(tx: Tx, orgId: string, category: string | null) {
  if (!category) return null;
  const [r] = await tx.select({ category: products.category }).from(products).where(and(eq(products.orgId, orgId), eq(sql`lower(${products.category})`, category.toLowerCase()))).limit(1);
  return r?.category ?? category;
}

export async function createProduct(tx: Tx, orgId: string, input: ProductInput, limited: boolean): Promise<string> {
  if ((await room(tx, orgId, limited)) < 1) throw full(limited);
  const [row] = await tx.insert(products).values({ ...input, category: await sameCategory(tx, orgId, input.category), orgId }).returning({ id: products.id });
  return row.id;
}

export async function updateProduct(tx: Tx, orgId: string, productId: string, input: ProductInput): Promise<void> {
  // Renaming the only product in a category is how its capitals get fixed, so don't match it to itself.
  const [current] = await tx.select({ category: products.category }).from(products).where(mine(orgId, productId));
  const category = current?.category?.toLowerCase() === input.category?.toLowerCase() ? input.category : await sameCategory(tx, orgId, input.category);
  const rows = await tx.update(products).set({ ...input, category }).where(mine(orgId, productId)).returning({ id: products.id });
  if (rows.length === 0) throw new ProductError("not_found");
}

export async function setProductLive(tx: Tx, orgId: string, productId: string, live: boolean): Promise<void> {
  const rows = await tx.update(products).set({ live }).where(mine(orgId, productId)).returning({ id: products.id });
  if (rows.length === 0) throw new ProductError("not_found");
}

/** A copy to change, as a draft. Photos and files stay with the first one: files belong to one product. */
export async function copyProduct(tx: Tx, orgId: string, productId: string, limited: boolean): Promise<string> {
  const p = await getProduct(tx, orgId, productId);
  if (!p) throw new ProductError("not_found");
  if ((await room(tx, orgId, limited)) < 1) throw full(limited);
  const { id: _id, createdAt: _c, updatedAt: _u, photos: _p, docs: _d, ...rest } = p;
  const [row] = await tx
    .insert(products)
    .values({ ...rest, name: `${p.name.slice(0, TEXT.name - 7)} (copy)`, options: p.options.map((o) => ({ ...o, id: randomUUID() })), live: false, featured: false })
    .returning({ id: products.id });
  return row.id;
}

/** Returns the storage keys of its files, to delete. */
export async function deleteProduct(tx: Tx, orgId: string, productId: string): Promise<string[]> {
  const [row] = await tx.delete(products).where(mine(orgId, productId)).returning({ photos: products.photos, docs: products.docs });
  if (!row) throw new ProductError("not_found");
  return [...row.photos.flatMap((p) => [p.key, p.thumb]), ...row.docs.map((d) => d.key)];
}

const forUpdate = async (tx: Tx, orgId: string, productId: string) => {
  const [row] = await tx.select({ photos: products.photos, docs: products.docs }).from(products).where(mine(orgId, productId)).for("update");
  if (!row) throw new ProductError("not_found");
  return row;
};

export async function addProductPhoto(tx: Tx, orgId: string, productId: string, photo: ProductPhoto): Promise<ProductPhoto[]> {
  const { photos } = await forUpdate(tx, orgId, productId);
  if (photos.length >= MAX_PRODUCT_PHOTOS) throw new ProductError("too_many_photos");
  const next = [...photos, photo];
  await tx.update(products).set({ photos: next }).where(mine(orgId, productId));
  return next;
}

/** Make a photo the first one, the one shown in the list. */
export async function leadProductPhoto(tx: Tx, orgId: string, productId: string, key: string): Promise<ProductPhoto[]> {
  const { photos } = await forUpdate(tx, orgId, productId);
  const next = [...photos.filter((p) => p.key === key), ...photos.filter((p) => p.key !== key)];
  await tx.update(products).set({ photos: next }).where(mine(orgId, productId));
  return next;
}

export async function removeProductPhoto(tx: Tx, orgId: string, productId: string, key: string): Promise<{ photos: ProductPhoto[]; removed: string[] }> {
  const { photos } = await forUpdate(tx, orgId, productId);
  const next = photos.filter((p) => p.key !== key);
  await tx.update(products).set({ photos: next }).where(mine(orgId, productId));
  return { photos: next, removed: photos.filter((p) => p.key === key).flatMap((p) => [p.key, p.thumb]) };
}

export async function addProductDoc(tx: Tx, orgId: string, productId: string, doc: ProductDoc): Promise<ProductDoc[]> {
  const { docs } = await forUpdate(tx, orgId, productId);
  if (docs.length >= MAX_PRODUCT_DOCS) throw new ProductError("too_many_docs");
  const next = [...docs, doc];
  await tx.update(products).set({ docs: next }).where(mine(orgId, productId));
  return next;
}

export async function removeProductDoc(tx: Tx, orgId: string, productId: string, key: string): Promise<{ docs: ProductDoc[]; removed: string[] }> {
  const { docs } = await forUpdate(tx, orgId, productId);
  const next = docs.filter((d) => d.key !== key);
  await tx.update(products).set({ docs: next }).where(mine(orgId, productId));
  return { docs: next, removed: docs.filter((d) => d.key === key).map((d) => d.key) };
}

export async function productKeys(tx: Tx, orgId: string): Promise<Set<string>> {
  const rows = await tx.select({ name: products.name }).from(products).where(eq(products.orgId, orgId));
  return new Set(rows.map((r) => productKey(r.name)));
}

export async function importProducts(tx: Tx, orgId: string, rows: ProductInput[], limited: boolean): Promise<number> {
  if (rows.length === 0) return 0;
  if ((await room(tx, orgId, limited)) < rows.length) throw full(limited);
  const known = new Map([...(await productCounts(tx, orgId)).categories.keys()].map((c) => [c.toLowerCase(), c]));
  const values = rows.map((r) => {
    if (r.category && !known.has(r.category.toLowerCase())) known.set(r.category.toLowerCase(), r.category);
    return { ...r, category: r.category ? known.get(r.category.toLowerCase())! : null, orgId };
  });
  for (let i = 0; i < values.length; i += 200) await tx.insert(products).values(values.slice(i, i + 200));
  return values.length;
}

// ── Settings ─────────────────────────────────────────────────────────────────

export async function getCatalogue(tx: Tx, orgId: string) {
  const [o] = await tx
    .select({
      name: organizations.name,
      tradingName: organizations.tradingName,
      logoUrl: organizations.logoUrl,
      brandColour: organizations.brandColour,
      email: organizations.contactEmail,
      phone: organizations.contactPhone,
      vatBps: organizations.defaultVatRateBps,
      slug: organizations.catalogueSlug,
      live: organizations.catalogueLive,
      settings: organizations.catalogue,
    })
    .from(organizations)
    .where(eq(organizations.id, orgId));
  const { settings, vatBps, slug, live, ...company } = o;
  return { company, vatBps, slug, live, settings: { ...defaultCatalogue(vatBps > 0), ...settings } satisfies CatalogueSettings, suggestedSlug: slug ?? slugFrom(o.tradingName ?? o.name) };
}
export type Catalogue = Awaited<ReturnType<typeof getCatalogue>>;

const isUnique = (error: unknown) => (error as { cause?: { code?: string } })?.cause?.code === "23505";

export async function saveCatalogue(tx: Tx, orgId: string, input: { slug: string; live: boolean; settings: CatalogueSettings }): Promise<void> {
  try {
    await tx.update(organizations).set({ catalogueSlug: input.slug, catalogueLive: input.live, catalogue: input.settings }).where(eq(organizations.id, orgId));
  } catch (error) {
    if (isUnique(error)) throw new ProductError("slug_taken");
    throw error;
  }
}

/** Rename a category, or join it to another by giving it that one's name. */
export async function renameCategory(tx: Tx, orgId: string, from: string, to: string): Promise<void> {
  await lock(tx, orgId);
  await tx.update(products).set({ category: to }).where(and(eq(products.orgId, orgId), eq(sql`lower(${products.category})`, from.toLowerCase())));
  const { settings } = await getCatalogue(tx, orgId);
  const order = settings.categories.map((c) => (c.toLowerCase() === from.toLowerCase() ? to : c));
  await tx.update(organizations).set({ catalogue: { ...settings, categories: [...new Set(order)] } }).where(eq(organizations.id, orgId));
}

// ── What the public sees ─────────────────────────────────────────────────────

/** Everything on show, in order. `limited`: the company is on the Free plan, so only the first few. */
export async function publicCatalogue(tx: Tx, orgId: string, limited: boolean) {
  const c = await getCatalogue(tx, orgId);
  const rows = await tx
    .select({ id: products.id, name: products.name, category: products.category, brand: products.brand, sku: products.sku, unit: products.unit, pricePence: products.pricePence, stock: products.stock, optionLabel: products.optionLabel, options: products.options, photos: products.photos, featured: products.featured })
    .from(products)
    .where(and(eq(products.orgId, orgId), eq(products.live, true)))
    .orderBy(desc(products.featured), desc(products.createdAt), asc(products.id))
    .limit(limited ? FREE_CATALOGUE_PRODUCTS : MAX_PRODUCTS);
  const list = rows.map(
    ({ photos, ...p }): CatalogueProduct => ({
      ...p,
      pricePence: c.settings.showPrices ? p.pricePence : null,
      stock: c.settings.showStock ? p.stock : null,
      options: p.options.map((o) => publicOption(o, c.settings)),
      photo: photos[0]?.thumb ?? null,
    }),
  );
  return {
    // Logo and colours come with the paid plans, like on quotes.
    company: limited ? { ...c.company, logoUrl: null, brandColour: null } : c.company,
    settings: { title: c.settings.title, intro: c.settings.intro, vat: c.settings.vat, showPrices: c.settings.showPrices, findable: c.settings.findable },
    vatBps: c.vatBps,
    categories: orderCategories(list.flatMap((p) => p.category ?? []), c.settings.categories),
    products: list,
  };
}
export type PublicCatalogue = Awaited<ReturnType<typeof publicCatalogue>>;

/** The rest of one product that's on show: its description, photos and data sheets. */
export async function publicProductDetail(tx: Tx, orgId: string, productId: string) {
  const [row] = await tx
    .select({ description: products.description, size: products.size, leadTime: products.leadTime, photos: products.photos, docs: products.docs })
    .from(products)
    .where(and(mine(orgId, productId), eq(products.live, true)));
  return row ?? null;
}

// ── Baskets ──────────────────────────────────────────────────────────────────

/** Baskets saved in the last `minutes`, to slow down floods. */
export async function recentBaskets(tx: Tx, orgId: string, minutes: number): Promise<number> {
  const [r] = await tx.select({ n: count() }).from(productBaskets).where(and(eq(productBaskets.orgId, orgId), gte(productBaskets.createdAt, sql`now() - make_interval(mins => ${minutes})`)));
  return r.n;
}

export type BasketDetails = { name?: string; email?: string; phone?: string; note?: string };

/**
 * Save a basket under a new code. Names and prices come from the catalogue as it is now, never from the
 * browser; anything no longer on show is dropped. The company is told when somebody leaves their details.
 */
export async function saveBasket(tx: Tx, orgId: string, input: { lines: BasketLineInput[] } & BasketDetails, limited: boolean): Promise<{ id: string; code: string; dropped: number }> {
  const c = await publicCatalogue(tx, orgId, limited);
  const byId = new Map(c.products.map((p) => [p.id, p]));
  const merged = new Map<string, BasketLineInput>();
  for (const l of input.lines) {
    const key = `${l.productId}:${l.optionId ?? ""}`;
    merged.set(key, { ...l, qty: Math.min(9_999, l.qty + (merged.get(key)?.qty ?? 0)) });
  }
  const lines = [...merged.values()].flatMap((l): BasketContent["lines"] => {
    const p = byId.get(l.productId);
    const option = p?.options.find((o) => o.id === l.optionId);
    if (!p || (p.options.length > 0 && !option) || (p.options.length === 0 && l.optionId)) return [];
    return [{ productId: p.id, optionId: option?.id ?? null, name: p.name, option: option?.name ?? null, sku: option?.sku ?? p.sku, unit: p.unit, qty: l.qty, pricePence: unitPrice(p, option) }];
  });
  if (lines.length === 0) throw new ProductError("empty_basket");
  const content: BasketContent = { lines, vat: c.settings.vat, vatBps: c.vatBps };
  const note = input.note || null;
  for (let i = 0; i < 5; i++) {
    const code = codeFromBytes(randomBytes(64));
    if (!code) continue;
    const [row] = await tx
      .insert(productBaskets)
      .values({ orgId, code, content, name: input.name ?? null, email: input.email ?? null, phone: input.phone ?? null, note })
      .onConflictDoNothing()
      .returning({ id: productBaskets.id });
    if (!row) continue;
    if (input.name || input.email || input.phone || note) {
      await notify(tx, orgId, await membersWithRoles(tx, orgId, ["admin", "office"]), {
        kind: "basket_saved",
        title: `${input.name ?? "Someone"} saved a basket: ${lines.length} ${lines.length === 1 ? "product" : "products"}`,
        body: note ?? `Code ${formatCode(code)}`,
        href: `/app/products/baskets/${row.id}`,
      });
    }
    return { id: row.id, code, dropped: merged.size - lines.length };
  }
  throw new Error("Couldn't make a basket code");
}

/** A saved basket for anyone with its link: what's in it, never who saved it. */
export async function publicBasket(tx: Tx, orgId: string, code: string) {
  const [row] = await tx.select({ code: productBaskets.code, content: productBaskets.content, createdAt: productBaskets.createdAt }).from(productBaskets).where(and(eq(productBaskets.orgId, orgId), eq(productBaskets.code, code)));
  return row ?? null;
}

export const BASKETS_PER_PAGE = 50;
export async function listBaskets(tx: Tx, orgId: string, o: { details?: boolean; page?: number } = {}) {
  const rows = await tx
    .select({ id: productBaskets.id, code: productBaskets.code, content: productBaskets.content, name: productBaskets.name, email: productBaskets.email, phone: productBaskets.phone, note: productBaskets.note, openedAt: productBaskets.openedAt, createdAt: productBaskets.createdAt, quoteId: productBaskets.quoteId, quoteNumber: quotes.number })
    .from(productBaskets)
    .leftJoin(quotes, and(eq(quotes.orgId, productBaskets.orgId), eq(quotes.id, productBaskets.quoteId)))
    .where(and(eq(productBaskets.orgId, orgId), o.details ? sql`coalesce(${productBaskets.name}, ${productBaskets.email}, ${productBaskets.phone}, ${productBaskets.note}) is not null` : undefined))
    .orderBy(desc(productBaskets.createdAt), desc(productBaskets.id))
    .limit(BASKETS_PER_PAGE + 1)
    .offset(((o.page ?? 1) - 1) * BASKETS_PER_PAGE);
  return { baskets: rows.slice(0, BASKETS_PER_PAGE), hasMore: rows.length > BASKETS_PER_PAGE };
}

export async function basketIdByCode(tx: Tx, orgId: string, code: string): Promise<string | null> {
  const [row] = await tx.select({ id: productBaskets.id }).from(productBaskets).where(and(eq(productBaskets.orgId, orgId), eq(productBaskets.code, code)));
  return row?.id ?? null;
}

/** For the company: the basket, who left it, and its products as they are now (for photos and stock). */
export async function getBasket(tx: Tx, orgId: string, basketId: string) {
  const [row] = await tx
    .select({ basket: productBaskets, quoteNumber: quotes.number })
    .from(productBaskets)
    .leftJoin(quotes, and(eq(quotes.orgId, productBaskets.orgId), eq(quotes.id, productBaskets.quoteId)))
    .where(and(eq(productBaskets.orgId, orgId), eq(productBaskets.id, basketId)));
  if (!row) return null;
  if (!row.basket.openedAt) await tx.update(productBaskets).set({ openedAt: new Date() }).where(and(eq(productBaskets.orgId, orgId), eq(productBaskets.id, basketId)));
  const ids = [...new Set(row.basket.content.lines.map((l) => l.productId))];
  const now = await tx.select({ id: products.id, photos: products.photos, stock: products.stock, options: products.options }).from(products).where(and(eq(products.orgId, orgId), inArray(products.id, ids)));
  return { ...row.basket, quoteNumber: row.quoteNumber, products: new Map(now.map((p) => [p.id, p])), client: await clientByEmail(tx, orgId, row.basket.email) };
}

export async function deleteBasket(tx: Tx, orgId: string, basketId: string): Promise<void> {
  const rows = await tx.delete(productBaskets).where(and(eq(productBaskets.orgId, orgId), eq(productBaskets.id, basketId))).returning({ id: productBaskets.id });
  if (rows.length === 0) throw new ProductError("not_found");
}

async function clientByEmail(tx: Tx, orgId: string, email: string | null) {
  if (!email) return null;
  const [c] = await tx.select({ id: clients.id, name: clients.name }).from(clients).where(and(eq(clients.orgId, orgId), isNull(clients.archivedAt), eq(sql`lower(${clients.email})`, email.toLowerCase()))).limit(1);
  return c ?? null;
}

/**
 * Put a basket on a quote as its own section: a new one, or a draft. Prices are the ones the person saw,
 * before VAT, with no markup on top. Where they saw none, it's today's price, or £0 for someone to price.
 */
export async function basketToQuote(tx: Tx, orgId: string, input: BasketToQuoteInput): Promise<string> {
  const [basket] = await tx.select().from(productBaskets).where(and(eq(productBaskets.orgId, orgId), eq(productBaskets.id, input.basketId))).for("update");
  if (!basket) throw new ProductError("not_found");
  const { target } = input;
  let quoteId: string;
  if ("quoteId" in target) quoteId = target.quoteId;
  else {
    let clientId: string;
    if ("clientId" in target) clientId = target.clientId;
    else {
      const known = await clientByEmail(tx, orgId, basket.email);
      if (!known && !basket.name) throw new ProductError("no_name");
      clientId = known?.id ?? (await createClient(tx, orgId, { name: basket.name!, email: basket.email ?? undefined, phone: basket.phone ?? undefined, source: "Product catalogue" }));
    }
    quoteId = await createQuote(tx, orgId, { clientId, title: target.title });
  }
  const loaded = await getQuote(tx, orgId, quoteId);
  if (!loaded) throw new QuoteError("not_found");
  const unpriced = [...new Set(basket.content.lines.flatMap((l) => (l.pricePence === null ? [l.productId] : [])))];
  const today = new Map(unpriced.length ? (await tx.select().from(products).where(and(eq(products.orgId, orgId), inArray(products.id, unpriced)))).map((p) => [p.id, p]) : []);
  const priceOf = (l: BasketContent["lines"][number]) => {
    const p = today.get(l.productId);
    return l.pricePence ?? (p ? unitPrice(p, p.options.find((o) => o.id === l.optionId)) : null) ?? 0;
  };
  const sectionId = randomUUID();
  const ops: QuoteOp[] = [{ op: "addSection", sectionId, name: "Products", position: loaded.sections.length }];
  basket.content.lines.forEach((l, position) => {
    ops.push({
      op: "addLine",
      sectionId,
      lineId: randomUUID(),
      position,
      line: { kind: "normal", name: (l.option ? `${l.name}, ${l.option}` : l.name).slice(0, TEXT.line), qty: l.qty, unit: l.unit, ratePence: priceOf(l), markupBps: 0, note: l.sku ? `Code ${l.sku}` : undefined, noteVisible: Boolean(l.sku) },
    });
  });
  // A new quote starts with an empty section, which isn't needed once the products are in.
  if (!("quoteId" in target)) ops.push(...loaded.sections.map((s): QuoteOp => ({ op: "removeSection", sectionId: s.id })));
  await saveQuote(tx, orgId, { quoteId, baseVersion: loaded.quote.version, ops });
  await tx.update(productBaskets).set({ quoteId }).where(and(eq(productBaskets.orgId, orgId), eq(productBaskets.id, basket.id)));
  return quoteId;
}
