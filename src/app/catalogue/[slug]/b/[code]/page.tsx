import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Check } from "lucide-react";
import { SavedActions } from "@/components/catalogue/saved-actions";
import { Photo } from "@/components/catalogue/shop-bits";
import { CompanyMark } from "@/components/portal/quote-document";
import { formatGBP } from "@/core/money";
import { basketTotal, formatCode, parseCode, shownPrice, vatSuffix } from "@/core/products";
import { longDate } from "@/core/quote-snapshot";
import { withTenant } from "@/db";
import { publicBasket } from "@/db/products";
import { openCatalogue } from "@/server/catalogue";
import { appOrigin, catalogueUrl } from "@/server/origin";
import { allow, perIp } from "@/server/rate-limit";

export const metadata: Metadata = { title: { absolute: "Saved basket" }, robots: { index: false, follow: false } };

/** A saved basket, for whoever has its link. It never says who saved it: only the company sees that. */
export default async function SavedBasketPage({ params, searchParams }: { params: Promise<{ slug: string; code: string }>; searchParams: Promise<{ saved?: string }> }) {
  const [{ slug, code: raw }, { saved }] = await Promise.all([params, searchParams]);
  const c = await openCatalogue(slug);
  const code = parseCode(raw);
  if (!c || !code) notFound();
  if (!(await allow(await perIp("basket_view", 120, 600)))) return <p className="px-4 py-24 text-center text-ink-2">You&apos;ve opened a lot of baskets in a short time. Please try again in a few minutes.</p>;
  const basket = await withTenant(c.orgId, (tx) => publicBasket(tx, c.orgId, code));
  if (!basket) notFound();
  const { content } = basket;
  const name = c.company.tradingName ?? c.company.name;
  const byId = new Map(c.products.map((p) => [p.id, p]));
  const total = basketTotal(content);
  const still = content.lines.filter((l) => {
    const p = byId.get(l.productId);
    return p && (l.optionId ? p.options.some((o) => o.id === l.optionId) : p.options.length === 0);
  });
  return (
    <div className="mx-auto w-full max-w-[820px] px-4 pt-4 pb-16 sm:px-6">
      <div className="mb-6 hidden items-center gap-3 font-semibold print:flex">
        <CompanyMark company={c.company} />
        {!c.company.logoUrl && name}
      </div>
      <section className="flex flex-col gap-5 rounded-3xl bg-surface p-6 sm:p-9 print:bg-transparent print:p-0">
        {saved === "1" && (
          <p role="status" className="flex items-center gap-2 font-medium print:hidden">
            <span className="flex size-6 items-center justify-center rounded-full bg-(--shop) text-(--on-shop)">
              <Check className="size-3.5" strokeWidth={2.5} />
            </span>
            Saved. Keep this code.
          </p>
        )}
        <h1 className="flex flex-col gap-1.5">
          <span className="text-[14px] font-normal text-ink-2">Basket code</span>
          <span className="text-[44px] leading-none font-semibold tracking-[0.02em] tabular select-all sm:text-[60px]">{formatCode(code)}</span>
        </h1>
        <p className="max-w-[54ch] text-ink-2 print:hidden">Read or send this code to {name} and they&apos;ll see everything below. The link opens this page again.</p>
        <SavedActions slug={c.slug} code={formatCode(code)} link={catalogueUrl(await appOrigin(), c.slug, code)} phone={c.company.phone} company={name} lines={still.map(({ productId, optionId, qty }) => ({ productId, optionId, qty }))} />
      </section>
      <ul className="mt-6">
        {content.lines.map((l) => (
          <li key={`${l.productId}:${l.optionId}`} className="flex items-center gap-4 border-b border-line py-4 break-inside-avoid">
            <span className="size-16 flex-none overflow-hidden rounded-xl bg-surface">
              <Photo src={byId.get(l.productId)?.photo ?? null} alt="" eager />
            </span>
            <span className="min-w-0 flex-1">
              <span className="block font-medium break-words">{l.name}</span>
              <span className="block text-[14px] text-ink-2">{[l.option, l.sku && `Code ${l.sku}`].filter(Boolean).join(" · ")}</span>
              <span className="block text-[14px] text-ink-2 tabular">
                {l.qty.toLocaleString("en-GB")} {l.unit === "each" ? "" : `${l.unit} `}× {l.pricePence === null ? "ask for a price" : formatGBP(shownPrice(l.pricePence, content.vat, content.vatBps))}
              </span>
            </span>
            {l.pricePence !== null && <span className="flex-none font-semibold tabular">{formatGBP(shownPrice(l.pricePence, content.vat, content.vatBps) * l.qty)}</span>}
          </li>
        ))}
      </ul>
      <div className="flex flex-wrap items-baseline justify-between gap-3 pt-5">
        <p className="max-w-[44ch] text-[13.5px] text-ink-2">
          Saved {longDate(basket.createdAt)}. {total.unpriced > 0 && `${total.unpriced} without a price. `}Prices are from that day and may change. Nothing has been bought or reserved.
        </p>
        {total.unpriced < content.lines.length && (
          <p className="text-[22px] font-semibold tracking-[-0.02em] tabular">
            {formatGBP(total.pence)} <span className="text-[13px] font-normal tracking-normal text-ink-2">{vatSuffix(content.vat)}</span>
          </p>
        )}
      </div>
    </div>
  );
}
