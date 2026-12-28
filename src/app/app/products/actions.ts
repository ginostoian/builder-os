"use server";

import { randomUUID } from "node:crypto";
import { revalidatePath } from "next/cache";
import { getActionSession, withSession, type Session } from "@/auth/session";
import { planProductImport, type ProductImportPlan } from "@/core/product-import";
import { basketToQuoteInput, catalogueSettings, catalogueSlug, MAX_PRODUCTS, MAX_PRODUCT_DOCS, MAX_PRODUCT_PHOTOS, parseCode, productInput, type ProductDoc, type ProductPhoto } from "@/core/products";
import { can } from "@/core/roles";
import { id, singleLine } from "@/core/schemas";
import { TEXT } from "@/core/limits";
import { addProductDoc, addProductPhoto, basketIdByCode, basketToQuote, copyProduct, createProduct, deleteBasket, deleteProduct, importProducts, leadProductPhoto, ProductError, productKeys, removeProductDoc, removeProductPhoto, renameCategory, saveCatalogue, setProductLive, updateProduct, type ProductErrorReason } from "@/db/products";
import { QuoteError } from "@/db/quotes";
import type { Tx } from "@/db";
import { deleteObjects, FREE_LIMIT_MESSAGE, storeProductDoc, storeProductPhoto } from "@/server/catalogue";
import { hasFeature } from "@/server/plan";
import { QUOTE_MESSAGES } from "@/server/quote-messages";

export type ProductResult<T = object> = ({ ok: true } & T) | { ok: false; message: string; field?: string };

const NOT_ALLOWED = "Your role can't change the product catalogue.";
const MESSAGES: Record<ProductErrorReason, string> = {
  not_found: "This no longer exists. Refresh the page.",
  too_many: `A catalogue holds up to ${MAX_PRODUCTS.toLocaleString("en-GB")} products.`,
  free_limit: FREE_LIMIT_MESSAGE,
  too_many_photos: `Up to ${MAX_PRODUCT_PHOTOS} photos for each product.`,
  too_many_docs: `Up to ${MAX_PRODUCT_DOCS} files for each product.`,
  slug_taken: "Another company already uses that link. Try adding your town.",
  empty_basket: "There's nothing in this basket any more.",
  no_name: "They didn't leave a name, so choose a client.",
};

/** Run a change for someone who may make it, and turn its errors into messages. */
async function change<T extends object>(run: (tx: Tx, s: Session) => Promise<T>, support?: string): Promise<ProductResult<T>> {
  const session = await getActionSession(support);
  if (!can(session.role, "products.edit")) return { ok: false, message: NOT_ALLOWED };
  try {
    const value = await withSession(session, (tx) => run(tx, session));
    revalidatePath("/app/products", "layout");
    return { ok: true, ...value };
  } catch (error) {
    if (error instanceof ProductError) return { ok: false, message: MESSAGES[error.reason], field: error.reason === "slug_taken" ? "slug" : undefined };
    if (error instanceof QuoteError) return { ok: false, message: QUOTE_MESSAGES[error.reason] };
    throw error;
  }
}
const limited = async () => !(await hasFeature("unlimited_quotes"));
const bad = (message = MESSAGES.not_found) => ({ ok: false as const, message });

const FIELDS: Record<string, string> = { name: "the name", category: "the category", description: "the description", unit: "what it's sold by", pricePence: "the price", stock: "the stock", options: "the options", size: "the size", brand: "the brand", sku: "the product code", leadTime: "the lead time" };

/** Save a product: a new one when there's no id. */
export async function saveProductAction(productId: string | null, input: unknown): Promise<ProductResult<{ id: string }>> {
  if (productId !== null && !id.safeParse(productId).success) return bad();
  const p = productInput.safeParse(input);
  if (!p.success) {
    const issue = p.error.issues[0];
    const field = String(issue?.path[0] ?? "");
    return { ok: false, field, message: issue?.code === "custom" && field === "options" ? `${issue.message}.` : `Check ${FIELDS[field] ?? "what you've entered"}.` };
  }
  const onFree = productId === null && (await limited());
  return change(async (tx, s) => {
    if (productId === null) return { id: await createProduct(tx, s.orgId, p.data, onFree) };
    await updateProduct(tx, s.orgId, productId, p.data);
    return { id: productId };
  }, "Added or changed products");
}

