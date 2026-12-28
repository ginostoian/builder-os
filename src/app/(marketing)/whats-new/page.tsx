import type { Metadata } from "next";
import Link from "next/link";
import { connection } from "next/server";
import { ArrowRight } from "lucide-react";
import { Eyebrow } from "@/components/brand";
import { Container, H1 } from "@/components/marketing/pieces";
import { WhatsNew } from "@/components/roadmap/roadmap-board";
import { JsonLd } from "@/components/seo/json-ld";
import { breadcrumbSchema, graph, pageMetadata, webPageSchema } from "@/lib/seo";
import { publicRoadmap } from "@/server/roadmap";

const description = "New features and improvements in Builder OS, month by month.";
export const metadata: Metadata = pageMetadata({ title: "What's new", description, path: "/whats-new" });

export default async function WhatsNewPage() {
  await connection();
  const items = await publicRoadmap();
  return (
    <>
      <JsonLd
        data={graph(
          webPageSchema({ path: "/whats-new", name: "What's new in Builder OS", description }),
          breadcrumbSchema([
            { name: "Home", path: "/" },
            { name: "What's new", path: "/whats-new" },
          ]),
        )}
      />
      <section className="px-6 pt-[72px] pb-12 text-center">
        <Container className="flex flex-col items-center gap-4">
          <Eyebrow>What&apos;s new</Eyebrow>
          <H1 className="text-[clamp(36px,5vw,56px)]">New in Builder OS</H1>
          <p className="max-w-[560px] text-[17px] leading-[1.6] text-ink-2">Everything we&apos;ve added and improved, newest first.</p>
          <Link href="/roadmap" className="flex items-center gap-1.5 font-medium underline-offset-2 hover:underline">
            See what&apos;s coming next
            <ArrowRight className="size-4" />
          </Link>
        </Container>
      </section>
      <section className="px-6 pb-24">
        <Container className="max-w-[760px]">{items ? <WhatsNew items={items} /> : <p className="text-center text-ink-2">This isn&apos;t loading just now. Please try again in a minute.</p>}</Container>
      </section>
    </>
  );
}
