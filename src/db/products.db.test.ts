/** The product catalogue: what the public can see, baskets and their codes, limits, and keeping companies apart. */
import { randomUUID } from "node:crypto";
import { sql } from "drizzle-orm";
import { afterAll, beforeAll, expect, it } from "vitest";
import { defaultCatalogue, EMPTY_PRODUCT, type ProductInput } from "@/core/products";
import { appUrl } from "@/test/db-urls";
import { createClient } from "./clients";
import { exportClient } from "./export";
import { closeDb, findCatalogue, withTenant, type Tx } from "./index";
import { listNotifications } from "./notifications";
import { addProductPhoto, basketIdByCode, basketToQuote, copyProduct, createProduct, deleteProduct, getBasket, getCatalogue, getProduct, importProducts, listBaskets, listProducts, ProductError, publicBasket, publicCatalogue, publicProductDetail, renameCategory, saveBasket, saveCatalogue, setProductLive, updateProduct } from "./products";
import { createQuote, getQuote } from "./quotes";

const reason = (p: Promise<unknown>) => p.then(() => "ok", (e: unknown) => (e instanceof ProductError ? e.reason : String((e as { cause?: { code?: string } }).cause?.code ?? e)));
const product = (over: Partial<ProductInput> = {}): ProductInput => ({ ...EMPTY_PRODUCT, name: "Brass tap", pricePence: 10_000, live: true, ...over });
const slug = () => `test-${randomUUID().slice(0, 8)}`;

async function setUp() {
  const orgId = randomUUID();
  const run = <T>(fn: (tx: Tx) => Promise<T>) => withTenant(orgId, fn);
  const memberId = await run(async (tx) => {
    await tx.execute(sql`insert into organizations (id, clerk_org_id, name) values (${orgId}, ${"org_" + orgId.replaceAll("-", "")}, 'Hale & Sons Ltd')`);
    return (await tx.execute<{ id: string }>(sql`insert into members (org_id, clerk_user_id, role, name) values (${orgId}, ${"user_" + randomUUID().slice(0, 8)}, 'admin', 'Jo') returning id`))[0].id;
  });
  return { orgId, run, memberId };
}
const add = (o: Awaited<ReturnType<typeof setUp>>, over?: Partial<ProductInput>, limited = false) => o.run((tx) => createProduct(tx, o.orgId, product(over), limited));

beforeAll(() => {
  process.env.DATABASE_URL = appUrl();
});
afterAll(closeDb);

it("opens only while it's switched on, and a link belongs to one company", async () => {
  const [a, b] = [await setUp(), await setUp()];
  const link = slug();
  const settings = defaultCatalogue(true);
  expect(await a.run(async (tx) => (await getCatalogue(tx, a.orgId)).suggestedSlug)).toBe("hale-and-sons");
  await a.run((tx) => saveCatalogue(tx, a.orgId, { slug: link, live: false, settings }));
  expect(await findCatalogue(link)).toBeNull();
  await a.run((tx) => saveCatalogue(tx, a.orgId, { slug: link, live: true, settings }));
  expect(await findCatalogue(link)).toBe(a.orgId);
  expect(await findCatalogue("Not A Link!")).toBeNull();
  expect(await reason(b.run((tx) => saveCatalogue(tx, b.orgId, { slug: link, live: true, settings })))).toBe("slug_taken");
});

it("never shows drafts, or prices and stock that are switched off", async () => {
  const o = await setUp();
  const optionId = randomUUID();
  const shown = await add(o, { stock: 3, options: [{ id: optionId, name: "Chrome", pricePence: 9_000, stock: 1, sku: null }] });
  const draft = await add(o, { name: "Secret", live: false });
  await o.run((tx) => saveCatalogue(tx, o.orgId, { slug: slug(), live: true, settings: { ...defaultCatalogue(true), showPrices: false, showStock: false } }));
  const c = await o.run((tx) => publicCatalogue(tx, o.orgId, false));
  expect(c.products.map((p) => p.id)).toEqual([shown]);
  expect(c.products[0]).toMatchObject({ pricePence: null, stock: null, options: [{ name: "Chrome", pricePence: null, stock: null }] });
  expect(await o.run((tx) => publicProductDetail(tx, o.orgId, draft))).toBeNull();
  // The basket has no price either, but the quote gets the real one.
  const b = await o.run((tx) => saveBasket(tx, o.orgId, { lines: [{ productId: shown, optionId, qty: 2 }, { productId: draft, optionId: null, qty: 1 }], name: "Sarah" }, false));
  expect(b.dropped).toBe(1);
  expect((await o.run((tx) => publicBasket(tx, o.orgId, b.code)))!.content.lines).toMatchObject([{ name: "Brass tap", option: "Chrome", qty: 2, pricePence: null }]);
  const quoteId = await o.run((tx) => basketToQuote(tx, o.orgId, { basketId: b.id, target: { newClient: true, title: "Taps" } }));
  const q = (await o.run((tx) => getQuote(tx, o.orgId, quoteId)))!;
  expect(q.sections.map((s) => s.name)).toEqual(["Products"]);
  expect(q.sections[0].lines).toMatchObject([{ name: "Brass tap, Chrome", qty: 2, ratePence: 9_000 }]);
});

