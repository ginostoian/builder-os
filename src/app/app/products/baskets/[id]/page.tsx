import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { requirePermission, withSession } from "@/auth/session";
import { Panel, ScreenTitle } from "@/components/app/app-shell";
import { SectionHeading } from "@/components/app/form-fields";
import { LiveAppShell } from "@/components/app/live-app-shell";
import { WhatsAppLink } from "@/components/app/whatsapp-button";
import { BasketToQuote, DeleteBasket } from "@/components/products/basket-quote";
import { ProductPicture } from "@/components/products/bits";
import { formatGBP } from "@/core/money";
import { basketTotal, formatCode, shownPrice, vatSuffix } from "@/core/products";
import { quoteRef } from "@/core/quote";
import { longDate } from "@/core/quote-snapshot";
import { can } from "@/core/roles";
import { id as uuid } from "@/core/schemas";
import { clientOptions } from "@/db/clients";
import { draftQuotesFor } from "@/db/floorplans";
import { getBasket } from "@/db/products";

export const metadata: Metadata = { title: "Saved basket" };

export default async function BasketPage({ params }: { params: Promise<{ id: string }> }) {
  const session = await requirePermission("products.edit");
  const { id } = await params;
  if (!uuid.safeParse(id).success) notFound();
  const { b, drafts, clients } = await withSession(session, async (tx) => ({
    b: await getBasket(tx, session.orgId, id),
    drafts: await draftQuotesFor(tx, session.orgId, null),
    clients: (await clientOptions(tx, session.orgId)).map(({ id: clientId, name }) => ({ id: clientId, name })),
  }));
  if (!b) notFound();
  const { content } = b;
  const total = basketTotal(content);
  const suffix = vatSuffix(content.vat);
  return (
    <LiveAppShell active="products" crumbs={["Baskets", formatCode(b.code)]}>
      <div className="flex min-h-0 flex-1 flex-col gap-4 overflow-auto bg-surface-2 px-4 py-5 lg:px-6">
        <ScreenTitle title={b.name ? `${b.name}'s basket` : `Basket ${formatCode(b.code)}`} subtitle={`${b.name ? `${formatCode(b.code)} · ` : ""}Saved ${longDate(b.createdAt)}. Nothing has been bought or reserved.`} />
        <div className="grid items-start gap-4 lg:grid-cols-[minmax(0,1fr)_320px]">
          <Panel className="overflow-hidden">
            <ul>
              {content.lines.map((l) => {
                const now = b.products.get(l.productId);
                const option = l.optionId ? now?.options.find((o) => o.id === l.optionId) : null;
                const stock = l.optionId ? option?.stock : now?.stock;
                return (
                  <li key={`${l.productId}:${l.optionId}`} className="flex items-center gap-3 border-b border-hairline px-4 py-3">
                    <ProductPicture src={now?.photos[0]?.thumb ?? null} className="size-12 flex-none rounded-lg" />
                    <div className="min-w-0 flex-1">
                      {now ? (
                        <Link href={`/app/products/${l.productId}`} className="font-medium hover:underline">{l.name}</Link>
                      ) : (
                        <span className="font-medium">{l.name}</span>
                      )}
                      <p className="text-[12.5px] text-subtle">
                        {[l.option, l.sku && `Code ${l.sku}`, l.pricePence === null ? null : `${formatGBP(shownPrice(l.pricePence, content.vat, content.vatBps))}${l.unit === "each" ? "" : ` / ${l.unit}`}`, !now && "No longer in your catalogue"].filter(Boolean).join(" · ")}
                      </p>
                      {typeof stock === "number" && stock < l.qty && <p className="text-[12.5px] text-warning">{stock === 0 ? "Out of stock" : `Only ${stock.toLocaleString("en-GB")} in stock`}</p>}
                    </div>
                    <span className="flex-none tabular">× {l.qty.toLocaleString("en-GB")}</span>
                    <span className="w-24 flex-none text-right font-medium tabular">{l.pricePence === null ? <span className="font-normal text-subtle">No price</span> : formatGBP(shownPrice(l.pricePence, content.vat, content.vatBps) * l.qty)}</span>
                  </li>
                );
              })}
            </ul>
            <div className="flex items-baseline justify-between gap-4 px-4 py-3.5">
              <span className="text-subtle">{total.unpriced > 0 && `${total.unpriced} without a price`}</span>
              {total.unpriced < content.lines.length && (
                <span className="text-[15px] font-semibold tabular">
                  {formatGBP(total.pence)} {suffix && <span className="text-[12.5px] font-normal text-subtle">{suffix}</span>}
                </span>
              )}
            </div>
          </Panel>
          <div className="flex flex-col gap-4">
            <Panel className="flex flex-col gap-2 p-5">
              <SectionHeading title="Who saved it" />
              {b.name || b.email || b.phone || b.note ? (
                <>
                  {b.name && <p className="font-medium">{b.name}</p>}
                  {b.email && <a href={`mailto:${b.email}`} className="break-all hover:underline">{b.email}</a>}
                  {b.phone && (
                    <p className="flex flex-wrap items-center gap-3">
                      <a href={`tel:${b.phone.replace(/[^\d+]/g, "")}`} className="hover:underline">{b.phone}</a>
                      <WhatsAppLink phone={b.phone} />
                    </p>
                  )}
                  {b.note && <p className="rounded-lg bg-surface p-3 break-words whitespace-pre-wrap">{b.note}</p>}
                </>
              ) : (
                <p className="text-ink-2">They didn&apos;t leave their details, so ask them when they give you the code.</p>
              )}
            </Panel>
            {can(session.role, "quotes.edit") && (
              <Panel className="flex flex-col gap-3 p-5">
                <SectionHeading title="Put it on a quote" hint="Products, quantities and prices before VAT are filled in. Anything without a price goes in at £0." />
                {b.quoteId && b.quoteNumber && (
                  <p>
                    It&apos;s on <Link href={`/app/quotes/${b.quoteId}`} className="font-medium underline underline-offset-2">{quoteRef(b.quoteNumber)}</Link>. Adding it again adds the products again.
                  </p>
                )}
                <BasketToQuote basketId={b.id} drafts={drafts} clients={clients} matchId={b.client?.id ?? null} name={b.name} />
              </Panel>
            )}
            <DeleteBasket basketId={b.id} />
          </div>
        </div>
      </div>
    </LiveAppShell>
  );
}
