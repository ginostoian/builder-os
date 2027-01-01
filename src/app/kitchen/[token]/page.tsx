import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { ClientKitchen } from "@/components/kitchen/client-kitchen";
import { CompanyMark } from "@/components/portal/quote-document";
import { inkOn } from "@/core/products";
import { openKitchen } from "@/server/kitchen";
import { formToken } from "@/server/rate-limit";

type Props = { params: Promise<{ token: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const k = await openKitchen((await params).token);
  return { title: { absolute: k ? `${k.name} · ${k.company.tradingName ?? k.company.name}` : "Kitchen" }, robots: { index: false, follow: false }, referrer: "no-referrer" };
}

/** A kitchen a company has shared, in its own colours. */
export default async function SharedKitchenPage({ params }: Props) {
  const { token } = await params;
  const k = await openKitchen(token);
  if (!k) notFound();
  const { company } = k;
  const name = company.tradingName ?? company.name;
  const colour = company.brandColour ?? "#10100f";
  return (
    <div className="flex min-h-dvh flex-col bg-background font-sans text-[15px] text-ink" style={{ "--shop": colour, "--on-shop": inkOn(colour) } as React.CSSProperties}>
      <header className="mx-auto flex w-full max-w-[1320px] flex-wrap items-center gap-x-5 gap-y-2 px-4 py-4 sm:px-6">
        <span className="flex min-w-0 items-center gap-3 font-semibold">
          <CompanyMark company={company} />
          {!company.logoUrl && <span className="truncate">{name}</span>}
        </span>
        <h1 className="min-w-0 truncate text-[17px] font-semibold tracking-[-0.02em] sm:ml-auto">{k.name}</h1>
      </header>
      <main className="flex-1">
        <ClientKitchen token={token} doc={k.plan} choices={k.choices} message={k.message} pricePence={k.pricePence} company={name} formToken={formToken("kitchen")} />
      </main>
      <footer className="border-t border-line">
        <div className="mx-auto flex w-full max-w-[1320px] flex-wrap items-center justify-between gap-x-8 gap-y-2 px-4 py-6 text-[14px] text-ink-2 sm:px-6">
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
          <p className="text-[12.5px] text-subtle">Pictures show the idea. Real colours, patterns and sizes can differ a little. Powered by Builder OS.</p>
        </div>
      </footer>
    </div>
  );
}
