import type { Metadata } from "next";
import Link from "next/link";
import { connection } from "next/server";
import { ArrowRight } from "lucide-react";
import { Eyebrow } from "@/components/brand";
import { Container, H1 } from "@/components/marketing/pieces";
import { RoadmapBoard } from "@/components/roadmap/roadmap-board";
import { JsonLd } from "@/components/seo/json-ld";
import { breadcrumbSchema, graph, pageMetadata, webPageSchema } from "@/lib/seo";
import { publicRoadmap } from "@/server/roadmap";

const description = "What we're building next in Builder OS, what's planned, and what we're thinking about. Customers vote for what matters to them.";
export const metadata: Metadata = pageMetadata({ title: "Roadmap", description, path: "/roadmap" });

export default async function RoadmapPage() {
  // Read when someone visits, so it's never a copy from the last release.
  await connection();
  const items = await publicRoadmap();
  return (
    <>
      <JsonLd
        data={graph(
          webPageSchema({ path: "/roadmap", name: "Builder OS roadmap", description }),
          breadcrumbSchema([
            { name: "Home", path: "/" },
            { name: "Roadmap", path: "/roadmap" },
          ]),
        )}
      />
      <section className="px-6 pt-[72px] pb-12 text-center">
        <Container className="flex flex-col items-center gap-4">
          <Eyebrow>Roadmap</Eyebrow>
          <H1 className="text-[clamp(36px,5vw,56px)]">What&apos;s coming next</H1>
          <p className="max-w-[560px] text-[17px] leading-[1.6] text-ink-2">Built around what UK builders ask us for. If you use Builder OS, you can vote and ask for features inside the app.</p>
          <Link href="/whats-new" className="flex items-center gap-1.5 font-medium underline-offset-2 hover:underline">
            See what we&apos;ve finished
            <ArrowRight className="size-4" />
          </Link>
        </Container>
      </section>
      <section className="px-6 pb-24">
        <Container className="flex flex-col gap-6">
          {items ? <RoadmapBoard items={items} /> : <p className="text-center text-ink-2">The roadmap isn&apos;t loading just now. Please try again in a minute.</p>}
          <p className="text-center text-[13.5px] text-subtle">Plans change as we learn, so please don&apos;t buy Builder OS for something that isn&apos;t finished yet.</p>
        </Container>
      </section>
    </>
  );
}
