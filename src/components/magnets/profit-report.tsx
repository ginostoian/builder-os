import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { Logo } from "@/components/brand";
import { LEAK_INFO, profitCheck, type Fix, type ProfitCheckInput } from "@/core/magnets/profit-check";
import { formatGBP } from "@/core/money";
import { LeakBars, pct1, PricingCheck } from "./profit-pieces";
import { PrintButton } from "./print-button";

const whole = (pence: number) => formatGBP(pence, 0);

/** Fixes for what the pricing, late money, quotes and habits say. */
function otherFixes(i: ProfitCheckInput, r: ReturnType<typeof profitCheck>): { name: string; amount?: string; fix: Fix }[] {
  const out: { name: string; amount?: string; fix: Fix }[] = [];
  if (r.pricing && r.pricing.gapPence > 0)
    out.push({
      name: "Your prices",
      amount: `Add ${pct1(r.pricing.neededMarkupPct)}, not ${pct1(i.markupPct!)}`,
      fix: {
        title: "Put your next quote up, not all of them",
        steps: [
          `To cover your overheads and keep ${pct1(r.pricing.goalPct)}, you'd need to add ${pct1(r.pricing.neededMarkupPct)} to your job costs. That's ${whole(r.pricing.gapPence)} more over the same year of work.`,
          "Don't jump there in one go. Put your next three quotes up by a third of the difference, and see how many you win.",
          "If people say it's too much, take something out of the job instead of knocking money off.",
        ],
        link: { label: "Get the pricing guide and workbook", href: "/guides/pricing-guide" },
      },
    });
  if (r.overduePence)
    out.push({
      name: "Money that's late",
      amount: `${whole(r.overduePence)} owed today`,
      fix: {
        title: "Ring the oldest one today",
        steps: [
          "List every late bill, oldest first.",
          "Ring, don't text. Ask one question: “What day will it be paid?”",
          "Text them straight after to confirm the date they gave you.",
        ],
        link: { label: "Get the messages to send", href: "/guides/get-paid-pack" },
      },
    });
  if (r.lostQuoteHours !== null && r.lostQuoteHours >= 50)
    out.push({
      name: "Quotes you don't win",
      amount: `${r.lostQuoteHours.toLocaleString("en-GB")} hours a year`,
      fix: {
        title: "Say no sooner",
        steps: [
          "Ask about budget on the first call, every time.",
          "If they don't know, give them a range and listen to what they say.",
          "Only visit when the job, the money and the dates could all work.",
        ],
        link: { label: "Get the first call guide", href: "/guides/first-call-guide" },
      },
    });
  if (i.taxPot === "no" || i.taxPot === "sometimes")
    out.push({
      name: "VAT and tax in the same account",
      fix: {
        title: "Open a second account this week",
        steps: ["Money for HMRC looks like yours until the bill comes.", "Each time you're paid, move the VAT first, then the tax.", "Don't carry a card for that account."],
        link: { label: "See how much to put away", href: "/guides/pricing-guide" },
      },
    });
  return out;
}

const HABIT = { yes: "Always", sometimes: "Sometimes", no: "No" } as const;

