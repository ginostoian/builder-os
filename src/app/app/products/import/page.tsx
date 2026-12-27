import type { Metadata } from "next";
import { requirePermission } from "@/auth/session";
import { ScreenTitle } from "@/components/app/app-shell";
import { LiveAppShell } from "@/components/app/live-app-shell";
import { ProductImport } from "@/components/products/product-import";

export const metadata: Metadata = { title: "Import products" };

export default async function ImportProductsPage() {
  await requirePermission("products.edit");
  return (
    <LiveAppShell active="products" crumbs={["Product catalogue", "Import"]}>
      <div className="flex min-h-0 flex-1 flex-col gap-4 overflow-auto bg-surface-2 px-4 py-5 lg:px-6">
        <ScreenTitle title="Import products" subtitle="Bring in your whole list from a spreadsheet, then add the photos." />
        <div className="max-w-[860px]">
          <ProductImport />
        </div>
      </div>
    </LiveAppShell>
  );
}