export async function setProductLiveAction(productId: string, live: boolean): Promise<ProductResult> {
  if (!id.safeParse(productId).success) return bad();
  return change(async (tx, s) => (await setProductLive(tx, s.orgId, productId, live === true), {}));
}

export async function copyProductAction(productId: string): Promise<ProductResult<{ id: string }>> {
  if (!id.safeParse(productId).success) return bad();
  const onFree = await limited();
  return change(async (tx, s) => ({ id: await copyProduct(tx, s.orgId, productId, onFree) }), "Added or changed products");
}

export async function deleteProductAction(productId: string): Promise<ProductResult> {
  if (!id.safeParse(productId).success) return bad();
  const r = await change(async (tx, s) => ({ keys: await deleteProduct(tx, s.orgId, productId) }));
  if (!r.ok) return r;
  await deleteObjects(r.keys);
  return { ok: true };
}

// ── Photos and files ─────────────────────────────────────────────────────────

export async function addPhotoAction(form: FormData): Promise<ProductResult<{ photos: ProductPhoto[] }>> {
  const productId = id.safeParse(form.get("productId"));
  const session = await getActionSession("read");
  if (!can(session.role, "products.edit")) return bad(NOT_ALLOWED);
  if (!productId.success) return bad();
  const stored = await storeProductPhoto(session.orgId, form.get("file"));
  if (!stored.ok) return stored;
  const r = await change(async (tx, s) => ({ photos: await addProductPhoto(tx, s.orgId, productId.data, stored.value) }), "Added or changed products");
  if (!r.ok) await deleteObjects([stored.value.key, stored.value.thumb]);
  return r;
}

export async function leadPhotoAction(productId: string, key: string): Promise<ProductResult<{ photos: ProductPhoto[] }>> {
  if (!id.safeParse(productId).success || typeof key !== "string") return bad();
  return change(async (tx, s) => ({ photos: await leadProductPhoto(tx, s.orgId, productId, key) }), "Added or changed products");
}

export async function removePhotoAction(productId: string, key: string): Promise<ProductResult<{ photos: ProductPhoto[] }>> {
  if (!id.safeParse(productId).success || typeof key !== "string") return bad();
  const r = await change((tx, s) => removeProductPhoto(tx, s.orgId, productId, key));
  if (!r.ok) return r;
  await deleteObjects(r.removed);
  return { ok: true, photos: r.photos };
}

export async function addDocAction(form: FormData): Promise<ProductResult<{ docs: ProductDoc[] }>> {
  const productId = id.safeParse(form.get("productId"));
  const session = await getActionSession("read");
  if (!can(session.role, "products.edit")) return bad(NOT_ALLOWED);
  if (!productId.success) return bad();
  const stored = await storeProductDoc(session.orgId, form.get("file"));
  if (!stored.ok) return stored;
  const r = await change(async (tx, s) => ({ docs: await addProductDoc(tx, s.orgId, productId.data, stored.value) }), "Added or changed products");
  if (!r.ok) await deleteObjects([stored.value.key]);
  return r;
}

export async function removeDocAction(productId: string, key: string): Promise<ProductResult<{ docs: ProductDoc[] }>> {
  if (!id.safeParse(productId).success || typeof key !== "string") return bad();
  const r = await change((tx, s) => removeProductDoc(tx, s.orgId, productId, key));
  if (!r.ok) return r;
  await deleteObjects(r.removed);
  return { ok: true, docs: r.docs };
}

// ── The catalogue ────────────────────────────────────────────────────────────

