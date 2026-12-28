import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { GUIDE_CONTENT } from "@/components/magnets/guide-content";
import { GuidePage } from "@/components/magnets/guide-page";
import { GUIDES, guideBySlug, guidePath } from "@/lib/content/guides";
import { pageMetadata } from "@/lib/seo";

export const dynamicParams = false;
export const generateStaticParams = () => GUIDES.map((g) => ({ slug: g.slug }));

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const g = guideBySlug((await params).slug);
  return g ? pageMetadata({ title: g.title, description: g.description, path: guidePath(g.slug) }) : {};
}

export default async function Page({ params }: { params: Promise<{ slug: string }> }) {
  const g = guideBySlug((await params).slug);
  if (!g) notFound();
  const { Body, ...rest } = GUIDE_CONTENT[g.slug];
  return (
    <GuidePage guide={g} {...rest}>
      <Body />
    </GuidePage>
  );
}
