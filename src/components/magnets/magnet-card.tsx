import Image from "next/image";
import Link from "next/link";
import { ArrowRight, Check } from "lucide-react";
import { Button } from "@/components/ui/button";
import { guideBySlug, guidePath, type GuideId } from "@/lib/content/guides";
import { cn } from "@/lib/utils";

/** A guide's cover, tilted, with a second page behind it. */
export function GuideCovers({ slug, className }: { slug: GuideId; className?: string }) {
  const g = guideBySlug(slug)!;
  const [front, behind] = g.pages;
  const src = (n: number) => `/guides/${slug}/page-${n}.png`;
  return (
    <div className={cn("relative mx-auto aspect-[1.05] w-full max-w-[300px]", className)} aria-hidden>
      <Image
        src={src(behind!.n)}
        alt=""
        width={794}
        height={1123}
        sizes="220px"
        className="absolute top-[7%] right-[3%] w-[56%] rotate-[7deg] rounded-md shadow-[0_0_0_1px_rgb(16_16_15/0.08),0_16px_32px_-16px_rgb(16_16_15/0.4)]"
      />
      <Image
        src={src(front!.n)}
        alt=""
        width={794}
        height={1123}
        sizes="220px"
        className="absolute top-[3%] left-[6%] w-[59%] -rotate-[4deg] rounded-md shadow-[0_0_0_1px_rgb(255_255_255/0.08),0_20px_40px_-16px_rgb(16_16_15/0.55)]"
      />
    </div>
  );
}

/** Offers a guide part-way through an article. `from` is the article, so we can see which ones work. */
export function MagnetCard({ guide, from, title, body }: { guide: GuideId; from: string; title?: string; body?: string }) {
  const g = guideBySlug(guide)!;
  return (
    <aside className="my-12 grid items-center gap-6 overflow-hidden rounded-[22px] bg-brand-soft p-6 sm:grid-cols-[1fr_210px] sm:p-8 print:hidden">
      <div>
        <div className="font-mono text-[12.5px] text-brand-ink">Free download</div>
        <div className="mt-2 text-[23px] leading-[1.2] font-semibold tracking-[-0.025em] text-ink">{title ?? g.name}</div>
        <p className="mt-2 text-[15.5px] leading-[1.55] text-ink-3">{body ?? g.summary}</p>
        <Button asChild size="lg" className="mt-5 hover:text-on-ink">
          <Link href={`${guidePath(guide)}?from=${from}`}>
            {g.cta.startsWith("Send me the pack") ? "Get the free pack" : "Get the free guide"}
            <ArrowRight />
          </Link>
        </Button>
      </div>
      <GuideCovers slug={guide} className="max-w-[230px] max-sm:order-first" />
    </aside>
  );
}

/** Offers the profit leak check part-way through an article. */
export function ProfitCheckCard({
  from,
  title = "Where is your profit going?",
  body = "Answer a few questions about your own jobs and see what unbilled extras, return visits and late payers cost you in a year.",
}: {
  from: string;
  title?: string;
  body?: string;
}) {
  return (
    <aside className="my-12 grid items-center gap-7 rounded-[22px] bg-slab p-6 text-white sm:grid-cols-[1fr_220px] sm:p-8 print:hidden">
      <div>
        <div className="font-mono text-[12.5px] text-night-text">Free three-minute check</div>
        <div className="mt-2 text-[23px] leading-[1.2] font-semibold tracking-[-0.025em]">{title}</div>
        <p className="mt-2 text-[15.5px] leading-[1.55] text-night-text">{body}</p>
        <Button asChild variant="inverse" size="lg" className="mt-5 hover:text-night">
          <Link href={`/tools/profit-leak-check?from=${from}`}>
            Check my profit
            <ArrowRight />
          </Link>
        </Button>
      </div>
      <ul className="flex flex-col gap-2 text-[14.5px]">
        {["Your own figures, no averages", "See your result straight away", "No sign-up needed"].map((t) => (
          <li key={t} className="flex gap-2.5 text-night-ink">
            <Check className="mt-0.5 size-4 flex-none text-brand" />
            {t}
          </li>
        ))}
      </ul>
    </aside>
  );
}
