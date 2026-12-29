import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { Eyebrow } from "@/components/brand";
import { GuideCovers, ProfitCheckCard } from "@/components/magnets/magnet-card";
import { siteLinks } from "@/components/marketing/links";
import { Container, H1 } from "@/components/marketing/pieces";
import { JsonLd } from "@/components/seo/json-ld";
import { GUIDES, guidePath } from "@/lib/content/guides";
import { absoluteUrl, breadcrumbSchema, graph, pageMetadata, webPageSchema } from "@/lib/seo";

const TITLE = "Free guides and templates for builders";
const DESCRIPTION = "Free downloads for UK building firms: how to price work and keep your profit, a pack for getting paid on time, and what to ask on the first call.";

export const metadata: Metadata = pageMetadata({ title: TITLE, description: DESCRIPTION, path: siteLinks.guides });

export default function GuidesPage() {
  return (
    <>
      <JsonLd
        data={graph(
          webPageSchema({ path: siteLinks.guides, name: TITLE, description: DESCRIPTION, type: "CollectionPage" }),
          {
            "@type": "ItemList",
            name: TITLE,
            itemListElement: GUIDES.map((g, i) => ({ "@type": "ListItem", position: i + 1, name: g.name, url: absoluteUrl(guidePath(g.slug)) })),
          },
          breadcrumbSchema([
            { name: "Home", path: "/" },
            { name: "Free guides", path: siteLinks.guides },
          ]),
        )}
      />
      <section className="px-6 pt-[72px] text-center">
        <div className="mx-auto flex max-w-[760px] flex-col items-center gap-[18px]">
          <Eyebrow>Free guides</Eyebrow>
          <H1 className="text-[clamp(36px,5.2vw,60px)]">Free guides and templates for builders</H1>
          <p className="max-w-[580px] text-lg leading-[1.55] text-ink-2">
            Pricing, getting paid, and picking the right jobs. Short guides with real sums, and forms you can use tomorrow.
          </p>
        </div>
      </section>
      <section className="px-6 pt-14 pb-20">
        <Container className="grid max-w-[1120px] gap-5 md:grid-cols-3">
          {GUIDES.map((g) => (
            <Link
              key={g.slug}
              href={`${guidePath(g.slug)}?from=guides`}
              className="group flex flex-col overflow-hidden rounded-[22px] bg-card shadow-ring transition-shadow hover:shadow-[0_0_0_1px_var(--input),0_16px_36px_-20px_rgb(16_16_15/0.35)]"
            >
              <div className="bg-brand-soft px-6 pt-7 pb-1">
                <GuideCovers slug={g.slug} className="max-w-[250px]" />
              </div>
              <div className="flex flex-1 flex-col p-6">
                <h2 className="text-[22px] font-semibold tracking-[-0.025em] text-ink">{g.name}</h2>
                <div className="mt-1 text-[13px] text-subtle">{g.format}</div>
                <p className="mt-3 text-[15px] leading-[1.55] text-ink-2">{g.summary}</p>
                <span className="mt-auto inline-flex items-center gap-1.5 pt-5 text-[15px] font-medium text-ink">
                  Take a look
                  <ArrowRight className="size-[15px]" />
                </span>
              </div>
            </Link>
          ))}
        </Container>
        <Container className="max-w-[1120px]">
          <ProfitCheckCard from="guides" />
        </Container>
      </section>
    </>
  );
}
