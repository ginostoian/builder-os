import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowRight, Check, ChevronRight, Minus } from "lucide-react";
import { Screenshot } from "@/components/app/screenshot";
import { Eyebrow } from "@/components/brand";
import { FaqDetails } from "@/components/marketing/faq-details";
import { siteLinks } from "@/components/marketing/links";
import { KitchenLooks } from "@/components/marketing/kitchen-looks";
import { Container, DarkCtaBand, H1, H2, PrimaryCta, SecondaryCta } from "@/components/marketing/pieces";
import { VariationCard } from "@/components/marketing/variation-card";
import { JsonLd } from "@/components/seo/json-ld";
import { FEATURE_PAGES, featurePagePath, findFeaturePage } from "@/lib/content/feature-pages";
import { breadcrumbSchema, faqSchema, graph, pageMetadata, softwareSchema, webPageSchema } from "@/lib/seo";

export const dynamicParams = false;

export function generateStaticParams() {
  return FEATURE_PAGES.map((p) => ({ slug: p.slug }));
}

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const page = findFeaturePage((await params).slug);
  if (!page) return {};
  return pageMetadata({ title: page.title, description: page.description, path: featurePagePath(page.slug), ownImage: true });
}

const h2 = "text-[clamp(28px,3.4vw,40px)] leading-[1.1]";

