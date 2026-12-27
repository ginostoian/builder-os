import type { Metadata } from "next";
import Link from "next/link";
import { ArrowUpRight, Plus, Search, Star, Upload } from "lucide-react";
import { requirePermission, withSession } from "@/auth/session";
import { Panel, ScreenTitle } from "@/components/app/app-shell";
import { LiveAppShell } from "@/components/app/live-app-shell";
import { CopyButton } from "@/components/app/quotes/send-dialog";
import { WhatsAppButton } from "@/components/app/whatsapp-button";
import { priceText, ProductPicture, ProductTabs, stockText } from "@/components/products/bits";
import { FindBasket } from "@/components/products/find-basket";
import { LiveToggle } from "@/components/products/product-row";
import { Button } from "@/components/ui/button";
import { FREE_CATALOGUE_PRODUCTS } from "@/core/plans";
import { orderCategories } from "@/core/products";
import { getCatalogue, listProducts, productCounts, type ProductFilter } from "@/db/products";
import { cn } from "@/lib/utils";
import { appOrigin, catalogueUrl } from "@/server/origin";
import { hasFeature } from "@/server/plan";

export const metadata: Metadata = { title: "Product catalogue" };

type Params = { q: string; category: string; show: string; page: string };
const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v) ?? "";
const SHOW: { id: ProductFilter; label: string }[] = [
  { id: "all", label: "All" },
  { id: "live", label: "Shown" },
  { id: "draft", label: "Drafts" },
  { id: "out", label: "Out of stock" },
];

