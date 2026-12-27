import type { Metadata } from "next";
import Link from "next/link";
import { ChevronRight } from "lucide-react";
import { requirePermission, withSession } from "@/auth/session";
import { Panel, ScreenTitle } from "@/components/app/app-shell";
import { LiveAppShell } from "@/components/app/live-app-shell";
import { ProductTabs } from "@/components/products/bits";
import { FindBasket } from "@/components/products/find-basket";
import { Badge } from "@/components/ui/badge";
import { formatGBP } from "@/core/money";
import { basketTotal, formatCode } from "@/core/products";
import { longDate } from "@/core/quote-snapshot";
import { quoteRef } from "@/core/quote";
import { listBaskets } from "@/db/products";
import { cn } from "@/lib/utils";

export const metadata: Metadata = { title: "Saved baskets" };

export default async function BasketsPage({ searchParams }: { searchParams: Promise<{ show?: string | string[]; page?: string | string[] }> }) {
  const session = await requirePermission("products.edit");
  const raw = await searchParams;
  const details = raw.show === "details";
  const page = Math.max(1, Number.parseInt(String(raw.page ?? ""), 10) || 1);
  const { baskets, hasMore } = await withSession(session, (tx) => listBaskets(tx, session.orgId, { details, page }));
  const chip = (active: boolean) => cn("rounded-full px-3 py-1 text-[12.5px] font-medium", active ? "bg-ink text-on-ink" : "bg-card text-ink-2 shadow-ring hover:text-ink");
  const href = (p: number) => `/app/products/baskets?${new URLSearchParams({ ...(details && { show: "details" }), page: String(p) })}`;
  return (
    <LiveAppShell active="products" crumbs={["Product catalogue", "Baskets"]}>
      <div className="flex min-h-0 flex-1 flex-col gap-4 overflow-auto bg-surface-2 px-4 py-5 lg:px-6">
        <ScreenTitle title="Product catalogue" subtitle="What people picked. Nothing here has been bought or reserved." />
        <ProductTabs active="baskets" />
        <Panel className="flex-none p-4">
          <FindBasket />
        </Panel>
        <div className="flex gap-2">
          <Link href="/app/products/baskets" className={chip(!details)}>All</Link>
          <Link href="/app/products/baskets?show=details" className={chip(details)}>Left their details</Link>
        </div>
        {baskets.length === 0 ? (
          <Panel className="p-7 text-ink-2">{details ? "Nobody has left their details yet." : "No baskets yet. They show here as soon as someone saves one from your catalogue."}</Panel>
        ) : (
          <ul className="flex-none overflow-hidden rounded-[14px] bg-card shadow-ring">
            {baskets.map((b) => {
              const total = basketTotal(b.content);
              const items = b.content.lines.length;
              return (
                <li key={b.id} className="border-b border-line last:border-0">
                  <Link href={`/app/products/baskets/${b.id}`} className="flex items-center gap-3 px-4 py-3 hover:bg-hover">
                    <span className="min-w-0 flex-1">
                      <span className="flex items-center gap-2">
                        <span className="truncate font-medium">{b.name ?? b.email ?? b.phone ?? "Someone"}</span>
                        <span className="flex-none text-[12px] text-subtle tabular">{formatCode(b.code)}</span>
                      </span>
                      <span className="block truncate text-[12.5px] text-subtle">
                        {items} {items === 1 ? "product" : "products"} · {b.content.lines.map((l) => l.name).join(", ")}
                      </span>
                    </span>
                    <span className="hidden flex-none text-right text-ink-2 tabular sm:block">
                      {total.unpriced === items ? "" : `${total.unpriced ? "From " : ""}${formatGBP(total.pence)}`}
                      <span className="block text-[12px] text-subtle">{longDate(b.createdAt)}</span>
                    </span>
                    {b.quoteNumber ? <Badge tone="green">{quoteRef(b.quoteNumber)}</Badge> : !b.openedAt && <Badge tone="brand">New</Badge>}
                    <ChevronRight className="size-4 flex-none text-subtle" />
                  </Link>
                </li>
              );
            })}
          </ul>
        )}
        {(page > 1 || hasMore) && (
          <nav aria-label="Pages" className="flex justify-between">
            {page > 1 ? <Link href={href(page - 1)} className="font-medium">Newer</Link> : <span />}
            {hasMore && <Link href={href(page + 1)} className="font-medium">Older</Link>}
          </nav>
        )}
      </div>
    </LiveAppShell>
  );
}
