import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { BasketView } from "@/components/catalogue/basket-page";
import { openCatalogue } from "@/server/catalogue";
import { formToken } from "@/server/rate-limit";

export const metadata: Metadata = { title: { absolute: "Your basket" }, robots: { index: false, follow: false } };

export default async function BasketPage({ params }: { params: Promise<{ slug: string }> }) {
  const c = await openCatalogue((await params).slug);
  if (!c) notFound();
  return (
    <div className="mx-auto w-full max-w-[1100px] px-4 pt-4 pb-16 sm:px-6">
      <BasketView slug={c.slug} products={c.products} shown={{ vat: c.settings.vat, vatBps: c.vatBps }} company={c.company.tradingName ?? c.company.name} formToken={formToken(`catalogue:${c.slug}`)} />
    </div>
  );
}
