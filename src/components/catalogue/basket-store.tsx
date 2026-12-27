"use client";

import * as React from "react";
import Link from "next/link";
import { ShoppingBasket } from "lucide-react";
import { basketLineInput, MAX_BASKET_LINES, MAX_BASKET_QTY, type BasketLineInput } from "@/core/products";
import { cn } from "@/lib/utils";

/**
 * The basket someone is filling, kept in their browser until they save it. Only which products and how many:
 * names and prices always come from the catalogue.
 */
const key = (slug: string) => `catalogue-basket:${slug}`;
const EMPTY: BasketLineInput[] = [];
const cache = new Map<string, { raw: string | null; lines: BasketLineInput[] }>();
const listeners = new Set<() => void>();
/** For browsers that don't allow storage: it still works until the page is closed. */
const memory = new Map<string, string>();

function readRaw(slug: string): string | null {
  try {
    return localStorage.getItem(key(slug)) ?? memory.get(slug) ?? null;
  } catch {
    return memory.get(slug) ?? null;
  }
}
function read(slug: string): BasketLineInput[] {
  const raw = readRaw(slug);
  const known = cache.get(slug);
  if (known && known.raw === raw) return known.lines;
  let lines = EMPTY;
  try {
    const parsed = basketLineInput.array().max(MAX_BASKET_LINES).safeParse(JSON.parse(raw ?? "[]"));
    if (parsed.success && parsed.data.length) lines = parsed.data;
  } catch {
    // Not ours, or damaged: start again.
  }
  cache.set(slug, { raw, lines });
  return lines;
}
function write(slug: string, lines: BasketLineInput[]) {
  const raw = JSON.stringify(lines);
  memory.set(slug, raw);
  try {
    localStorage.setItem(key(slug), raw);
  } catch {
    // Kept in memory instead.
  }
  listeners.forEach((l) => l());
}
function subscribe(listener: () => void) {
  listeners.add(listener);
  window.addEventListener("storage", listener);
  return () => {
    listeners.delete(listener);
    window.removeEventListener("storage", listener);
  };
}
const clamp = (n: number) => Math.max(1, Math.min(MAX_BASKET_QTY, Math.round(n) || 1));
const same = (a: BasketLineInput, b: { productId: string; optionId: string | null }) => a.productId === b.productId && a.optionId === b.optionId;

export function useBasket(slug: string) {
  const lines = React.useSyncExternalStore(subscribe, () => read(slug), () => EMPTY);
  return {
    lines,
    /** Different products, as 24 m² of floor is one thing to them. */
    count: lines.length,
    /** False when the basket is full. */
    add(line: BasketLineInput): boolean {
      const now = read(slug);
      const there = now.find((l) => same(l, line));
      if (!there && now.length >= MAX_BASKET_LINES) return false;
      write(slug, there ? now.map((l) => (l === there ? { ...l, qty: clamp(l.qty + line.qty) } : l)) : [...now, line]);
      return true;
    },
    setQty: (line: { productId: string; optionId: string | null }, qty: number) => write(slug, read(slug).map((l) => (same(l, line) ? { ...l, qty: clamp(qty) } : l))),
    remove: (line: { productId: string; optionId: string | null }) => write(slug, read(slug).filter((l) => !same(l, line))),
    replace: (next: BasketLineInput[]) => write(slug, next.slice(0, MAX_BASKET_LINES)),
  };
}

export function BasketButton({ slug }: { slug: string }) {
  const { count } = useBasket(slug);
  return (
    <Link href={`/catalogue/${slug}/basket`} className="relative inline-flex h-11 items-center gap-2 rounded-full bg-card px-4 text-[14px] font-medium shadow-ring transition-shadow hover:shadow-ring-input">
      <ShoppingBasket className="size-[18px]" strokeWidth={1.7} />
      <span className="max-sm:sr-only">Basket</span>
      <span aria-live="polite" className={cn("flex h-5 min-w-5 items-center justify-center rounded-full px-1.5 text-[11.5px] font-semibold tabular", count ? "bg-(--shop) text-(--on-shop)" : "bg-surface text-subtle")}>
        {count}
        <span className="sr-only"> in your basket</span>
      </span>
    </Link>
  );
}