/** The full report behind someone's private link: made to read on a phone, or print on A4. */
export function ProfitReport({ input: i, firstName, date }: { input: ProfitCheckInput; firstName: string | null; date: string }) {
  const r = profitCheck(i);
  const fixes = [
    ...r.leaks.filter((l) => l.pence > 0).map((l) => ({ name: LEAK_INFO[l.id].name, amount: `${whole(l.pence)} a year`, fix: LEAK_INFO[l.id].fix })),
    ...otherFixes(i, r),
  ];
  if (i.stagePayments && i.stagePayments !== "yes" && !fixes.some((f) => f.name === LEAK_INFO.unpaid.name))
    fixes.push({ name: "Getting paid in stages", amount: "", fix: LEAK_INFO.unpaid.fix });
  if (i.extrasSigned && i.extrasSigned !== "yes" && !fixes.some((f) => f.name === LEAK_INFO.extras.name))
    fixes.push({ name: "Extras agreed in writing", amount: "", fix: LEAK_INFO.extras.fix });
  const money = (p: number | null) => (p === null ? "Left blank" : whole(p));
  const n = (v: number | null, unit = "") => (v === null ? "Left blank" : `${v.toLocaleString("en-GB")}${unit}`);
  const answers: [string, string][] = [
    ["Billed in a year", money(i.turnoverPence)],
    ["Jobs", n(i.jobs)],
    ["Added to job costs", n(i.markupPct, "%")],
    ["Overheads", money(i.overheadsPence)],
    ["Profit goal", n(i.goalPct, "%")],
    ["Unbilled extras a job", n(i.extrasPerJob)],
    ["Worth of each extra", money(i.extraPence)],
    ["Free days back a job", n(i.returnDaysPerJob)],
    ["Cost of a day", money(i.dayPence)],
    ["Given up on", money(i.writtenOffPence)],
    ["Late today", money(i.overduePence)],
    ["Priced a month", n(i.quotesPerMonth)],
    ["Hours on each", n(i.quoteHours)],
    ["Win rate", n(i.winPct, "%")],
    ["Extras agreed in writing", i.extrasSigned ? HABIT[i.extrasSigned] : "Left blank"],
    ["Paid in stages", i.stagePayments ? HABIT[i.stagePayments] : "Left blank"],
    ["VAT and tax kept apart", i.taxPot ? HABIT[i.taxPot] : "Left blank"],
  ];
  const plan = fixes.slice(0, 4);
  const h2 = "text-[25px] leading-[1.15] font-semibold tracking-[-0.03em] text-ink";
  return (
    <article className="mx-auto flex max-w-[820px] flex-col gap-10 [print-color-adjust:exact] print:max-w-none print:gap-7">
      <header className="rounded-[24px] bg-[#111110] p-7 text-white sm:p-10 print:rounded-[14px] print:p-8">
        <div className="flex items-center justify-between gap-4">
          <Logo inverse className="whitespace-nowrap" />
          <PrintButton />
        </div>
        <div className="mt-12 font-mono text-[12.5px] text-[#f0936c] print:mt-8">Profit leak report · {date}</div>
        <h1 className="mt-3 text-[clamp(32px,5vw,46px)] leading-[1.04] font-semibold tracking-[-0.045em] text-balance">
          {firstName ? `${firstName}, here's` : "Here's"} {r.leaks.length ? "what you're losing" : "what your prices leave"}
        </h1>
        {r.leaks.length > 0 && (
          <div className="mt-8 flex flex-wrap items-end gap-x-5 gap-y-2">
            <span className="text-[clamp(52px,10vw,84px)] leading-[0.9] font-semibold tracking-[-0.055em] tabular-nums">{whole(r.totalPence)}</span>
            <span className="pb-1.5 text-[15.5px] leading-[1.4] text-[#c9c8c2]">
              a year{r.totalPct !== null && r.totalPence > 0 && `, or ${pct1(r.totalPct)} of what you bill`}
              {i.jobs && r.totalPence > 0 ? (
                <>
                  <br />
                  About {whole(r.totalPence / i.jobs)} on every job
                </>
              ) : null}
            </span>
          </div>
        )}
      </header>

      {r.leaks.length > 0 && (
        <section className="break-inside-avoid">
          <h2 className={h2}>Where it goes</h2>
          <div className="mt-5">
            <LeakBars result={r} />
          </div>
        </section>
      )}

      {r.pricing && (
        <section className="break-inside-avoid">
          <h2 className={h2}>Are your prices high enough?</h2>
          <div className="mt-4">
            <PricingCheck pricing={r.pricing} />
          </div>
          {r.totalPence > 0 && r.pricing.leftPence > 0 && (
            <p className="mt-3 text-[15px] leading-[1.6] text-ink-2">
              That&apos;s if every job goes to plan. If your costs don&apos;t already allow for the {whole(r.totalPence)} above, it comes out of that {whole(r.pricing.leftPence)}
              {r.totalPence >= r.pricing.leftPence ? ", and there's nothing left." : `, and you'd be left with ${whole(r.pricing.leftPence - r.totalPence)}.`}
            </p>
          )}
        </section>
      )}

      {plan.length > 0 && (
        <section className="break-inside-avoid rounded-[20px] bg-brand-soft p-6 sm:p-7">
          <h2 className={h2}>Your next four weeks</h2>
          <p className="mt-1 text-[15px] text-ink-3">One thing at a time, starting with your biggest leak.</p>
          <ol className="mt-4 flex flex-col">
            {plan.map((f, k) => (
              <li key={f.name} className="grid grid-cols-[70px_1fr] gap-3 border-t border-ink/10 py-3 text-[15.5px]">
                <span className="font-mono text-[13px] leading-[1.7] text-brand-ink">Week {k + 1}</span>
                <span className="font-medium text-ink">{f.fix.title}</span>
              </li>
            ))}
          </ol>
        </section>
      )}

      {fixes.length > 0 && (
        <section>
          <h2 className={h2}>What to do about it</h2>
          <div className="mt-5 flex flex-col gap-4">
            {fixes.map((f, k) => (
              <div key={f.name} className="break-inside-avoid rounded-[18px] bg-card p-5 shadow-ring sm:p-6">
                <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
                  <span className="text-[14px] font-medium text-ink-2">
                    {k + 1}. {f.name}
                  </span>
                  {f.amount && <span className="text-[14px] font-semibold text-brand-ink tabular-nums">{f.amount}</span>}
                </div>
                <h3 className="mt-1.5 text-[19px] font-semibold tracking-[-0.02em] text-ink">{f.fix.title}</h3>
                <ul className="mt-3 flex flex-col gap-2 text-[15px] leading-[1.55] text-ink-2">
                  {f.fix.steps.map((s) => (
                    <li key={s} className="flex gap-2.5">
                      <span className="mt-[9px] size-1.5 flex-none rounded-[2px] bg-brand" />
                      {s}
                    </li>
                  ))}
                </ul>
                <Link
                  href={`${f.fix.link.href}${f.fix.link.href.startsWith("/guides") ? "?from=report" : ""}`}
                  className="mt-3.5 inline-flex items-center gap-1.5 text-[14.5px] font-medium text-ink underline underline-offset-[3px] print:hidden"
                >
                  {f.fix.link.label}
                  <ArrowRight className="size-3.5" />
                </Link>
              </div>
            ))}
          </div>
        </section>
      )}

      <section className="break-inside-avoid">
        <h2 className={h2}>You&apos;re not the only one</h2>
        <p className="mt-3 text-[15.5px] leading-[1.6] text-ink-2">
          Only 57% of building firms said their bills were paid on the terms they&apos;d agreed, and 13% said late payment happens often. That&apos;s from the{" "}
          <a
            href="https://www.fmb.org.uk/resource/construction-smes-face-mounting-cost-pressures-and-insolvencies-despite-continuous-growth-report-warns.html"
            className="text-ink underline underline-offset-2"
          >
            FMB and CIOB survey for the second half of 2025
          </a>
          .
        </p>
      </section>

      <section className="break-inside-avoid">
        <h2 className={h2}>Your answers</h2>
        <dl className="mt-4 grid gap-x-8 text-[14px] sm:grid-cols-2 print:grid-cols-2">
          {answers.map(([a, b]) => (
            <div key={a} className="flex justify-between gap-4 border-b border-line py-2">
              <dt className="text-ink-2">{a}</dt>
              <dd className={b === "Left blank" ? "text-subtle" : "font-medium text-ink tabular-nums"}>{b}</dd>
            </div>
          ))}
        </dl>
        <p className="mt-4 text-[13px] leading-[1.6] text-subtle">
          Every figure comes from what you typed. Blank answers aren&apos;t counted. The leaks are an estimate, because no two jobs are the same, and this isn&apos;t financial
          advice.{" "}
          <Link href="/tools/profit-leak-check" className="underline underline-offset-2 print:hidden">
            Do it again with new figures
          </Link>
        </p>
      </section>
    </article>
  );
}
