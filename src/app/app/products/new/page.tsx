import type { Metadata } from "next";
import { requirePermission, withSession } from "@/auth/session";
import { LiveAppShell } from "@/components/app/live-app-shell";
import { ProductEditor } from "@/components/products/product-editor";
import { EMPTY_PRODUCT, orderCategories } from "@/core/products";
import { getCatalogue, productCounts } from "@/db/products";

export const metadata: Metadata = { title: "New product" };

export default async function NewProductPage({ searchParams }: { searchParams: Promise<{ category?: string | string[] }> }) {
  const session = await requirePermission("products.edit");
  const { category } = await searchParams;
  const [counts, c] = await withSession(session, async (tx) => [await productCounts(tx, session.orgId), await getCatalogue(tx, session.orgId)]);
  return (
    <LiveAppShell active="products" crumbs={["Product catalogue", "New product"]}>
      <ProductEditor id={null} initial={{ ...EMPTY_PRODUCT, category: typeof category === "string" ? category.slice(0, 200) : null }} photos={[]} docs={[]} categories={orderCategories(counts.categories.keys(), c.settings.categories)} publicLink={null} storageOn />
    </LiveAppShell>
  );
}
