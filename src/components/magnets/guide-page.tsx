import Image from "next/image";
import Link from "next/link";
import { ArrowRight, Check, ChevronRight } from "lucide-react";
import { siteLinks } from "@/components/marketing/links";
import { Container, H1 } from "@/components/marketing/pieces";
import { JsonLd } from "@/components/seo/json-ld";
import { GUIDES, guidePath, type Guide } from "@/lib/content/guides";
import { breadcrumbSchema, faqSchema, graph, webPageSchema } from "@/lib/seo";
import { GuideCovers } from "./magnet-card";
import { MagnetForm } from "./magnet-form";

/** A guide's page: the download, pictures of real pages, then a useful read for free that Google can see too. */
export function GuidePage({
  guide: g,
  intro,
  children,
  faqs,
  disclaimer,
}: {
  guide: Guide;
  intro: string;
  children: React.ReactNode;
  faqs: { q: string; a: string }[];
  disclaimer: string;
}) {
  const path = guidePath(g.slug);
  const others = GUIDES.filter((x) => x.slug !== g.slug);
  return (
    <>
      <JsonLd
        data={graph(
          webPageSchema({ path, name: g.title, description: g.description, dateModified: g.updated }),
          breadcrumbSchema([
            { name: "Home", path: "/" },
            { name: "Free guides", path: siteLinks.guides },
            { name: g.name, path },
          ]),
          faqSchema(faqs),
        )}
      />
      <section className="px-6 pt-8 sm:pt-12">
        <Container className="max-w-[1120px]">
          <nav aria-label="Breadcrumb" className="flex flex-wrap items-center gap-1 text-[13px] text-subtle">
            <Link href="/" className="hover:text-ink-2">
              Home
            </Link>
            <ChevronRight className="size-3.5" aria-hidden />
            <Link href={siteLinks.guides} className="hover:text-ink-2">
              Free guides
            </Link>
            <ChevronRight className="size-3.5" aria-hidden />
            <span aria-current="page" className="text-ink-2">
              {g.name}
            </span>
          </nav>
          <div className="mt-7 grid items-center gap-10 lg:grid-cols-[1.12fr_1fr] lg:gap-14">
            <div>
              <div className="font-mono text-[13px] text-brand-ink">Free guide · {g.format}</div>
              <H1 className="mt-3 text-[clamp(36px,5vw,58px)] leading-[1.02]">{g.heading}</H1>
              <p className="mt-4 max-w-[560px] text-[17.5px] leading-[1.6] text-ink-2">{intro}</p>
              <ul className="mt-6 flex flex-col gap-2.5">
                {g.includes.map((t) => (
                  <li key={t} className="flex gap-2.5 text-[16px] leading-[1.45] text-ink-3">
                    <Check className="mt-1 size-4 flex-none text-brand" />
                    {t}
                  </li>
                ))}
              </ul>
            </div>
            <div className="flex flex-col gap-0">
              <GuideCovers slug={g.slug} className="max-w-[330px] lg:max-w-[360px]" />
              <div id="download" className="relative scroll-mt-24 rounded-[22px] bg-card p-5 shadow-[0_0_0_1px_var(--hairline),0_24px_48px_-28px_rgb(16_16_15/0.4)] sm:p-6">
                <MagnetForm magnet={g.slug} label={g.cta} count />
              </div>
            </div>
          </div>
        </Container>
      </section>

      <section className="pt-16 sm:pt-20" aria-label="A look inside">
        <Container className="max-w-[1168px] px-6">
          <h2 className="text-[26px] font-semibold tracking-[-0.03em] text-ink">A look inside</h2>
        </Container>
        <div
          tabIndex={0}
          role="group"
          aria-label="Pages from the guide"
          className="mt-5 flex snap-x gap-4 overflow-x-auto px-6 pb-5 min-[1168px]:mx-auto min-[1168px]:max-w-[1120px] min-[1168px]:px-0"
        >
          {g.pages.slice(1).map((p) => (
            <Image
              key={p.n}
              src={`/guides/${g.slug}/page-${p.n}.png`}
              alt={p.alt}
              width={794}
              height={1123}
              sizes="(max-width: 640px) 70vw, 268px"
              className="h-auto w-[70vw] max-w-[268px] flex-none snap-center rounded-lg shadow-[0_0_0_1px_var(--hairline)]"
            />
          ))}
        </div>
      </section>

      <section className="px-6 pt-14">
        <Container className="grid max-w-[1120px] gap-12 lg:grid-cols-[minmax(0,1fr)_300px]">
          <article className="flex max-w-[720px] flex-col gap-9 text-[16.5px] leading-[1.7] text-ink-2 [&_a]:text-ink [&_a]:underline [&_a]:underline-offset-2 [&_h2]:mb-3 [&_h2]:text-[27px] [&_h2]:leading-[1.2] [&_h2]:font-semibold [&_h2]:tracking-[-0.03em] [&_h2]:text-ink [&_h3]:mt-6 [&_h3]:mb-1.5 [&_h3]:text-[18.5px] [&_h3]:font-semibold [&_h3]:text-ink [&_li]:mt-1.5 [&_blockquote+p]:mt-4 [&_ol]:mt-2 [&_ol]:list-decimal [&_ol]:pl-5 [&_p+p]:mt-3 [&_strong]:font-semibold [&_strong]:text-ink [&_table]:mt-4 [&_table]:w-full [&_table]:text-[15px] [&_table]:leading-[1.5] [&_td]:border-b [&_td]:border-line [&_td]:py-2.5 [&_td]:pr-4 [&_td]:align-top [&_th]:border-b [&_th]:border-ink [&_th]:py-2 [&_th]:pr-4 [&_th]:text-left [&_th]:text-[13.5px] [&_th]:font-medium [&_th]:text-ink [&_ul]:mt-2 [&_ul]:list-disc [&_ul]:pl-5">
            {children}
            <div>
              <h2 id="faq">Questions people ask</h2>
              <div className="mt-2 border-t border-hairline">
                {faqs.map((f) => (
                  <details key={f.q} className="group border-b border-hairline py-1">
                    <summary className="flex cursor-pointer list-none items-start justify-between gap-4 py-3 text-[17px] font-medium text-ink [&::-webkit-details-marker]:hidden">
                      {f.q}
                      <ChevronRight className="mt-1 size-4 flex-none text-subtle transition-transform group-open:rotate-90" aria-hidden />
                    </summary>
                    <p className="pb-4 text-[16px] leading-[1.65] text-ink-2">{f.a}</p>
                  </details>
                ))}
              </div>
            </div>
            <p className="text-[13.5px] leading-[1.6] text-subtle">{disclaimer}</p>
          </article>
          <aside className="flex flex-col gap-4 lg:sticky lg:top-24 lg:self-start">
            <a href="#download" className="flex items-center justify-between gap-3 rounded-[20px] bg-brand-soft p-5 text-[16px] font-semibold text-ink">
              Get the whole guide, free
              <ArrowRight className="size-4 flex-none" />
            </a>
            <div className="rounded-[20px] bg-card p-5 shadow-ring">
              <div className="text-[13px] font-medium text-subtle">More to download</div>
              <ul className="mt-3 flex flex-col gap-3.5">
                {[
                  ...others.map((o) => ({ href: guidePath(o.slug), name: o.name, summary: o.summary })),
                  { href: "/tools/profit-leak-check", name: "Profit leak check", summary: "See what extras, return visits and unpaid bills cost you in a year." },
                ].map((o) => (
                  <li key={o.href}>
                    <Link href={`${o.href}?from=guides/${g.slug}`} className="group block">
                      <span className="flex items-center gap-1 text-[15px] font-medium text-ink group-hover:text-ink-2">
                        {o.name}
                        <ArrowRight className="size-3.5" />
                      </span>
                      <span className="mt-0.5 block text-[13.5px] leading-[1.45] text-ink-2">{o.summary}</span>
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          </aside>
        </Container>
      </section>
      <div className="h-24" />
    </>
  );
}
