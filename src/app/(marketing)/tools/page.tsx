import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight, CalendarClock, Calculator, Droplets, FileText, Hammer, Home, Percent, PiggyBank, ReceiptText, TrendingUp } from "lucide-react";
import { Eyebrow } from "@/components/brand";
import { Container, DarkCtaBand, H1 } from "@/components/marketing/pieces";
import { siteLinks } from "@/components/marketing/links";
import { JsonLd } from "@/components/seo/json-ld";
import { GUIDES, guidePath } from "@/lib/content/guides";
import { TOOLS, toolPath } from "@/lib/content/tools";
import { absoluteUrl, breadcrumbSchema, graph, pageMetadata, webPageSchema } from "@/lib/seo";

const TITLE = "Free Calculators for Builders: CIS, VAT, Profit";
const DESCRIPTION =
  "Free tools for UK builders: a CIS deduction calculator, a VAT reverse charge checker, markup vs margin, quote and invoice templates. No sign-up.";

export const metadata: Metadata = pageMetadata({ title: TITLE, description: DESCRIPTION, path: siteLinks.tools, ownImage: true });

const ICONS: Record<string, typeof Calculator> = {
  "profit-leak-check": Droplets,
  "renovation-cost-calculator": Home,
  "cis-calculator": Calculator,
  "reverse-charge-vat-checker": Percent,
  "markup-margin-calculator": Calculator,
  "revenue-profit-calculator": TrendingUp,
  "retention-calculator": PiggyBank,
  "late-payment-interest-calculator": CalendarClock,
  "day-rate-calculator": Hammer,
  "builders-quote-template": FileText,
  "builders-invoice-template": ReceiptText,
};

/** The free tools hub: every calculator, with a line on what each one answers. */
export default function ToolsPage() {
  return (
    <>
      <JsonLd
        data={graph(
          webPageSchema({ path: siteLinks.tools, name: TITLE, description: DESCRIPTION, type: "CollectionPage" }),
          {
            "@type": "ItemList",
            name: TITLE,
            itemListElement: TOOLS.map((t, i) => ({ "@type": "ListItem", position: i + 1, name: t.name, url: absoluteUrl(toolPath(t.slug)) })),
          },
          breadcrumbSchema([
            { name: "Home", path: "/" },
            { name: "Free tools", path: siteLinks.tools },
          ]),
        )}
      />
      <section className="px-6 pt-[72px] text-center">
        <div className="mx-auto flex max-w-[760px] flex-col items-center gap-[18px]">
          <Eyebrow>Free tools · no sign-up</Eyebrow>
          <H1 className="text-[clamp(36px,5.2vw,60px)]">Free calculators and templates for builders</H1>
          <p className="max-w-[580px] text-lg leading-[1.55] text-ink-2">
            CIS, VAT, day rates, retention: the sums that cost you money when they&apos;re wrong. Free, with nothing to sign up for.
          </p>
        </div>
      </section>
      <section className="px-6 pt-14">
        <Container className="grid max-w-[1000px] gap-4 sm:grid-cols-2">
          {TOOLS.map((t) => {
            const Icon = ICONS[t.slug] ?? Calculator;
            return (
              <Link
                key={t.slug}
                href={toolPath(t.slug)}
                className="group flex flex-col gap-3 rounded-[20px] bg-card p-7 shadow-ring transition-shadow hover:shadow-[0_0_0_1px_var(--input),0_12px_32px_-16px_rgb(16_16_15/0.25)]"
              >
                <span className="flex size-11 items-center justify-center rounded-xl bg-brand-soft text-brand">
                  <Icon className="size-5" />
                </span>
                <h2 className="text-[20px] font-semibold tracking-[-0.02em] text-ink">{t.name}</h2>
                <p className="text-[15px] leading-[1.55] text-ink-2">{t.summary}</p>
                <span className="mt-auto inline-flex items-center gap-1.5 pt-2 text-[15px] font-medium text-ink group-hover:text-ink-2">
                  Open the calculator
                  <ArrowRight className="size-[15px]" />
                </span>
              </Link>
            );
          })}
        </Container>
        <Container className="mt-14 max-w-[1000px]">
          <h2 className="text-[28px] font-semibold tracking-[-0.03em] text-ink">Free guides to download</h2>
          <div className="mt-5 grid gap-4 md:grid-cols-3">
            {GUIDES.map((g) => (
              <Link key={g.slug} href={`${guidePath(g.slug)}?from=tools`} className="group flex flex-col gap-2 rounded-[20px] bg-brand-soft p-6">
                <span className="text-[18px] font-semibold tracking-[-0.02em] text-ink">{g.name}</span>
                <span className="text-[14.5px] leading-[1.5] text-ink-3">{g.summary}</span>
                <span className="mt-auto inline-flex items-center gap-1.5 pt-3 text-[14.5px] font-medium text-ink">
                  Take a look
                  <ArrowRight className="size-3.5" />
                </span>
              </Link>
            ))}
          </div>
        </Container>
      </section>
      <section className="px-6 pt-28 pb-28">
        <DarkCtaBand
          className="py-[clamp(48px,7vw,80px)] [&>div]:gap-[18px]"
          titleClassName="text-[clamp(32px,4.6vw,54px)]"
          title="One wrong sum can cost you the profit on a job."
          body="Builder OS works out VAT, CIS, markup and margin as you go, so you're not checking it at midnight."
          primaryHref={siteLinks.startFree}
        />
      </section>
    </>
  );
}
