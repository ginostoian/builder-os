"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { X } from "lucide-react";
import { saveBasketAction } from "@/app/catalogue/actions";
import { formatGBP } from "@/core/money";
import { basketTotal, shownPrice, unitPrice, vatSuffix, type CatalogueProduct } from "@/core/products";
import { useBasket } from "./basket-store";
import { buttonClass, fieldClass, Photo, Price, Quantity, type Shown } from "./shop-bits";

export function BasketView({ slug, products, shown, company, formToken }: { slug: string; products: CatalogueProduct[]; shown: Shown; company: string; formToken: string }) {
  const router = useRouter();
  const basket = useBasket(slug);
  const [d, setD] = React.useState({ name: "", email: "", phone: "", note: "", website: "" });
  const [error, setError] = React.useState("");
  const [pending, start] = React.useTransition();
  const byId = new Map(products.map((p) => [p.id, p]));
  const lines = basket.lines.flatMap((l) => {
    const p = byId.get(l.productId);
    const option = p?.options.find((o) => o.id === l.optionId) ?? null;
    // Taken off the catalogue, or its options changed, since they picked it.
    if (!p || (p.options.length > 0) !== Boolean(option)) return [];
    return [{ ...l, p, option, pricePence: unitPrice(p, option) }];
  });
  const gone = basket.lines.length - lines.length;
  const total = basketTotal({ lines, ...shown });
  const set = (k: keyof typeof d) => (e: { target: { value: string } }) => setD((x) => ({ ...x, [k]: e.target.value }));
  const opt = (s: string) => s.trim() || undefined;

  if (lines.length === 0) {
    return (
      <div className="flex flex-col items-center gap-3 py-24 text-center">
        <h1 className="text-[28px] font-semibold tracking-[-0.02em]">Your basket is empty</h1>
        <p className="max-w-[42ch] text-ink-2">{gone > 0 ? "What you picked isn't in the catalogue any more. " : ""}Add anything you like the look of, then save it to share with {company}.</p>
        <Link href={`/catalogue/${slug}`} className={`${buttonClass} mt-3`}>
          Browse the products
        </Link>
      </div>
    );
  }
  return (
    <div className="grid items-start gap-8 lg:grid-cols-[minmax(0,1fr)_380px] lg:gap-12">
      <div>
        <h1 className="text-[30px] font-semibold tracking-[-0.025em] sm:text-[36px]">Your basket</h1>
        {gone > 0 && <p className="mt-2 text-ink-2">{gone === 1 ? "One thing you picked isn't" : `${gone} things you picked aren't`} in the catalogue any more, so we&apos;ve left {gone === 1 ? "it" : "them"} out.</p>}
        <ul className="mt-5 border-t border-line">
          {lines.map((l) => (
            <li key={`${l.productId}:${l.optionId}`} className="flex gap-4 border-b border-line py-5">
              <Link href={`/catalogue/${slug}/p/${l.productId}`} tabIndex={-1} aria-hidden className="size-20 flex-none overflow-hidden rounded-xl bg-surface sm:size-24">
                <Photo src={l.p.photo} alt="" />
              </Link>
              <div className="flex min-w-0 flex-1 flex-col gap-1">
                <div className="flex items-start justify-between gap-3">
                  <Link href={`/catalogue/${slug}/p/${l.productId}`} className="font-medium hover:underline">
                    {l.p.name}
                  </Link>
                  <button type="button" aria-label={`Remove ${l.p.name}`} onClick={() => basket.remove(l)} className="-mt-2 -mr-2 flex size-10 flex-none items-center justify-center rounded-full text-ink-2 hover:bg-hover">
                    <X className="size-4" />
                  </button>
                </div>
                {l.option && <p className="text-[14px] text-ink-2">{l.option.name}</p>}
                <p className="text-[14px]">
                  <Price pence={l.pricePence} unit={l.p.unit} shown={shown} />
                </p>
                <div className="flex flex-wrap items-center justify-between gap-3 pt-1.5">
                  <Quantity value={l.qty} onChange={(n) => basket.setQty(l, n)} label={l.p.name} />
                  {l.pricePence !== null && <span className="font-semibold tabular">{formatGBP(shownPrice(l.pricePence, shown.vat, shown.vatBps) * l.qty)}</span>}
                </div>
              </div>
            </li>
          ))}
        </ul>
      </div>

      <form
        className="flex flex-col gap-4 rounded-3xl bg-surface p-5 sm:p-6 lg:sticky lg:top-6"
        onSubmit={(e) => {
          e.preventDefault();
          setError("");
          start(async () => {
            const r = await saveBasketAction(slug, {
              lines: lines.map(({ productId, optionId, qty }) => ({ productId, optionId, qty })),
              name: opt(d.name),
              email: opt(d.email),
              phone: opt(d.phone),
              note: opt(d.note),
              website: d.website || undefined,
              formToken,
            }).catch(() => ({ ok: false as const, message: "That didn't save. Check your connection and try again." }));
            if (!r.ok) {
              setError(r.message);
              if ("reload" in r && r.reload) router.refresh();
              return;
            }
            router.push(`/catalogue/${slug}/b/${r.code}?saved=1`);
            basket.replace([]);
          });
        }}
      >
        <div>
          {total.unpriced < lines.length && (
            <p className="flex items-baseline justify-between gap-3">
              <span className="font-medium">Total</span>
              <span className="text-[22px] font-semibold tracking-[-0.02em] tabular">
                {formatGBP(total.pence)} <span className="text-[13px] font-normal tracking-normal text-ink-2">{vatSuffix(shown.vat)}</span>
              </span>
            </p>
          )}
          {total.unpriced > 0 && <p className="text-[14px] text-ink-2">{total.unpriced === lines.length ? `${company} will give you prices for these.` : `Plus ${total.unpriced} to ask about.`}</p>}
        </div>
        <p className="text-[14px] text-ink-2">Save your basket to get a code. Give it to {company} and they&apos;ll see exactly what you picked. You&apos;re not buying anything yet.</p>
        <fieldset className="flex flex-col gap-2.5">
          <legend className="pb-2 text-[14px] font-medium">
            Want them to get in touch? <span className="font-normal text-ink-2">(optional)</span>
          </legend>
          <input aria-label="Your name" autoComplete="name" className={fieldClass} placeholder="Your name" value={d.name} onChange={set("name")} maxLength={200} />
          <input aria-label="Email" type="email" autoComplete="email" className={fieldClass} placeholder="Email" value={d.email} onChange={set("email")} maxLength={254} />
          <input aria-label="Phone" type="tel" autoComplete="tel" className={fieldClass} placeholder="Phone" value={d.phone} onChange={set("phone")} maxLength={32} />
          <textarea aria-label="Note" className={`${fieldClass} h-24 py-3`} placeholder="Anything they should know?" value={d.note} onChange={set("note")} maxLength={2_000} />
          {/* Hidden from people; bots fill it in. */}
          <input type="text" name="website" tabIndex={-1} autoComplete="off" aria-hidden className="absolute -left-[9999px] size-px" value={d.website} onChange={set("website")} />
        </fieldset>
        {error && (
          <p role="alert" className="text-[14px] text-danger">
            {error}
          </p>
        )}
        <button type="submit" disabled={pending} className={buttonClass}>
          {pending ? "Saving…" : "Save and get my code"}
        </button>
        <p className="text-[12.5px] text-subtle">Your details go to {company} only, to help with these products.</p>
      </form>
    </div>
  );
}