export async function saveCatalogueAction(input: { slug: unknown; live: unknown; settings: unknown }): Promise<ProductResult<{ slug: string }>> {
  const slug = catalogueSlug.safeParse(input?.slug);
  if (!slug.success) return { ok: false, field: "slug", message: "Use 3 to 50 letters, numbers and dashes for the link." };
  const settings = catalogueSettings.safeParse(input.settings);
  if (!settings.success) return { ok: false, message: "Check the title and introduction. One of them is too long." };
  return change(async (tx, s) => (await saveCatalogue(tx, s.orgId, { slug: slug.data, live: input.live === true, settings: settings.data }), { slug: slug.data }));
}

export async function renameCategoryAction(from: string, to: string): Promise<ProductResult> {
  const [a, b] = [singleLine(TEXT.name).safeParse(from), singleLine(TEXT.name).safeParse(to)];
  if (!a.success || !b.success) return bad("Give the category a name.");
  return change(async (tx, s) => (await renameCategory(tx, s.orgId, a.data, b.data), {}), "Added or changed products");
}

// ── Import ───────────────────────────────────────────────────────────────────

export async function previewProductImportAction(text: string): Promise<ProductImportPlan> {
  const session = await getActionSession("read");
  if (!can(session.role, "products.edit")) return { ok: false, error: NOT_ALLOWED };
  if (typeof text !== "string") return { ok: false, error: "That file couldn't be read." };
  return planProductImport(text, await withSession(session, (tx) => productKeys(tx, session.orgId)), randomUUID);
}

/** Checked again here: never trust the preview the browser saw. */
export async function importProductsAction(text: string, live: boolean): Promise<ProductResult<{ added: number; skipped: number; failed: number }>> {
  if (typeof text !== "string") return bad("That file couldn't be read.");
  const onFree = await limited();
  let problem = "";
  const r = await change(async (tx, s) => {
    const plan = planProductImport(text, await productKeys(tx, s.orgId), randomUUID);
    if (!plan.ok) return (problem = plan.error), { added: 0, skipped: 0, failed: 0 };
    const rows = plan.rows.flatMap((row) => (row.status === "new" ? [{ ...row.value, live: live === true }] : []));
    return { added: await importProducts(tx, s.orgId, rows, onFree), skipped: plan.counts.duplicate, failed: plan.counts.error };
  }, "Imported a product list");
  return problem ? bad(problem) : r;
}

// ── Baskets ──────────────────────────────────────────────────────────────────

/** The basket behind a code someone read out or sent. */
export async function findBasketAction(text: string): Promise<ProductResult<{ id: string }>> {
  const session = await getActionSession();
  if (!can(session.role, "products.edit")) return bad(NOT_ALLOWED);
  // People paste the whole link too.
  const code = typeof text === "string" ? parseCode(text.trim().split(/[/?#]/).filter(Boolean).at(-1) ?? "") : null;
  if (!code) return bad("Codes are 7 letters and numbers, like ACD-EFGH.");
  const found = await withSession(session, (tx) => basketIdByCode(tx, session.orgId, code));
  return found ? { ok: true, id: found } : bad("There's no basket with that code. Check it with them and try again.");
}

export async function deleteBasketAction(basketId: string): Promise<ProductResult> {
  if (!id.safeParse(basketId).success) return bad();
  return change(async (tx, s) => (await deleteBasket(tx, s.orgId, basketId), {}));
}

export async function basketToQuoteAction(input: unknown): Promise<ProductResult<{ quoteId: string }>> {
  if (!can((await getActionSession()).role, "quotes.edit")) return bad("Your role can't change quotes.");
  const p = basketToQuoteInput.safeParse(input);
  if (!p.success) return bad("Choose who the quote is for and give it a title.");
  const r = await change(async (tx, s) => ({ quoteId: await basketToQuote(tx, s.orgId, p.data) }));
  if (r.ok) revalidatePath("/app/quotes", "layout");
  return r;
}
