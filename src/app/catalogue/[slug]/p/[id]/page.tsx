import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, FileText } from "lucide-react";
import { Card } from "@/components/catalogue/browse";
import { Buy, Gallery } from "@/components/catalogue/product-view";
import { catalogueFile } from "@/core/products";
import { id as uuid } from "@/core/schemas";
import { withTenant } from "@/db";
import { publicProductDetail } from "@/db/products";
import { openCatalogue } from "@/server/catalogue";
import { appOrigin, catalogueUrl } from "@/server/origin";

type Props = { params: Promise<{ slug: string; id: string }> };

/** The product, if it's on show. One lookup covers the limits on what the public may see. */
async function open(params: Props["params"]) {
  const { slug, id } = await params;
  const c = uuid.safeParse(id).success ? await openCatalogue(slug) : null;
  const product = c?.products.find((p) => p.id === id);
  return c && product ? { c, product } : null;
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const found = await open(params);
  if (!found) return { title: { absolute: "Not found" }, robots: { index: false } };
  const { c, product } = found;
  const name = c.company.tradingName ?? c.company.name;
  const origin = await appOrigin();
  const image = product.photo ? catalogueFile(product.photo) : null;
  const title = `${product.name} · ${name}`;
  const url = `${catalogueUrl(origin, c.slug)}/p/${product.id}`;
  return { title: { absolute: title }, robots: { index: c.settings.findable, follow: c.settings.findable }, alternates: { canonical: url }, openGraph: { title, url, siteName: name, images: image ? [`${origin}${image}`] : [] } };
}

export default async function CatalogueProductPage({ params }: Props) {
  const found = await open(params);
  if (!found) notFound();
  const { c, product: p } = found;
  const detail = await withTenant(c.orgId, (tx) => publicProductDetail(tx, c.orgId, p.id));
  if (!detail) notFound();
  const shown = { vat: c.settings.vat, vatBps: c.vatBps };
  const base = `/catalogue/${c.slug}`;
  const facts = [["Size", detail.size], ["Lead time", detail.leadTime], ["Brand", p.brand], ["Code", p.sku]].filter((f): f is [string, string] => Boolean(f[1]));
  const more = c.products.filter((x) => x.id !== p.id && x.category && x.category === p.category).slice(0, 4);
  return (
    <div className="mx-auto w-full max-w-[1240px] px-4 pb-16 sm:px-6">
      <Link href={p.category ? `${base}?category=${encodeURIComponent(p.category)}` : base} className="inline-flex h-11 items-center gap-1.5 text-[14px] text-ink-2 hover:text-ink">
        <ArrowLeft className="size-4" />
        {p.category ?? "All products"}
      </Link>
      <div className="grid gap-8 pt-1 md:grid-cols-2 lg:gap-14">
        <Gallery photos={detail.photos} name={p.name} />
        <div className="flex flex-col gap-6 md:pt-3">
          <h1 className="text-[30px] leading-[1.1] font-semibold tracking-[-0.03em] text-balance break-words sm:text-[38px]">{p.name}</h1>
          <Buy slug={c.slug} p={p} shown={shown} />
          {detail.description && <p className="max-w-[62ch] text-[16px] leading-relaxed break-words whitespace-pre-wrap text-ink-2">{detail.description}</p>}
          {facts.length > 0 && (
            <dl className="border-t border-line">
              {facts.map(([k, v]) => (
                <div key={k} className="flex justify-between gap-6 border-b border-line py-3">
                  <dt className="text-ink-2">{k}</dt>
                  <dd className="text-right font-medium break-words">{v}</dd>
                </div>
              ))}
            </dl>
          )}
          {detail.docs.length > 0 && (
            <ul className="flex flex-col gap-2">
              {detail.docs.map((d) => (
                <li key={d.key}>
                  <a href={catalogueFile(d.key) ?? "#"} target="_blank" rel="noreferrer" className="inline-flex min-h-11 items-center gap-2.5 font-medium hover:underline">
                    <FileText className="size-[18px] text-ink-2" strokeWidth={1.6} />
                    {d.name}
                    <span className="text-[13px] font-normal text-subtle">PDF, {d.size < 100_000 ? "under 0.1" : (d.size / 1_000_000).toFixed(1)} MB</span>
                  </a>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
      {more.length > 0 && (
        <section className="pt-16">
          <h2 className="text-[22px] font-semibold tracking-[-0.02em]">More in {p.category}</h2>
          <ul className="grid grid-cols-2 gap-x-3 gap-y-8 pt-5 sm:gap-x-5 md:grid-cols-4">
            {more.map((x) => (
              <Card key={x.id} slug={c.slug} p={x} shown={shown} />
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
