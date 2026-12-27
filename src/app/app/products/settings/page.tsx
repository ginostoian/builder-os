import type { Metadata } from "next";
import { requirePermission, withSession } from "@/auth/session";
import { ScreenTitle } from "@/components/app/app-shell";
import { LiveAppShell } from "@/components/app/live-app-shell";
import { ProductTabs } from "@/components/products/bits";
import { CatalogueForm } from "@/components/products/catalogue-form";
import { orderCategories } from "@/core/products";
import { getCatalogue, productCounts } from "@/db/products";
import { appOrigin } from "@/server/origin";

export const metadata: Metadata = { title: "Catalogue settings" };

export default async function CatalogueSettingsPage() {
  const session = await requirePermission("products.edit");
  const [c, counts] = await withSession(session, async (tx) => [await getCatalogue(tx, session.orgId), await productCounts(tx, session.orgId)]);
  return (
    <LiveAppShell active="products" crumbs={["Product catalogue", "Link and settings"]}>
      <div className="flex min-h-0 flex-1 flex-col gap-4 overflow-auto bg-surface-2 px-4 py-5 lg:px-6">
        <ScreenTitle title="Product catalogue" subtitle="Your link, and how the catalogue looks to people who open it." />
        <ProductTabs active="settings" />
        <CatalogueForm origin={await appOrigin()} slug={c.suggestedSlug} live={c.live} settings={c.settings} categories={orderCategories(counts.categories.keys(), c.settings.categories)} company={c.company.tradingName ?? c.company.name} liveProducts={counts.live} />
      </div>
    </LiveAppShell>
  );
}
