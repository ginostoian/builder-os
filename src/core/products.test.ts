import { describe, expect, it } from "vitest";
import { planProductImport, PRODUCT_TEMPLATE, productKey } from "./product-import";
import { basketTotal, catalogueFile, CODE_ALPHABET, codeFromBytes, EMPTY_PRODUCT, formatCode, inkOn, orderCategories, parseCode, priceFrom, productInput, shownPrice, slugFrom, stockState, totalStock, unitPrice, type ProductOption } from "./products";

const ID = (n: number) => `00000000-0000-4000-8000-00000000000${n}`;
const option = (n: number, over: Partial<ProductOption> = {}): ProductOption => ({ id: ID(n), name: `Option ${n}`, pricePence: null, stock: null, sku: null, ...over });
const product = (over: object = {}) => ({ pricePence: 1_000 as number | null, stock: null as number | null, options: [] as ProductOption[], ...over });

describe("prices", () => {
  it("shows the price with VAT, before VAT, or as it is", () => {
    expect(shownPrice(1_999, "inc", 2_000)).toBe(2_399);
    expect(shownPrice(1_999, "ex", 2_000)).toBe(1_999);
    expect(shownPrice(1_999, "none", 2_000)).toBe(1_999);
  });
  it("uses an option's own price, else the product's", () => {
    expect(unitPrice(product(), option(1, { pricePence: 0 }))).toBe(0);
    expect(unitPrice(product(), option(1))).toBe(1_000);
    expect(unitPrice(product({ pricePence: null }), null)).toBeNull();
  });
  it("says “from” only when options really differ", () => {
    expect(priceFrom(product())).toEqual({ pence: 1_000, from: false });
    expect(priceFrom(product({ options: [option(1), option(2)] }))).toEqual({ pence: 1_000, from: false });
    expect(priceFrom(product({ options: [option(1), option(2, { pricePence: 800 })] }))).toEqual({ pence: 800, from: true });
    expect(priceFrom(product({ pricePence: null, options: [option(1), option(2, { pricePence: 800 })] }))).toEqual({ pence: 800, from: true });
    expect(priceFrom(product({ pricePence: null, options: [option(1)] }))).toBeNull();
  });
  it("adds up a basket as it was shown, and counts what has no price", () => {
    expect(basketTotal({ lines: [{ qty: 3, pricePence: 1_999 }, { qty: 2, pricePence: null }], vat: "inc", vatBps: 2_000 })).toEqual({ pence: 7_197, unpriced: 1 });
  });
});

describe("stock", () => {
  it("adds options up, unless one isn't counted", () => {
    expect(totalStock(product({ stock: 9, options: [option(1, { stock: 2 }), option(2, { stock: 0 })] }))).toBe(2);
    expect(totalStock(product({ options: [option(1, { stock: 2 }), option(2)] }))).toBeNull();
    expect([null, 0, 5, 6].map(stockState)).toEqual([null, "out", "low", "in"]);
  });
});

describe("products", () => {
  it("refuses two options with the same name or id", () => {
    const p = { ...EMPTY_PRODUCT, name: "Tap" };
    expect(productInput.safeParse({ ...p, options: [option(1), option(2)] }).success).toBe(true);
    expect(productInput.safeParse({ ...p, options: [option(1), option(1, { name: "Other" })] }).success).toBe(false);
    expect(productInput.safeParse({ ...p, options: [option(1, { name: "Red" }), option(2, { name: "red " })] }).success).toBe(false);
    expect(productInput.safeParse({ ...p, orgId: ID(1) }).success).toBe(false);
  });
  it("orders categories the company's way, then A to Z", () => {
    expect(orderCategories(["Taps", "Baths", "Floors", "Taps"], ["floors", "Taps"])).toEqual(["Floors", "Taps", "Baths"]);
  });
});

describe("links and codes", () => {
  it("makes a tidy link from a company name", () => {
    expect(slugFrom("Hale & Sons Ltd.")).toBe("hale-and-sons");
    expect(slugFrom("O’Brien’s Café Limited")).toBe("obriens-cafe");
    expect(slugFrom("★")).toBe("our-catalogue");
    expect(slugFrom("x".repeat(90))).toHaveLength(50);
  });
  it("reads a code however it's typed, and nothing else", () => {
    const code = codeFromBytes(new Uint8Array(64).map((_, i) => i * 37))!;
    expect(code).toHaveLength(7);
    expect([...code].every((c) => CODE_ALPHABET.includes(c))).toBe(true);
    expect(parseCode(` ${formatCode(code).toLowerCase()} `)).toBe(code);
    expect(parseCode("ACD-EF")).toBeNull();
    expect(parseCode("OOO-OOOO")).toBeNull();
    expect(codeFromBytes(new Uint8Array(20).fill(255))).toBeNull();
  });
  it("only ever links to catalogue files", () => {
    const key = (area: string) => `orgs/${ID(1)}/${area}/abcdefghijklmnopqrst.webp`;
    expect(catalogueFile(key("catalogue"))).toBe(`/files/${key("catalogue")}`);
    expect(catalogueFile(key("receipts"))).toBeNull();
  });
  it("picks a readable colour for text on the brand colour", () => {
    expect(inkOn("#2B3A33")).toBe("#ffffff");
    expect(inkOn("#F5D90A")).toBe("#10100f");
  });
});

describe("import", () => {
  let n = 0;
  const plan = (text: string, existing: string[] = []) => planProductImport(text, new Set(existing), () => ID(++n % 10));
  it("reads the template, joining rows with the same name into options", () => {
    const p = plan(PRODUCT_TEMPLATE);
    if (!p.ok) throw new Error(p.error);
    expect(p.counts).toEqual({ new: 3, duplicate: 0, error: 0 });
    const [floor, tap, radiator] = p.rows.map((r) => (r.status === "new" ? r.value : null)!);
    expect(floor).toMatchObject({ pricePence: 4_250, stock: 120, unit: "m²", options: [] });
    expect(tap).toMatchObject({ pricePence: null, stock: null });
    expect(radiator).toMatchObject({ pricePence: null, optionLabel: "Option", options: [{ name: "White 600 mm", pricePence: 18_900, stock: 4, sku: "RAD-600-W" }, { name: "Black 600 mm", pricePence: 23_500 }] });
  });
  it("skips what's there, and says what's wrong with the rest", () => {
    const p = plan("Product,Price,Colour,Stock,Shelf\nTap,10,,,A1\nBath,cheap,,,\nSink,5,,,\nSink,6,,,\n,4,,,\nDoor,1,Red,lots,", [productKey(" TAP")]);
    if (!p.ok) throw new Error(p.error);
    expect(p.ignoredColumns).toEqual(["Shelf"]);
    expect(p.rows.map((r) => r.status)).toEqual(["duplicate", "error", "error", "error", "error"]);
    expect(p.rows.flatMap((r) => (r.status === "error" ? r.errors : []))).toEqual(['Price "cheap" isn\'t an amount in pounds', "The same name is on several rows, so each one needs an option (such as a size or colour)", "Name is missing", 'Stock "lots" isn\'t a whole number']);
    expect(plan("price\n1").ok).toBe(false);
  });
});
