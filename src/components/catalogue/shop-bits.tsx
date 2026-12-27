import { Minus, Package, Plus } from "lucide-react";
import { formatGBP } from "@/core/money";
import { catalogueFile, MAX_BASKET_QTY, priceFrom, shownPrice, stockState, totalStock, vatSuffix, type CatalogueProduct, type VatDisplay } from "@/core/products";
import { cn } from "@/lib/utils";

export type Shown = { vat: VatDisplay; vatBps: number };

export const buttonClass = "inline-flex h-12 items-center justify-center gap-2 rounded-full bg-(--shop) px-6 text-[15px] font-semibold text-(--on-shop) transition-opacity hover:opacity-90 disabled:opacity-50";
export const quietButtonClass = "inline-flex h-12 items-center justify-center gap-2 rounded-full bg-card px-6 text-[15px] font-medium shadow-ring-input hover:bg-hover disabled:opacity-50";
export const fieldClass = "h-12 w-full rounded-xl bg-card px-3.5 text-[16px] shadow-ring-input outline-none placeholder:text-subtle focus-visible:shadow-[0_0_0_1.5px_var(--ink)] sm:text-[15px]";

export function Photo({ src, alt, className, eager }: { src: string | null; alt: string; className?: string; eager?: boolean }) {
  const url = src && catalogueFile(src);
  return url ? (
    // eslint-disable-next-line @next/next/no-img-element -- already sized for this, from our own /files route
    <img src={url} alt={alt} loading={eager ? "eager" : "lazy"} className={cn("size-full object-cover", className)} />
  ) : (
    <span className={cn("flex size-full items-center justify-center text-ink-2/35", className)}>
      <Package className="size-1/5 max-w-14" strokeWidth={1.1} aria-hidden />
    </span>
  );
}

/** A price as this catalogue shows it. */
export function Price({ pence, unit, from = false, shown, size = "md" }: { pence: number | null; unit: string; from?: boolean; shown: Shown; size?: "md" | "lg" }) {
  if (pence === null) return <span className={cn("text-ink-2", size === "lg" && "text-[18px]")}>Ask for a price</span>;
  const suffix = [unit === "each" ? "" : `per ${unit}`, vatSuffix(shown.vat)].filter(Boolean).join(" ");
  return (
    <span className="tabular">
      {from && <span className="text-ink-2">From </span>}
      <span className={cn("font-semibold", size === "lg" && "text-[26px] tracking-[-0.02em]")}>{formatGBP(shownPrice(pence, shown.vat, shown.vatBps))}</span>
      {suffix && <span className={cn("text-ink-2", size === "lg" ? "text-[14px]" : "text-[12.5px]")}> {suffix}</span>}
    </span>
  );
}
export function ProductPrice({ p, shown, size }: { p: CatalogueProduct; shown: Shown; size?: "md" | "lg" }) {
  const price = priceFrom(p);
  return <Price pence={price?.pence ?? null} from={price?.from} unit={p.unit} shown={shown} size={size} />;
}

export function Stock({ n, className }: { n: number | null; className?: string }) {
  const state = stockState(n);
  if (!state) return null;
  return (
    <span className={cn("inline-flex items-center gap-1.5 text-[13px]", state === "in" ? "text-success" : state === "low" ? "text-warning" : "text-ink-2", className)}>
      <span className={cn("size-1.5 rounded-full", state === "in" ? "bg-success" : state === "low" ? "bg-warning" : "bg-ink-2/50")} />
      {state === "in" ? "In stock" : state === "low" ? `Only ${n} left` : "Out of stock"}
    </span>
  );
}
export const outOfStock = (p: CatalogueProduct) => totalStock(p) === 0;

export function Quantity({ value, onChange, label }: { value: number; onChange: (n: number) => void; label: string }) {
  const step = "flex size-11 flex-none items-center justify-center rounded-full text-ink-2 hover:bg-hover disabled:opacity-35";
  return (
    <span className="inline-flex h-12 items-center rounded-full bg-card px-0.5 shadow-ring-input">
      <button type="button" aria-label={`One fewer ${label}`} disabled={value <= 1} onClick={() => onChange(value - 1)} className={step}>
        <Minus className="size-4" />
      </button>
      <input
        aria-label={`How many ${label}`}
        inputMode="numeric"
        className="w-11 bg-transparent text-center text-[16px] font-medium tabular outline-none focus-visible:underline"
        value={value}
        onChange={(e) => onChange(Math.min(MAX_BASKET_QTY, Math.max(1, Number(e.target.value.replace(/\D/g, "")) || 1)))}
      />
      <button type="button" aria-label={`One more ${label}`} disabled={value >= MAX_BASKET_QTY} onClick={() => onChange(value + 1)} className={step}>
        <Plus className="size-4" />
      </button>
    </span>
  );
}
