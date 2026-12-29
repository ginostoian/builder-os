import { findFeaturePage } from "@/lib/content/feature-pages";
import { OG_SIZE, ogImage } from "@/lib/og-image";

export const alt = "Builder OS for UK builders";
export const size = OG_SIZE;
export const contentType = "image/png";

export default async function OpengraphImage({ params }: { params: Promise<{ slug: string }> }) {
  const page = findFeaturePage((await params).slug);
  return ogImage({ label: page?.eyebrow ?? "Builder OS", title: page?.h1 ?? "Get paid for all the work you do." });
}
