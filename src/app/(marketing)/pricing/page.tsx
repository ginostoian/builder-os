import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight, Check, Minus } from "lucide-react";
import { Eyebrow } from "@/components/brand";
import { siteLinks } from "@/components/marketing/links";
import { Container, DarkCtaBand, H1, H2 } from "@/components/marketing/pieces";
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "@/components/ui/accordion";
import { PlanCards } from "@/components/marketing/plan-cards";
import { comparison, faqs, plans, type Cell } from "@/lib/content/pricing";
import { cn } from "@/lib/utils";
import { breadcrumbSchema, faqSchema, graph, pageMetadata, softwareSchema, webPageSchema } from "@/lib/seo";
import { JsonLd } from "@/components/seo/json-ld";

export const metadata: Metadata = pageMetadata({ title: "Pricing: one price for the whole company", description: "One price for the whole company. Free, Essentials £49 and Pro £89 a month plus VAT for our first 100 companies, or pay yearly and get 2 months free. Add your whole team at no extra cost.", path: "/pricing" });

function CompareCell({ value }: { value: Cell }) {
  if (value === true)
    return (
      <span className="flex justify-center text-ink">
        <Check className="size-4" aria-label="Included" />
      </span>
    );
  if (value === false)
    return (
      <span className="flex justify-center text-faint">
        <Minus className="size-4" aria-label="Not included" />
      </span>
    );
  return <span className="text-center text-ink-4">{value}</span>;
}

export default function PricingPage() {
  return (
    <>
      <JsonLd
        data={graph(
          webPageSchema({ path: "/pricing", name: "Builder OS pricing", description: "Free, Essentials and Pro plans, priced per company, monthly or yearly." }),
          softwareSchema(),
          faqSchema(faqs.map(([q, a]) => ({ q, a }))),
          breadcrumbSchema([
            { name: "Home", path: "/" },
            { name: "Pricing", path: "/pricing" },
          ]),
        )}
      />
      <section className="px-6 pt-[88px] text-center">
        <div className="mx-auto flex max-w-[760px] flex-col items-center gap-[18px]">
          <Eyebrow>Pricing</Eyebrow>
          <H1 className="text-[clamp(40px,5.6vw,64px)]">Growing your team shouldn&apos;t grow your software bill.</H1>
          <p className="max-w-[560px] text-lg leading-[1.55] text-ink-2">One price covers the office and everyone on site. Start free, pay monthly or yearly, and cancel when you like.</p>
        </div>
      </section>

      <section className="px-6 pt-14">
        <PlanCards />
        <Container className="mt-4 flex flex-wrap items-center justify-between gap-4 rounded-[20px] bg-card px-8 py-6 shadow-ring">
          <div>
            <div className="text-base font-semibold">Dreading moving everything across?</div>
            <div className="mt-1 text-[14.5px] text-ink-2">Send us your price list and clients and we&apos;ll put them in for you, free on any paid plan. We&apos;ll set up your first quote with you too.</div>
          </div>
          <Link
            href={siteLinks.demo}
            className="flex h-10 items-center gap-1.5 rounded-[11px] px-4 text-[14.5px] font-medium text-ink shadow-ring-input hover:bg-hover"
          >
            Talk to us
            <ArrowRight className="size-3.5" />
          </Link>
        </Container>
      </section>

      <section className="px-6 pt-28">
        <Container>
          <H2 className="mb-8 text-[clamp(28px,3.4vw,40px)] leading-[1.1]">Compare plans</H2>
          <div className="overflow-x-auto rounded-[18px] bg-card shadow-ring">
            <table className="w-full min-w-[720px] border-collapse text-[14.5px]">
              <thead>
                <tr className="border-b border-hairline text-[15px]">
                  <th className="w-1/2 px-6 py-[18px]" />
                  {plans.map((p) => (
                    <th key={p.id} className="py-[18px] text-center font-semibold">
                      {p.name}
                    </th>
                  ))}
                </tr>
              </thead>
              {comparison.map((g) => (
                <tbody key={g.group}>
                  <tr>
                    <th colSpan={4} className="px-6 pt-[22px] pb-2 text-left font-mono text-[12.5px] font-medium text-subtle">
                      {g.group}
                    </th>
                  </tr>
                  {g.rows.map(([label, ...cells]) => (
                    <tr key={label} className="border-t border-line">
                      <th scope="row" className="px-6 py-3 text-left font-normal text-ink-4">
                        {label}
                      </th>
                      {cells.map((c, i) => (
                        <td key={i} className="py-3 text-center">
                          <CompareCell value={c} />
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              ))}
              <tbody>
                <tr>
                  <td colSpan={4} className="h-3" />
                </tr>
              </tbody>
            </table>
          </div>
        </Container>
      </section>

      <section className="px-6 pt-28">
        <Container className="grid grid-cols-[repeat(auto-fit,minmax(min(100%,340px),1fr))] gap-x-16 gap-y-10">
          <div className="flex flex-col gap-3.5">
            <H2 className="text-[clamp(28px,3.4vw,40px)] leading-[1.1]">Questions</H2>
            <p className="max-w-[360px] text-base leading-[1.55] text-ink-2">
              Can&apos;t find what you&apos;re after? Email{" "}
              <Link href={siteLinks.contact} className="text-ink underline">
                hello@builder-os.co.uk
              </Link>{" "}
              and a person will reply, usually within one working day.
            </p>
          </div>
          <Accordion type="single" collapsible defaultValue="0" className="border-t border-border">
            {faqs.map(([q, a], i) => (
              <AccordionItem key={q} value={String(i)}>
                <AccordionTrigger>{q}</AccordionTrigger>
                <AccordionContent>{a}</AccordionContent>
              </AccordionItem>
            ))}
          </Accordion>
        </Container>
      </section>

      <section className="px-6 pt-32 pb-28">
        <DarkCtaBand
          className="py-[clamp(48px,7vw,80px)] [&>div]:gap-[18px]"
          titleClassName="text-[clamp(32px,4.6vw,54px)]"
          title="Start with the quote you&apos;re putting off."
          body="Free, with no card. If it doesn't save you an evening, you've lost nothing."
          primaryHref={siteLinks.startFree}
        />
      </section>
    </>
  );
}