/** One product page: what it gets you, how it works, what it doesn't do, and the questions people ask. */
export default async function FeatureDetailPage({ params }: { params: Promise<{ slug: string }> }) {
  const page = findFeaturePage((await params).slug);
  if (!page) notFound();
  const path = featurePagePath(page.slug);

  return (
    <>
      <JsonLd
        data={graph(
          webPageSchema({ path, name: page.title, description: page.description }),
          breadcrumbSchema([
            { name: "Home", path: "/" },
            { name: "Features", path: "/features" },
            { name: page.name, path },
          ]),
          faqSchema(page.faqs),
          softwareSchema(),
        )}
      />

      <section className="px-6 pt-10">
        <Container>
          <nav aria-label="Breadcrumb">
            <ol className="flex flex-wrap items-center gap-1 text-[13px] text-subtle">
              <li className="flex items-center gap-1">
                <Link href="/" className="hover:text-ink-2">
                  Home
                </Link>
                <ChevronRight className="size-3.5" aria-hidden />
              </li>
              <li className="flex items-center gap-1">
                <Link href={siteLinks.features} className="hover:text-ink-2">
                  Features
                </Link>
                <ChevronRight className="size-3.5" aria-hidden />
              </li>
              <li aria-current="page" className="text-ink-2">
                {page.name}
              </li>
            </ol>
          </nav>
          <div className="mt-10 flex max-w-[860px] flex-col gap-5">
            <Eyebrow>{page.eyebrow}</Eyebrow>
            <H1 className="text-[clamp(36px,5vw,62px)] leading-[1.02]">{page.h1}</H1>
            <p className="max-w-[680px] text-[clamp(17px,1.6vw,19px)] leading-[1.55] text-pretty text-ink-2">{page.intro}</p>
            <div className="mt-1 flex flex-wrap gap-2.5">
              <PrimaryCta href={siteLinks.startFree}>Start free</PrimaryCta>
              <SecondaryCta href={siteLinks.demo}>Book a demo</SecondaryCta>
            </div>
            <p className="text-[13.5px] text-subtle">{page.plans}</p>
          </div>
          <div className="mt-12">
            {page.screen === "variation" ? (
              <div className="grid justify-items-center rounded-[22px] bg-night px-5 py-14">
                <VariationCard />
              </div>
            ) : (
              <div className="rounded-[22px] bg-card/60 p-2.5 shadow-ring">
                <Screenshot screen={page.screen} url={page.url} />
              </div>
            )}
          </div>
        </Container>
      </section>

      <section className="px-6 pt-24">
        <Container>
          <H2 className={`mb-10 max-w-[720px] ${h2}`}>{page.outcomesTitle}</H2>
          <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 has-[>:nth-child(4):last-child]:lg:grid-cols-2">
            {page.outcomes.map((o) => (
              <li key={o.title} className="flex flex-col gap-2 rounded-[18px] bg-card p-6 shadow-ring">
                <span className="flex size-7 items-center justify-center rounded-lg bg-brand-soft text-brand-ink" aria-hidden>
                  <Check className="size-4" />
                </span>
                <h3 className="mt-1.5 text-[17.5px] leading-[1.25] font-semibold tracking-[-0.015em]">{o.title}</h3>
                <p className="text-[15px] leading-[1.55] text-ink-2">{o.body}</p>
              </li>
            ))}
          </ul>
        </Container>
      </section>

      {page.tryLooks && (
        <section className="px-6 pt-24">
          <Container>
            <H2 className={`max-w-[720px] ${h2}`}>{page.tryLooks.title}</H2>
            <p className="mt-4 mb-8 max-w-[680px] text-[17px] leading-[1.6] text-pretty text-ink-2">{page.tryLooks.body}</p>
            <KitchenLooks />
          </Container>
        </section>
      )}

      <section className="mt-24 bg-night px-6 py-24 text-night-ink">
        <Container>
          <H2 className={`mb-10 text-white ${h2}`}>{page.stepsTitle}</H2>
          <ol className="grid gap-8 sm:grid-cols-2 lg:grid-cols-4">
            {page.steps.map((s, i) => (
              <li key={s.title} className="flex flex-col gap-2">
                <span
                  className="flex size-8 items-center justify-center rounded-lg bg-night-well font-mono text-[13px] text-night-text shadow-[inset_0_0_0_1px_#2E2E2B]"
                  aria-hidden
                >
                  {i + 1}
                </span>
                <h3 className="mt-2 text-[17px] font-semibold text-white">{s.title}</h3>
                <p className="text-[15px] leading-[1.55] text-night-text">{s.body}</p>
              </li>
            ))}
          </ol>
        </Container>
      </section>

      <section className="px-6 pt-24">
        <Container className="grid gap-x-16 gap-y-14 lg:grid-cols-[minmax(0,1fr)_340px]">
          <div className="flex max-w-[720px] flex-col gap-12">
            {page.sections.map((s) => (
              <div key={s.title}>
                <H2 className="text-[clamp(24px,2.6vw,32px)] leading-[1.15]">{s.title}</H2>
                {s.body.map((b) => (
                  <p key={b} className="mt-4 text-[17px] leading-[1.65] text-pretty text-ink-2">
                    {b}
                  </p>
                ))}
              </div>
            ))}
            <div className="rounded-[18px] bg-muted p-6">
              <H2 className="text-[20px] leading-[1.2] tracking-[-0.02em]">What it doesn&apos;t do</H2>
              <ul className="mt-3 flex flex-col gap-2.5">
                {page.limits.map((l) => (
                  <li key={l} className="flex gap-2.5 text-[15.5px] leading-[1.55] text-ink-2">
                    <Minus className="mt-1 size-4 flex-none text-subtle" aria-hidden />
                    {l}
                  </li>
                ))}
              </ul>
            </div>
          </div>
          <aside aria-labelledby="related" className="self-start rounded-[20px] bg-card p-6 shadow-ring lg:sticky lg:top-24">
            <h2 id="related" className="text-[16px] font-semibold">
              Useful next
            </h2>
            <ul className="mt-4 flex flex-col gap-4">
              {page.related.map((r) => (
                <li key={r.href}>
                  <Link href={r.href} className="group block">
                    <span className="flex items-center gap-1 text-[15px] font-medium text-ink group-hover:text-ink-2">
                      {r.label}
                      <ArrowRight className="size-3.5 flex-none" aria-hidden />
                    </span>
                    <span className="mt-0.5 block text-[13.5px] leading-[1.45] text-ink-2">{r.note}</span>
                  </Link>
                </li>
              ))}
            </ul>
          </aside>
        </Container>
      </section>

      <section className="px-6 pt-24">
        <Container className="max-w-[820px]">
          <H2 className={`mb-6 ${h2}`}>Questions builders ask</H2>
          <FaqDetails faqs={page.faqs} />
        </Container>
      </section>

      <section className="px-6 pt-28 pb-28">
        <DarkCtaBand className="py-[clamp(56px,8vw,96px)]" title={page.cta.title} body={page.cta.body} primaryHref={siteLinks.startFree} />
      </section>
    </>
  );
}
