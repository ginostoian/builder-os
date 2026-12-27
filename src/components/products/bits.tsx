import Link from "next/link";
import { Package } from "lucide-react";
import { formatGBP } from "@/core/money";
import { catalogueFile, priceFrom, stockState, totalStock, type ProductOption } from "@/core/products";
import { cn } from "@/lib/utils";

/** The three parts of the catalogue, as tabs. */
export function ProductTabs({ active }: { active: "products" | "baskets" | "settings" }) {
  const tabs = [
    { id: "products", label: "Products", href: "/app/products" },
    { id: "baskets", label: "Baskets", href: "/app/products/baskets" },
    { id: "settings", label: "Link and settings", href: "/app/products/settings" },
  ] as const;
  return (
    <nav aria-label="Product catalogue" className="flex flex-none gap-5 border-b border-hairline">
      {tabs.map((t) => (
        <Link key={t.id} href={t.href} aria-current={t.id === active ? "page" : undefined} className={cn("-mb-px border-b-2 pb-2.5 font-medium", t.id === active ? "border-ink text-ink" : "border-transparent text-ink-2 hover:text-ink")}>
          {t.label}
        </Link>
      ))}
    </nav>
  );
}

/** A product's picture, or a quiet stand-in. */
export function ProductPicture({ src, alt = "", className }: { src: string | null; alt?: string; className?: string }) {
  const url = src && catalogueFile(src);
  return (
    <span className={cn("flex items-center justify-center overflow-hidden bg-surface text-subtle", className)}>
      {url ? (
        // eslint-disable-next-line @next/next/no-img-element -- already sized for this, from our own /files route
        <img src={url} alt={alt} loading="lazy" className="size-full object-cover" />
      ) : (
        <Package className="size-1/4 max-w-8 opacity-60" strokeWidth={1.4} aria-hidden />
      )}
    </span>
  );
}

type Priced = { pricePence: number | null; stock: number | null; options: ProductOption[]; unit: string };

/** In the app, prices are always before VAT. */
export function priceText(p: Priced): string {
  const price = priceFrom(p);
  return price ? `${price.from ? "From " : ""}${formatGBP(price.pence)}${p.unit === "each" ? "" : ` / ${p.unit}`}` : "No price";
}

export function stockText(p: Priced): { text: string; low: boolean } | null {
  const n = totalStock(p);
  if (p.options.some((o) => o.stock === 0) && n !== 0) return { text: "Some options out of stock", low: true };
  if (n === null) return null;
  return { text: n === 0 ? "Out of stock" : `${n.toLocaleString("en-GB")} in stock`, low: stockState(n) !== "in" };
}
