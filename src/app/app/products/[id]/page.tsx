import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { requirePermission, withSession } from "@/auth/session";
import { LiveAppShell } from "@/components/app/live-app-shell";
import { ProductEditor } from "@/components/products/product-editor";
import { orderCategories } from "@/core/products";
import { id as uuid } from "@/core/schemas";
import { getCatalogue, getProduct, productCounts } from "@/db/products";
import { appOrigin, catalogueUrl } from "@/server/origin";
import { storageConfigured } from "@/server/storage";

export const metadata: Metadata = { title: "Product" };

export default async function ProductPage({ params }: { params: Promise<{ id: string }> }) {
  const session = await requirePermission("products.edit");
  const { id } = await params;
  if (!uuid.safeParse(id).success) notFound();
  const { p, counts, c } = await withSession(session, async (tx) => ({ p: await getProduct(tx, session.orgId, id), counts: await productCounts(tx, session.orgId), c: await getCatalogue(tx, session.orgId) }));
  if (!p) notFound();
  const { id: _id, orgId: _org, createdAt: _c, updatedAt: _u, photos, docs, ...initial } = p;
  return (
    <LiveAppShell active="products" crumbs={["Product catalogue", p.name]}>
      <ProductEditor key={p.id} id={p.id} initial={initial} photos={photos} docs={docs} categories={orderCategories(counts.categories.keys(), c.settings.categories)} publicLink={c.live && c.slug ? `${catalogueUrl(await appOrigin(), c.slug)}/p/${p.id}` : null} storageOn={storageConfigured()} />
    </LiveAppShell>
  );
}
