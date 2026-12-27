import { requirePermission } from "@/auth/session";
import { PRODUCT_TEMPLATE } from "@/core/product-import";

/** The CSV template, as a download. */
export async function GET() {
  await requirePermission("products.edit");
  // The byte-order mark makes Excel read it as UTF-8, so "m²" survives.
  return new Response(`\uFEFF${PRODUCT_TEMPLATE}`, {
    headers: { "Content-Type": "text/csv; charset=utf-8", "Content-Disposition": 'attachment; filename="builder-os-products.csv"', "Cache-Control": "no-store" },
  });
}
