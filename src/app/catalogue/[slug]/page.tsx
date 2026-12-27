import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Browse } from "@/components/catalogue/browse";
import { Photo } from "@/components/catalogue/shop-bits";
import { catalogueFile } from "@/core/products";
import { openCatalogue } from "@/server/catalogue";
import { appOrigin, catalogueUrl } from "@/server/origin";

type Props = { params: Promise<{ slug: string }>; searchParams: Promise<{ category?: string | string[] }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const c = await openCatalogue((await params).slug);
  if (!c) return { title: { absolute: "Catalogue" }, robots: { index: false } };
  const name = c.company.tradingName ?? c.company.name;
  const title = c.settings.title ? `${c.settings.title} · ${name}` : `${name}: products`;
  const description = c.settings.intro || `Look through what ${name} supplies, and save the ones you like.`;
  const origin = await appOrigin();
  const url = catalogueUrl(origin, c.slug);
  const photo = c.products.find((p) => p.photo)?.photo;
  const image = photo ? catalogueFile(photo) : null;
  return { title: { absolute: title }, description, robots: { index: c.settings.findable, follow: c.settings.findable }, alternates: { canonical: url }, openGraph: { title, description, url, siteName: name, type: "website", images: image ? [`${origin}${image}`] : [] }, twitter: { card: image ? "summary_large_image" : "summary", title, description, images: image ? [`${origin}${image}`] : [] } };
}

export default async function CataloguePage({ params, searchParams }: Props) {
  const [{ slug }, { category }] = await Promise.all([params, searchParams]);
  const c = await openCatalogue(slug);
  if (!c) notFound();
  const name = c.company.tradingName ?? c.company.name;
  const pictures = c.products.filter((p) => p.photo).slice(0, 3);
  const wanted = typeof category === "string" ? category.toLowerCase() : "";
  return (
    <>
      <section className="mx-auto w-full max-w-[1240px] px-4 pb-6 sm:px-6">
        <div className="grid overflow-hidden rounded-3xl bg-(--shop) text-(--on-shop) md:grid-cols-[1.05fr_1fr]">
          <div className="flex flex-col justify-end gap-3 p-7 sm:p-10 md:min-h-[340px] lg:p-12">
            <h1 className="max-w-[16ch] text-[34px] leading-[1.05] font-semibold tracking-[-0.035em] text-balance break-words sm:text-[46px] lg:text-[54px]">{c.settings.title ?? name}</h1>
            <p className="max-w-[46ch] text-[16px] leading-relaxed text-pretty whitespace-pre-line opacity-85">{c.settings.intro || "Pick what you like, save your basket, and send us the code. We'll take it from there."}</p>
          </div>
          {pictures.length === 3 && (
            <div aria-hidden className="hidden grid-cols-[1.35fr_1fr] grid-rows-2 gap-2 p-2 md:grid">
              {pictures.map((p, i) => (
                <div key={p.id} className={i === 0 ? "row-span-2 overflow-hidden rounded-[20px]" : "overflow-hidden rounded-[20px]"}>
                  <Photo src={p.photo} alt="" eager />
                </div>
              ))}
            </div>
          )}
        </div>
      </section>
      {c.products.length === 0 ? (
        <p className="mx-auto max-w-[46ch] px-4 py-20 text-center text-[17px] text-ink-2">There&apos;s nothing here just yet. Come back soon, or get in touch with {name}.</p>
      ) : (
        <Browse slug={c.slug} products={c.products} categories={c.categories} shown={{ vat: c.settings.vat, vatBps: c.vatBps }} initialCategory={c.categories.find((x) => x.toLowerCase() === wanted) ?? null} />
      )}
    </>
  );
}
