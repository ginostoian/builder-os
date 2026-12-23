import type { Metadata } from "next";
import { Eyebrow } from "@/components/brand";
import { DemoBooking } from "@/components/marketing/demo-booking";
import { CheckItem, Container, H1 } from "@/components/marketing/pieces";
import { pageMetadata } from "@/lib/seo";

export const metadata: Metadata = pageMetadata({ title: "Book a demo", description: "Twenty minutes on video. Bring an old quote or spreadsheet and we'll rebuild it in Builder OS live.", path: "/demo" });

const cover = [
  "One of your real quotes, rebuilt while you watch",
  "Your price list loaded, so the next quote is quicker",
  "How to get an extra signed before you do it",
  "A straight answer if it isn't right for you",
];

export default function DemoPage() {
  return (
    <section className="px-6 pt-[72px] pb-28">
      <Container className="grid grid-cols-[repeat(auto-fit,minmax(min(100%,400px),1fr))] items-start gap-x-16 gap-y-12">
        <div className="flex flex-col gap-5 pt-3">
          <Eyebrow>Book a demo</Eyebrow>
          <H1 className="text-[clamp(36px,4.8vw,56px)] leading-[1.02]">Bring a quote you&apos;ve been putting off.</H1>
          <p className="max-w-[480px] text-[17px] leading-[1.6] text-ink-2">
            Twenty minutes on video. We&apos;ll build it with you, and by the end you&apos;ll have a quote you can send. That&apos;s the worst that can happen.
          </p>
          <div className="mt-2 flex flex-col gap-3">
            {cover.map((c) => (
              <CheckItem key={c} className="gap-3 text-[15.5px] text-ink" iconClassName="size-4">
                {c}
              </CheckItem>
            ))}
          </div>
        </div>
        <DemoBooking />
      </Container>
    </section>
  );
}