export default async function ProductsPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const session = await requirePermission("products.edit");
  const raw = await searchParams;
  const current: Params = { q: one(raw.q).trim().slice(0, 200), category: one(raw.category), show: one(raw.show), page: one(raw.page) };
  const show = SHOW.find((s) => s.id === current.show)?.id ?? "all";
  const page = Math.max(1, Number.parseInt(current.page, 10) || 1);
  const [{ products, hasMore }, counts, c] = await withSession(session, async (tx) => [
    await listProducts(tx, session.orgId, { search: current.q, category: current.category || undefined, show, page }),
    await productCounts(tx, session.orgId),
    await getCatalogue(tx, session.orgId),
  ]);
  const limited = !(await hasFeature("unlimited_quotes"));
  const link = c.live && c.slug ? catalogueUrl(await appOrigin(), c.slug) : null;
  const href = (change: Partial<Params>) => {
    const qs = new URLSearchParams(Object.entries({ ...current, page: "", ...change }).filter(([k, v]) => v && !(k === "show" && v === "all")));
    return `/app/products${qs.size ? `?${qs}` : ""}`;
  };
  const filtered = Boolean(current.q || current.category || show !== "all");
  const chip = (active: boolean) => cn("rounded-full px-3 py-1 text-[12.5px] font-medium", active ? "bg-ink text-on-ink" : "bg-card text-ink-2 shadow-ring hover:text-ink");

  return (
    <LiveAppShell active="products">
      <div className="flex min-h-0 flex-1 flex-col gap-4 overflow-auto bg-surface-2 px-4 py-5 lg:px-6">
        <ScreenTitle title="Product catalogue" subtitle="Everything you supply, on a page you can share with anyone.">
          <Button variant="secondary" asChild>
            <Link href="/app/products/import">
              <Upload className="text-ink-2" />
              Import
            </Link>
          </Button>
          <Button asChild>
            <Link href={`/app/products/new${current.category ? `?category=${encodeURIComponent(current.category)}` : ""}`}>
              <Plus />
              New product
            </Link>
          </Button>
        </ScreenTitle>
        <ProductTabs active="products" />

        {counts.total > 0 && (
          <Panel className="grid flex-none gap-5 p-4 md:grid-cols-2">
            <div className="flex min-w-0 flex-col gap-1.5">
              <h2 className="text-[13.5px] font-semibold">{link ? "Your catalogue is on" : "Your catalogue is off"}</h2>
              {link ? (
                <>
                  <div className="flex flex-wrap gap-2">
                    <CopyButton text={link} />
                    <WhatsAppButton phone={null} text={`Have a look through our products and save the ones you like: ${link}`} />
                    <Button variant="secondary" asChild>
                      <a href={link} target="_blank" rel="noreferrer">
                        View it
                        <ArrowUpRight className="text-ink-2" />
                      </a>
                    </Button>
                  </div>
                  <p className="truncate text-[12px] text-subtle">{link.replace(/^https?:\/\//, "")}</p>
                </>
              ) : (
                <>
                  <div>
                    <Button variant="secondary" asChild>
                      <Link href="/app/products/settings">Choose a link and turn it on</Link>
                    </Button>
                  </div>
                  <p className="text-[12px] text-subtle">Nobody can see your products until you do.</p>
                </>
              )}
            </div>
            <FindBasket />
          </Panel>
        )}
        {limited && counts.total > 0 && (
          <p className="text-ink-2">
            {counts.total} of {FREE_CATALOGUE_PRODUCTS} products on the Free plan.{counts.live > FREE_CATALOGUE_PRODUCTS && ` Your catalogue shows the first ${FREE_CATALOGUE_PRODUCTS}.`}{" "}
            <Link href="/app/settings/billing" className="font-medium text-ink underline underline-offset-2">
              Upgrade for up to 1,000
            </Link>
          </p>
        )}

        {(counts.total > 0 || filtered) && (
          <div className="flex flex-none flex-wrap items-center gap-2">
            <form action="/app/products" className="relative w-full sm:w-[240px]">
              <Search className="pointer-events-none absolute top-1/2 left-2.5 size-3.5 -translate-y-1/2 text-subtle" />
              <input name="q" defaultValue={current.q} placeholder="Search products" aria-label="Search products" className="h-8 w-full rounded-md bg-card pr-2.5 pl-8 text-[13px] shadow-ring-input outline-none placeholder:text-subtle focus-visible:shadow-[0_0_0_1.5px_var(--ink)]" />
              {current.category && <input type="hidden" name="category" value={current.category} />}
              {show !== "all" && <input type="hidden" name="show" value={show} />}
            </form>
            {SHOW.map((s) => (
              <Link key={s.id} href={href({ show: s.id })} aria-current={show === s.id ? "true" : undefined} className={chip(show === s.id)}>
                {s.label}
              </Link>
            ))}
            {counts.categories.size > 0 && <span className="mx-1 hidden h-5 w-px bg-line sm:block" />}
            {orderCategories(counts.categories.keys(), c.settings.categories).map((name) => {
              const active = current.category.toLowerCase() === name.toLowerCase();
              return (
                <Link key={name} href={href({ category: active ? "" : name })} aria-current={active ? "true" : undefined} className={chip(active)}>
                  {name} <span className={active ? "text-on-ink/70" : "text-subtle"}>{counts.categories.get(name)}</span>
                </Link>
              );
            })}
          </div>
        )}

        {products.length === 0 ? (
          <Panel className="flex flex-col items-start gap-3 p-7">
            <h2 className="text-[15px] font-semibold">{filtered ? "Nothing matches" : "Show people what you supply"}</h2>
            <p className="max-w-[56ch] text-ink-2">
              {filtered
                ? "Try another word, or clear the filters."
                : "Add your floors, taps, doors, kitchens or anything else, with photos, and a price and stock if you like. People browse it on their phone, save a basket, and give you the code. Then it goes straight onto a quote."}
            </p>
            <div className="flex flex-wrap gap-2">
              {filtered ? (
                <Button variant="secondary" asChild>
                  <Link href="/app/products">Clear the filters</Link>
                </Button>
              ) : (
                <>
                  <Button asChild>
                    <Link href="/app/products/new">Add your first product</Link>
                  </Button>
                  <Button variant="secondary" asChild>
                    <Link href="/app/products/import">Import a spreadsheet</Link>
                  </Button>
                </>
              )}
            </div>
          </Panel>
        ) : (
          <ul className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-4 2xl:grid-cols-5">
            {products.map((p) => {
              const stock = stockText(p);
              return (
                <li key={p.id} className="relative flex flex-col overflow-hidden rounded-xl bg-card shadow-ring transition-shadow hover:shadow-ring-input">
                  <ProductPicture src={p.photos[0]?.thumb ?? null} className="aspect-[4/3] w-full" />
                  <div className="flex flex-1 flex-col gap-0.5 p-3">
                    <Link href={`/app/products/${p.id}`} className="line-clamp-2 font-medium after:absolute after:inset-0">
                      {p.featured && <Star className="mr-1 mb-0.5 inline size-3 fill-current text-brand" aria-label="Featured" />}
                      {p.name}
                    </Link>
                    <span className="text-ink-2 tabular">{priceText(p)}</span>
                    <span className="mt-auto flex flex-wrap items-center justify-between gap-2 pt-2">
                      <span className={cn("text-[12px]", stock?.low ? "text-warning" : "text-subtle")}>{stock?.text ?? (p.options.length ? `${p.options.length} options` : "")}</span>
                      <span className="relative z-10">
                        <LiveToggle id={p.id} live={p.live} name={p.name} />
                      </span>
                    </span>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
        {(page > 1 || hasMore) && (
          <nav aria-label="Pages" className="flex justify-between">
            {page > 1 ? <Link href={href({ page: String(page - 1) })} className="font-medium">Previous</Link> : <span />}
            {hasMore && <Link href={href({ page: String(page + 1) })} className="font-medium">Next</Link>}
          </nav>
        )}
      </div>
    </LiveAppShell>
  );
}
