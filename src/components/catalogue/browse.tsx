"use client";

import * as React from "react";
import Link from "next/link";
import { Check, Plus, Search, X } from "lucide-react";
import { MAX_BASKET_LINES, priceFrom, type CatalogueProduct } from "@/core/products";
import { cn } from "@/lib/utils";
import { useBasket } from "./basket-store";
import { outOfStock, Photo, ProductPrice, quietButtonClass, type Shown } from "./shop-bits";

const PAGE = 48;
type Sort = "featured" | "low" | "high" | "name";

const plain = (s: string) => s.normalize("NFKD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
const haystack = (p: CatalogueProduct) => plain([p.name, p.brand, p.category, p.sku, ...p.options.flatMap((o) => [o.name, o.sku])].filter(Boolean).join(" "));

export function Browse({ slug, products, categories, shown, initialCategory }: { slug: string; products: CatalogueProduct[]; categories: string[]; shown: Shown; initialCategory: string | null }) {
  const [category, setCategory] = React.useState(initialCategory);
  const [q, setQ] = React.useState("");
  const [sort, setSort] = React.useState<Sort>("featured");
  const [limit, setLimit] = React.useState(PAGE);
  const words = plain(q).split(/\s+/).filter(Boolean);
  const found = products.filter((p) => (!category || p.category === category) && (words.length === 0 || words.every((w) => haystack(p).includes(w))));
  const priced = products.some((p) => priceFrom(p));
  if (sort !== "featured") {
    const price = (p: CatalogueProduct) => priceFrom(p)?.pence ?? null;
    found.sort((a, b) => {
      if (sort === "name") return a.name.localeCompare(b.name, "en-GB");
      const [x, y] = [price(a), price(b)];
      // Without a price: always last.
      return x === null || y === null ? Number(x === null) - Number(y === null) : sort === "low" ? x - y : y - x;
    });
  }
  /** The address follows, so a category can be shared or bookmarked. */
  const choose = (c: string | null) => {
    setCategory(c);
    setLimit(PAGE);
    window.history.replaceState(null, "", c ? `/catalogue/${slug}?category=${encodeURIComponent(c)}` : `/catalogue/${slug}`);
  };
  const pill = (on: boolean) => cn("h-10 flex-none rounded-full px-4 text-[14px] font-medium transition-colors", on ? "bg-(--shop) text-(--on-shop)" : "bg-card text-ink-2 shadow-ring hover:text-ink");

  return (
    <section aria-label="Products" className="mx-auto w-full max-w-[1240px] px-4 pb-16 sm:px-6">
      <div className="sticky top-0 z-20 -mx-4 flex flex-col gap-3 bg-background/95 px-4 py-3 backdrop-blur sm:-mx-6 sm:px-6 lg:flex-row lg:items-center">
        {categories.length > 0 && (
          <div role="group" aria-label="Categories" className="-mx-4 flex min-w-0 flex-1 gap-2 overflow-x-auto px-4 py-0.5 [scrollbar-width:none] sm:mx-0 sm:px-0.5">
            <button type="button" aria-pressed={!category} onClick={() => choose(null)} className={pill(!category)}>
              Everything
            </button>
            {categories.map((c) => (
              <button key={c} type="button" aria-pressed={category === c} onClick={() => choose(c)} className={pill(category === c)}>
                {c}
              </button>
            ))}
          </div>
        )}
        <div className="flex gap-2 max-lg:w-full lg:ml-auto">
          <label className="relative min-w-0 flex-1 lg:w-[230px] lg:flex-none">
            <span className="sr-only">Search the products</span>
            <Search className="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-subtle" />
            <input type="search" value={q} onChange={(e) => (setQ(e.target.value), setLimit(PAGE))} placeholder="Search" className="h-10 w-full rounded-full bg-card pr-3 pl-10 text-[16px] shadow-ring outline-none placeholder:text-subtle focus-visible:shadow-[0_0_0_1.5px_var(--ink)] sm:text-[14px]" />
          </label>
          <label>
            <span className="sr-only">Sort by</span>
            <select value={sort} onChange={(e) => setSort(e.target.value as Sort)} className="h-10 rounded-full bg-card px-3.5 text-[14px] font-medium text-ink-2 shadow-ring outline-none focus-visible:shadow-[0_0_0_1.5px_var(--ink)]">
              <option value="featured">Our picks first</option>
              <option value="name">A to Z</option>
              {priced && <option value="low">Lowest price</option>}
              {priced && <option value="high">Highest price</option>}
            </select>
          </label>
        </div>
      </div>

      <p role="status" className="sr-only">
        {found.length} {found.length === 1 ? "product" : "products"}
      </p>
      {found.length === 0 ? (
        <div className="flex flex-col items-center gap-4 py-20 text-center">
          <p className="text-[18px] font-semibold">Nothing matches that</p>
          <button type="button" onClick={() => (setQ(""), choose(null))} className={quietButtonClass}>
            <X className="size-4" />
            Show everything
          </button>
        </div>
      ) : (
        <ul className="grid grid-cols-2 gap-x-3 gap-y-8 pt-4 sm:gap-x-5 md:grid-cols-3 lg:grid-cols-4">
          {found.slice(0, limit).map((p, i) => (
            <Card key={p.id} slug={slug} p={p} shown={shown} eager={i < 4} />
          ))}
        </ul>
      )}
      {found.length > limit && (
        <div className="flex justify-center pt-10">
          <button type="button" onClick={() => setLimit((n) => n + PAGE)} className={quietButtonClass}>
            Show more ({found.length - limit})
          </button>
        </div>
      )}
    </section>
  );
}

export function Card({ slug, p, shown, eager }: { slug: string; p: CatalogueProduct; shown: Shown; eager?: boolean }) {
  const basket = useBasket(slug);
  const [said, setSaid] = React.useState<"added" | "full" | null>(null);
  React.useEffect(() => {
    if (!said) return;
    const t = setTimeout(() => setSaid(null), 1_800);
    return () => clearTimeout(t);
  }, [said]);
  const out = outOfStock(p);
  return (
    <li className="group relative flex flex-col">
      <div className="relative aspect-square overflow-hidden rounded-2xl bg-surface">
        <Photo src={p.photo} alt="" eager={eager} className="transition-transform duration-500 ease-out group-hover:scale-[1.04]" />
        {out && <span className="absolute top-3 left-3 rounded-full bg-card/95 px-2.5 py-1 text-[12px] font-medium text-ink-2">Out of stock</span>}
        {p.options.length === 0 && (
          <button
            type="button"
            aria-label={`Add ${p.name} to your basket`}
            onClick={() => setSaid(basket.add({ productId: p.id, optionId: null, qty: 1 }) ? "added" : "full")}
            className={cn("absolute right-2.5 bottom-2.5 z-10 flex size-11 items-center justify-center rounded-full shadow-ring transition-colors", said === "added" ? "bg-(--shop) text-(--on-shop)" : "bg-card text-ink hover:bg-(--shop) hover:text-(--on-shop)")}
          >
            {said === "added" ? <Check className="size-[18px]" /> : <Plus className="size-[18px]" />}
          </button>
        )}
      </div>
      <div className="flex flex-1 flex-col gap-0.5 pt-3">
        {p.brand && <span className="text-[12.5px] text-subtle">{p.brand}</span>}
        <Link href={`/catalogue/${slug}/p/${p.id}`} className="line-clamp-2 text-[15px] leading-snug font-medium after:absolute after:inset-0">
          {p.name}
        </Link>
        <span className="text-[14.5px]">
          <ProductPrice p={p} shown={shown} />
        </span>
        {p.options.length > 0 && <span className="text-[13px] text-subtle">{p.options.length === 1 ? "1 option" : `${p.options.length} options`}</span>}
        <span role="status" className={said ? "text-[13px] text-ink-2" : "sr-only"}>
          {said === "added" ? "Added to your basket" : said === "full" ? `A basket holds up to ${MAX_BASKET_LINES} products` : ""}
        </span>
      </div>
    </li>
  );
}
