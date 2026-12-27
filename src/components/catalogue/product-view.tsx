"use client";

import * as React from "react";
import Link from "next/link";
import { Check } from "lucide-react";
import { MAX_BASKET_LINES, priceFrom, unitPrice, type CatalogueProduct, type ProductPhoto } from "@/core/products";
import { cn } from "@/lib/utils";
import { useBasket } from "./basket-store";
import { buttonClass, Photo, Price, Quantity, Stock, type Shown } from "./shop-bits";

export function Gallery({ photos, name }: { photos: ProductPhoto[]; name: string }) {
  const [at, setAt] = React.useState(0);
  const main = photos[at] ?? photos[0];
  return (
    <div className="flex flex-col gap-3">
      <div className="aspect-square overflow-hidden rounded-3xl bg-surface">
        <Photo key={main?.key} src={main?.key ?? null} alt={name} eager />
      </div>
      {photos.length > 1 && (
        <ul className="grid grid-cols-5 gap-2.5 sm:grid-cols-6">
          {photos.map((p, i) => (
            <li key={p.key}>
              <button type="button" aria-label={`Photo ${i + 1} of ${photos.length}`} aria-pressed={i === at} onClick={() => setAt(i)} className={cn("aspect-square w-full overflow-hidden rounded-xl bg-surface outline-offset-2", i === at ? "outline-2 outline-(--shop)" : "opacity-75 hover:opacity-100")}>
                <Photo src={p.thumb} alt="" />
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

/** Choose an option and how many, and put it in the basket. */
export function Buy({ slug, p, shown }: { slug: string; p: CatalogueProduct; shown: Shown }) {
  const basket = useBasket(slug);
  const [optionId, setOptionId] = React.useState<string | null>(p.options.length === 1 ? p.options[0].id : null);
  const [qty, setQty] = React.useState(1);
  const [said, setSaid] = React.useState<{ ok: boolean; text: string } | null>(null);
  const option = p.options.find((o) => o.id === optionId) ?? null;
  const from = priceFrom(p);
  const price = option ? { pence: unitPrice(p, option), from: false } : { pence: from?.pence ?? null, from: from?.from ?? false };
  const stock = p.options.length ? (option?.stock ?? null) : p.stock;
  const label = p.optionLabel ?? "Option";
  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-wrap items-baseline justify-between gap-3">
        <Price pence={price.pence} from={price.from} unit={p.unit} shown={shown} size="lg" />
        <Stock n={stock} />
      </div>
      {p.options.length > 0 && (
        <fieldset>
          <legend className="pb-2 text-[14px] font-medium">
            {label}
            {option && <span className="font-normal text-ink-2">: {option.name}</span>}
          </legend>
          <div className="flex flex-wrap gap-2">
            {p.options.map((o) => (
              <label key={o.id} className={cn("flex min-h-11 cursor-pointer items-center rounded-full px-4 py-2 text-[14.5px] font-medium has-focus-visible:shadow-[0_0_0_2px_var(--ink)]", o.id === optionId ? "bg-(--shop) text-(--on-shop)" : "bg-card shadow-ring-input hover:bg-hover")}>
                <input type="radio" name="option" className="sr-only" checked={o.id === optionId} onChange={() => (setOptionId(o.id), setSaid(null))} />
                {o.name}
                {o.stock === 0 && <span className="pl-1.5 text-[12.5px] font-normal opacity-75">(out of stock)</span>}
              </label>
            ))}
          </div>
        </fieldset>
      )}
      <div className="flex flex-wrap gap-3">
        <Quantity value={qty} onChange={setQty} label={p.name} />
        <button
          type="button"
          className={cn(buttonClass, "min-w-[180px] flex-1")}
          onClick={() => {
            if (p.options.length > 0 && !option) return setSaid({ ok: false, text: `Choose ${/^[aeiou]/i.test(label) ? "an" : "a"} ${label.toLowerCase()} first.` });
            const ok = basket.add({ productId: p.id, optionId: option?.id ?? null, qty });
            setSaid(ok ? { ok, text: "It's in your basket." } : { ok, text: `A basket holds up to ${MAX_BASKET_LINES} products.` });
          }}
        >
          {said?.ok && <Check className="size-[18px]" />}
          {said?.ok ? "Add more" : "Add to basket"}
        </button>
      </div>
      <p role="status" className={cn("min-h-6 text-[14.5px]", said && !said.ok && "text-danger")}>
        {said?.text}{" "}
        {said?.ok && (
          <Link href={`/catalogue/${slug}/basket`} className="font-semibold underline underline-offset-4">
            See your basket
          </Link>
        )}
      </p>
    </div>
  );
}
