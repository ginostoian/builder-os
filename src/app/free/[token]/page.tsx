import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowRight, Check, Download, FileSpreadsheet, FileText } from "lucide-react";
import { Logo } from "@/components/brand";
import { ConfirmOpen } from "@/components/magnets/confirm-open";
import { GuideCovers } from "@/components/magnets/magnet-card";
import { ProfitReport } from "@/components/magnets/profit-report";
import { Button } from "@/components/ui/button";
import { MAGNET_INFO } from "@/core/magnets/magnets";
import { profitCheckInput } from "@/core/magnets/profit-check";
import { ukToday } from "@/core/payment-plan";
import { longDate } from "@/core/quote-snapshot";
import { withPlatform } from "@/db";
import { findRequest } from "@/db/magnets";
import { GUIDES, guidePath } from "@/lib/content/guides";

export const metadata: Metadata = { title: "Your download", robots: { index: false, follow: false }, referrer: "no-referrer" };

/** Behind the link we email: someone's files, or their profit report. */
export default async function FreePage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const req = await withPlatform((tx) => findRequest(tx, token));
  if (!req) notFound();
  const info = MAGNET_INFO[req.magnet];
  const guide = GUIDES.find((g) => g.slug === req.magnet);
  const answers = req.magnet === "profit-leak-check" ? profitCheckInput.safeParse(req.answers) : null;
  const others = GUIDES.filter((g) => g.slug !== req.magnet).slice(0, 2);
  return (
    <main className="min-h-dvh bg-surface px-4 py-6 text-ink sm:px-6 sm:py-10 print:min-h-0 print:bg-white print:p-0">
      <ConfirmOpen token={token} />
      {answers?.success ? (
        <ProfitReport input={answers.data} firstName={req.firstName} date={longDate(ukToday(req.createdAt))} />
      ) : (
        <div className="mx-auto max-w-[980px]">
          <Link href="/" aria-label="Builder OS home" className="inline-block">
            <Logo />
          </Link>
          <div className="mt-8 grid items-center gap-8 rounded-[26px] bg-card p-6 shadow-ring sm:p-10 md:grid-cols-[1.15fr_1fr]">
            <div>
              <div className="font-mono text-[12.5px] text-brand-ink">{guide ? "Your download is ready" : req.magnet === "newsletter" ? "You're on the list" : "Your report"}</div>
              <h1 className="mt-2.5 text-[clamp(32px,4.6vw,48px)] leading-[1.03] font-semibold tracking-[-0.045em] text-balance">
                {guide ? guide.name : req.magnet === "newsletter" ? "Thanks, you're signed up" : "This report has expired"}
              </h1>
              <p className="mt-3 text-[16.5px] leading-[1.55] text-ink-2">
                {guide
                  ? "Save the files somewhere you'll find them again. This link will keep working if you need them later."
                  : req.magnet === "newsletter"
                    ? "We'll email you new tools and guides about once a month. There's an unsubscribe link in every email."
                    : "We delete the figures behind each report after a year. It only takes a few minutes to do a new one."}
              </p>
              {info.files.length > 0 && (
                <ul className="mt-6 flex flex-col gap-2.5">
                  {info.files.map((f) => (
                    <li key={f.file}>
                      <a
                        href={`/free/${token}/${f.file}`}
                        className="group flex items-center gap-3.5 rounded-2xl bg-surface-2 p-3.5 shadow-ring transition-shadow hover:shadow-[0_0_0_1.5px_var(--ink)]"
                      >
                        <span className="flex size-11 flex-none items-center justify-center rounded-xl bg-brand-soft text-brand-ink">
                          {f.file.endsWith(".xlsx") ? <FileSpreadsheet className="size-5" /> : <FileText className="size-5" />}
                        </span>
                        <span className="min-w-0 flex-1">
                          <span className="block text-[15.5px] font-medium">{f.label}</span>
                          <span className="block text-[13.5px] text-subtle">{f.detail}</span>
                        </span>
                        <Download className="size-[18px] flex-none text-ink-2" />
                      </a>
                    </li>
                  ))}
                </ul>
              )}
              {answers && !answers.success && (
                <Button asChild size="lg" className="mt-6 hover:text-on-ink">
                  <Link href="/tools/profit-leak-check">
                    Do the check again
                    <ArrowRight />
                  </Link>
                </Button>
              )}
            </div>
            <GuideCovers slug={guide?.slug ?? "pricing-guide"} className="max-w-[340px]" />
          </div>
        </div>
      )}

      <div className="mx-auto mt-10 grid max-w-[980px] gap-4 md:grid-cols-[1.2fr_1fr_1fr] print:hidden">
        <div className="flex flex-col items-start rounded-[22px] bg-slab p-6 text-white">
          <h2 className="text-[21px] leading-[1.2] font-semibold tracking-[-0.025em]">Try it on your next quote</h2>
          <ul className="mt-3 mb-5 flex flex-col gap-1.5 text-[14.5px] text-night-ink">
            {["Quotes signed online", "Extras agreed before you start", "3 quotes a month free, no card"].map((t) => (
              <li key={t} className="flex gap-2">
                <Check className="mt-0.5 size-4 flex-none text-brand" />
                {t}
              </li>
            ))}
          </ul>
          <Button asChild variant="inverse" className="mt-auto hover:text-night">
            <Link href="/sign-up">
              Start free
              <ArrowRight />
            </Link>
          </Button>
        </div>
        {others.map((g) => (
          <Link key={g.slug} href={`${guidePath(g.slug)}?from=download`} className="group flex flex-col rounded-[22px] bg-card p-6 shadow-ring">
            <span className="font-mono text-[12px] text-subtle">Also free</span>
            <span className="mt-2 text-[19px] font-semibold tracking-[-0.02em]">{g.name}</span>
            <span className="mt-1.5 mb-4 text-[14.5px] leading-[1.5] text-ink-2">{g.summary}</span>
            <span className="mt-auto inline-flex items-center gap-1.5 text-[14.5px] font-medium">
              Take a look
              <ArrowRight className="size-3.5" />
            </span>
          </Link>
        ))}
      </div>
    </main>
  );
}