it("keeps a basket as it was saved, tells the company, and doesn't say who left it", async () => {
  const o = await setUp();
  const id = await add(o, { sku: "T1" });
  const b = await o.run((tx) => saveBasket(tx, o.orgId, { lines: [{ productId: id, optionId: null, qty: 1 }, { productId: id, optionId: null, qty: 2 }], email: "sarah@example.test", note: "For the ensuite" }, false));
  await o.run((tx) => updateProduct(tx, o.orgId, id, product({ name: "Renamed", pricePence: 99_999 })));
  const pub = await o.run((tx) => publicBasket(tx, o.orgId, b.code));
  expect(pub!.content.lines).toEqual([{ productId: id, optionId: null, name: "Brass tap", option: null, sku: "T1", unit: "each", qty: 3, pricePence: 10_000 }]);
  expect(JSON.stringify(pub)).not.toContain("sarah");
  expect((await o.run((tx) => listNotifications(tx, o.orgId, o.memberId))).items).toMatchObject([{ kind: "basket_saved", href: `/app/products/baskets/${b.id}` }]);
  expect(await o.run((tx) => basketIdByCode(tx, o.orgId, b.code))).toBe(b.id);
  // Without a name there's nobody to make a client of, until that email belongs to one.
  expect(await reason(o.run((tx) => basketToQuote(tx, o.orgId, { basketId: b.id, target: { newClient: true, title: "x" } })))).toBe("no_name");
  const clientId = await o.run((tx) => createClient(tx, o.orgId, { name: "Sarah", email: "sarah@example.test" }));
  expect((await o.run((tx) => getBasket(tx, o.orgId, b.id)))!.client?.id).toBe(clientId);
  const quoteId = await o.run((tx) => createQuote(tx, o.orgId, { clientId, title: "Ensuite" }));
  await o.run((tx) => basketToQuote(tx, o.orgId, { basketId: b.id, target: { quoteId } }));
  const q = (await o.run((tx) => getQuote(tx, o.orgId, quoteId)))!;
  expect(q.sections.map((s) => s.name)).toEqual(["Works", "Products"]);
  expect(q.sections[1].lines).toMatchObject([{ name: "Brass tap", qty: 3, ratePence: 10_000, markupBps: 0, note: "Code T1" }]);
  // Someone's anonymous basket is quiet, but still listed.
  await o.run((tx) => saveBasket(tx, o.orgId, { lines: [{ productId: id, optionId: null, qty: 1 }] }, false));
  expect((await o.run((tx) => listNotifications(tx, o.orgId, o.memberId))).items).toHaveLength(1);
  expect((await o.run((tx) => listBaskets(tx, o.orgId))).baskets).toHaveLength(2);
  expect((await o.run((tx) => listBaskets(tx, o.orgId, { details: true }))).baskets).toHaveLength(1);
  const tables = (await o.run((tx) => exportClient(tx, o.orgId, clientId)))!;
  expect(tables.find((t) => t.name === "product_baskets")?.rows).toHaveLength(1);
});

it("needs an option when there are options, and refuses an empty basket", async () => {
  const o = await setUp();
  const id = await add(o, { options: [{ id: randomUUID(), name: "Red", pricePence: null, stock: null, sku: null }] });
  expect(await reason(o.run((tx) => saveBasket(tx, o.orgId, { lines: [{ productId: id, optionId: null, qty: 1 }] }, false)))).toBe("empty_basket");
  expect(await reason(o.run((tx) => saveBasket(tx, o.orgId, { lines: [{ productId: id, optionId: randomUUID(), qty: 1 }] }, false)))).toBe("empty_basket");
});

it("holds 10 products on Free, and shows no more than that after a downgrade", async () => {
  const o = await setUp();
  await o.run((tx) => importProducts(tx, o.orgId, Array.from({ length: 12 }, (_, i) => product({ name: `P${i}`, category: i % 2 ? "Taps" : "taps" })), false));
  expect(await reason(add(o, {}, true))).toBe("free_limit");
  expect(await reason(o.run(async (tx) => copyProduct(tx, o.orgId, (await listProducts(tx, o.orgId)).products[0].id, true)))).toBe("free_limit");
  const c = await o.run((tx) => publicCatalogue(tx, o.orgId, true));
  expect(c.products).toHaveLength(10);
  expect(c.categories).toEqual(["taps"]);
  await o.run((tx) => renameCategory(tx, o.orgId, "taps", "Taps & mixers"));
  expect((await o.run((tx) => publicCatalogue(tx, o.orgId, false))).categories).toEqual(["Taps & mixers"]);
});

it("keeps companies apart", async () => {
  const [a, b] = [await setUp(), await setUp()];
  const id = await add(a);
  await a.run((tx) => addProductPhoto(tx, a.orgId, id, { key: "k", thumb: "t" }));
  expect(await b.run((tx) => getProduct(tx, a.orgId, id))).toBeNull();
  expect(await reason(b.run((tx) => setProductLive(tx, b.orgId, id, false)))).toBe("not_found");
  expect(await reason(b.run((tx) => deleteProduct(tx, a.orgId, id)))).toBe("not_found");
  expect(await reason(b.run((tx) => saveBasket(tx, b.orgId, { lines: [{ productId: id, optionId: null, qty: 1 }] }, false)))).toBe("empty_basket");
  const saved = await a.run((tx) => saveBasket(tx, a.orgId, { lines: [{ productId: id, optionId: null, qty: 1 }] }, false));
  expect(await b.run((tx) => publicBasket(tx, a.orgId, saved.code))).toBeNull();
  expect(await a.run((tx) => deleteProduct(tx, a.orgId, id))).toEqual(["k", "t"]);
});
