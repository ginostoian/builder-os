/** Catalogue pictures and data sheets, and opening a company's catalogue for the public. */
import "server-only";
import { cache } from "react";
import sharp from "sharp";
import { FREE_CATALOGUE_PRODUCTS } from "@/core/plans";
import { MAX_FILE_BYTES, orgFileKey, sniffDocument, sniffImage } from "@/core/files";
import { singleLine } from "@/core/schemas";
import { TEXT } from "@/core/limits";
import { formatCode, type BasketContent, type ProductDoc, type ProductPhoto } from "@/core/products";
import { findCatalogue, withTenant, type Tx } from "@/db";
import { planAllows } from "@/db/billing";
import { enquiryAlertContext } from "@/db/pipeline";
import { publicCatalogue, type BasketDetails } from "@/db/products";
import { emailConfigured, sendEmail } from "./email";
import { appOrigin } from "./origin";
import { deleteObject, putObject, randomName, storageConfigured } from "./storage";

type Stored<T> = { ok: true; value: T } | { ok: false; message: string };

/** Two sizes of the photo: one for the product's own page, a small one for lists. Location data is dropped. */
export async function storeProductPhoto(orgId: string, file: unknown): Promise<Stored<ProductPhoto>> {
  if (!storageConfigured()) return { ok: false, message: "Photo storage isn't set up yet, so photos can't be added." };
  if (!(file instanceof File) || file.size === 0) return { ok: false, message: "Choose a photo." };
  if (file.size > MAX_FILE_BYTES) return { ok: false, message: "That photo is too large. Try a smaller one." };
  const bytes = new Uint8Array(await file.arrayBuffer());
  if (!sniffImage(bytes)) return { ok: false, message: "Use a JPEG, PNG or WebP photo." };
  let sizes: Buffer[];
  try {
    const image = sharp(bytes, { limitInputPixels: 60_000_000 }).rotate();
    sizes = await Promise.all([1_600, 640].map((px) => image.clone().resize({ width: px, height: px, fit: "inside", withoutEnlargement: true }).webp({ quality: 82 }).toBuffer()));
  } catch {
    return { ok: false, message: "That photo couldn't be read. Try saving it again as a JPEG." };
  }
  const [key, thumb] = sizes.map(() => orgFileKey(orgId, "catalogue", randomName(), "webp"));
  const stored = await Promise.all([putObject(key, sizes[0], "image/webp"), putObject(thumb, sizes[1], "image/webp")]);
  const failed = stored.find((s) => !s.ok);
  if (failed && !failed.ok) {
    await deleteObjects([key, thumb]);
    return { ok: false, message: failed.message };
  }
  return { ok: true, value: { key, thumb } };
}

export async function storeProductDoc(orgId: string, file: unknown): Promise<Stored<ProductDoc>> {
  if (!storageConfigured()) return { ok: false, message: "File storage isn't set up yet, so files can't be added." };
  if (!(file instanceof File) || file.size === 0) return { ok: false, message: "Choose a PDF." };
  if (file.size > MAX_FILE_BYTES) return { ok: false, message: "That file is over 4 MB. Compress it and try again." };
  const bytes = new Uint8Array(await file.arrayBuffer());
  if (sniffDocument(bytes)?.ext !== "pdf") return { ok: false, message: "Upload a PDF." };
  const name = singleLine(TEXT.name).safeParse(file.name.replace(/[\u0000-\u001F\u007F]/g, "").replace(/\.pdf$/i, "").slice(0, TEXT.name));
  const key = orgFileKey(orgId, "catalogue", randomName(), "pdf");
  const stored = await putObject(key, bytes, "application/pdf");
  return stored.ok ? { ok: true, value: { key, name: name.success ? name.data : "Data sheet", size: bytes.length } } : { ok: false, message: stored.message };
}

export const deleteObjects = (keys: string[]) => Promise.all(keys.map(deleteObject));

/** Whether the company's plan stops at the first few products. */
export const catalogueLimited = async (tx: Tx, orgId: string) => !(await planAllows(tx, orgId, "unlimited_quotes"));

/** The catalogue behind a public link, read once per request. Null if there isn't one. */
export const openCatalogue = cache(async (slug: string) => {
  const orgId = await findCatalogue(slug);
  if (!orgId) return null;
  return withTenant(orgId, async (tx) => ({ orgId, slug, ...(await publicCatalogue(tx, orgId, await catalogueLimited(tx, orgId))) }));
});

export const FREE_LIMIT_MESSAGE = `The Free plan holds up to ${FREE_CATALOGUE_PRODUCTS} products. Delete some, or upgrade to Essentials for a full catalogue.`;

/** Email the company about a basket from someone who left a way to reply. */
export async function alertBasket(orgId: string, basket: { id: string; code: string; content: BasketContent }, d: BasketDetails): Promise<void> {
  if (!emailConfigured() || !(d.email || d.phone)) return;
  const ctx = await withTenant(orgId, (tx) => enquiryAlertContext(tx, orgId));
  if (ctx.to.length === 0) return;
  const lines = basket.content.lines;
  const who = d.name ?? "Someone";
  await sendEmail({
    to: ctx.to,
    replyTo: d.email,
    subject: `${who} saved a basket from your catalogue`,
    fromName: "Builder OS",
    content: {
      company: { name: ctx.company, brandColour: ctx.brandColour },
      preheader: lines.map((l) => l.name).join(", ").slice(0, 120),
      heading: `${who} picked ${lines.length} ${lines.length === 1 ? "product" : "products"}`,
      paragraphs: [
        ...(d.note ? [`“${d.note.slice(0, 1_500)}”`] : []),
        ...lines.slice(0, 15).map((l) => `${l.qty} × ${l.name}${l.option ? `, ${l.option}` : ""}`),
        ...(lines.length > 15 ? [`And ${lines.length - 15} more.`] : []),
      ],
      details: [["Code", formatCode(basket.code)], ...(d.email ? ([["Email", d.email]] as [string, string][]) : []), ...(d.phone ? ([["Phone", d.phone]] as [string, string][]) : [])],
      button: { label: "Open the basket", href: `${await appOrigin()}/app/products/baskets/${basket.id}` },
      footer: "You're getting this because you're an admin or in the office, and your product catalogue is on. Nothing has been bought or reserved.",
    },
  });
}
