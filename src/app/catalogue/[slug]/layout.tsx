import Link from "next/link";
import { notFound } from "next/navigation";
import { BasketButton } from "@/components/catalogue/basket-store";
import { CompanyMark } from "@/components/portal/quote-document";
import { inkOn } from "@/core/products";
import { openCatalogue } from "@/server/catalogue";

/** A company's public catalogue, in its own colours. */
export default async function CatalogueLayout({ params, children }: { params: Promise<{ slug: string }>; children: React.ReactNode }) {
  const { slug } = await params;
  const c = await openCatalogue(slug);
  if (!c) notFound();
  const { company } = c;
  const name = company.tradingName ?? company.name;
  const colour = company.brandColour ?? "#10100f";
  return (
    <div className="flex min-h-dvh flex-col bg-background font-sans text-[15px] text-ink" style={{ "--shop": colour, "--on-shop": inkOn(colour) } as React.CSSProperties}>
      <a href="#main" className="sr-only focus:not-sr-only focus:absolute focus:z-50 focus:bg-card focus:p-3">
        Skip to the products
      </a>
      <header className="mx-auto flex w-full max-w-[1240px] items-center justify-between gap-4 px-4 py-4 sm:px-6 print:hidden">
        <Link href={`/catalogue/${c.slug}`} className="flex min-w-0 items-center gap-3 font-semibold">
          <CompanyMark company={company} />
          {!company.logoUrl && <span className="truncate">{name}</span>}
        </Link>
        <BasketButton slug={c.slug} />
      </header>
      <main id="main" className="flex flex-1 flex-col">
        {children}
      </main>
      <footer className="border-t border-line print:hidden">
        <div className="mx-auto flex w-full max-w-[1240px] flex-wrap items-center justify-between gap-x-8 gap-y-3 px-4 py-8 text-[14px] text-ink-2 sm:px-6">
          <p>
            <span className="font-semibold text-ink">{name}</span>
            {company.phone && (
              <>
                {" · "}
                <a href={`tel:${company.phone.replace(/[^\d+]/g, "")}`} className="hover:underline">{company.phone}</a>
              </>
            )}
            {company.email && (
              <>
                {" · "}
                <a href={`mailto:${company.email}`} className="break-all hover:underline">{company.email}</a>
              </>
            )}
          </p>
          <p className="text-[12.5px] text-subtle">Nothing is bought on this page, and saving a basket doesn&apos;t reserve stock. Powered by Builder OS.</p>
        </div>
      </footer>
    </div>
  );
}
