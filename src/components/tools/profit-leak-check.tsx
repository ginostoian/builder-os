"use client";

import * as React from "react";
import { ArrowLeft, ArrowRight } from "lucide-react";
import { LeakBars, PricingCheck } from "@/components/magnets/profit-pieces";
import { MagnetForm } from "@/components/magnets/magnet-form";
import { useCountView } from "@/components/magnets/use-magnet";
import { Button } from "@/components/ui/button";
import { DEFAULT_GOAL_PCT, HABITS, hasResult, profitCheck, type Habit, type ProfitCheckInput } from "@/core/magnets/profit-check";
import { formatGBP } from "@/core/money";
import { cn } from "@/lib/utils";
import { BigResult, Callout, Field, MoneyInput, Segmented, SuffixInput, readMoney, readNumber } from "./controls";

const START = {
  turnover: "",
  jobs: "",
  markup: "",
  overheads: "",
  goal: String(DEFAULT_GOAL_PCT),
  extras: "",
  extra: "",
  returns: "",
  day: "",
  writtenOff: "",
  overdue: "",
  quotes: "",
  hours: "",
  win: "",
  extrasSigned: "",
  stagePayments: "",
  taxPot: "",
};
type Form = typeof START;
type Text = Exclude<keyof Form, "extrasSigned" | "stagePayments" | "taxPot">;
type Q = { key: Text; label: string; hint?: string; money?: boolean; suffix?: string; max?: number };

const STEPS: { title: string; intro: string; questions: Q[] }[] = [
  {
    title: "Your year",
    intro: "Rough figures are fine. Use the last 12 months, before VAT.",
    questions: [
      { key: "turnover", label: "What did you bill in the last year?", money: true },
      { key: "jobs", label: "How many jobs was that?", suffix: "jobs", max: 5000 },
      { key: "markup", label: "What do you usually add on top of job costs?", hint: "Costs are labour, materials and subbies.", suffix: "%", max: 500 },
      {
        key: "overheads",
        label: "What are your overheads in a year?",
        hint: "What you'd still pay with no jobs on: vans, insurance, rent, and pay that isn't in your job prices.",
        money: true,
      },
      { key: "goal", label: "What profit would you like after all that?", suffix: "% of the price", max: 60 },
    ],
  },
  {
    title: "Extras and going back",
    intro: "Think about a normal job, not your worst one.",
    questions: [
      {
        key: "extras",
        label: "How many extras do you do on a job without billing them?",
        hint: "The “while you're here” ones. Put 0 if you bill them all.",
        suffix: "a job",
        max: 100,
      },
      { key: "extra", label: "What's one of those usually worth?", money: true },
      { key: "returns", label: "How many days a job do you go back for free?", hint: "Snags, fixes and forgotten bits. Halves are fine.", suffix: "days a job", max: 100 },
      {
        key: "day",
        label: "What does a day on site cost you?",
        hint: "Someone on £200 a day really costs about £274, once you count holidays, National Insurance and pension.",
        money: true,
      },
    ],
  },
  {
    title: "Getting paid",
    intro: "Check your bank or your accounts software if you can.",
    questions: [
      { key: "writtenOff", label: "How much did you give up on last year?", hint: "Bills never paid, and money knocked off just to get paid.", money: true },
      { key: "overdue", label: "How much are you owed right now that's late?", money: true },
    ],
  },
  {
    title: "Quotes and habits",
    intro: "Last one.",
    questions: [
      { key: "quotes", label: "How many jobs do you price in a month?", suffix: "a month", max: 500 },
      { key: "hours", label: "How long does each one take, with the visit?", suffix: "hours", max: 200 },
      { key: "win", label: "How many do you win?", hint: "One in three is 33%.", suffix: "%", max: 100 },
    ],
  },
];

const HABIT_QUESTIONS = [
  ["extrasSigned", "Do clients agree to extras in writing before you start them?"],
  ["stagePayments", "Do you get paid in stages?"],
  ["taxPot", "Do you keep VAT and tax in a separate account?"],
] as const;
const HABIT_LABEL: Record<Habit, string> = { yes: "Always", sometimes: "Sometimes", no: "No" };

function readForm(f: Form): { input: ProfitCheckInput; bad: Set<Text> } {
  const bad = new Set<Text>();
  const value = (q: Q) => {
    const text = f[q.key].trim();
    if (!text) return null;
    const v = q.money ? readMoney(text) : readNumber(text);
    if (v === null || v < 0 || (q.max !== undefined && v > q.max)) {
      bad.add(q.key);
      return null;
    }
    return v;
  };
  const v = Object.fromEntries(STEPS.flatMap((s) => s.questions).map((q) => [q.key, value(q)])) as Record<Text, number | null>;
  const habit = (h: string) => ((HABITS as readonly string[]).includes(h) ? (h as Habit) : null);
  return {
    bad,
    input: {
      turnoverPence: v.turnover,
      jobs: v.jobs,
      markupPct: v.markup,
      overheadsPence: v.overheads,
      goalPct: v.goal,
      extrasPerJob: v.extras,
      extraPence: v.extra,
      returnDaysPerJob: v.returns,
      dayPence: v.day,
      writtenOffPence: v.writtenOff,
      overduePence: v.overdue,
      quotesPerMonth: v.quotes,
      quoteHours: v.hours,
      winPct: v.win,
      extrasSigned: habit(f.extrasSigned),
      stagePayments: habit(f.stagePayments),
      taxPot: habit(f.taxPot),
    },
  };
}

/** Four short steps on the left; the answer builds up on the right. Nothing is sent to us until they ask for the report. */
export function ProfitLeakCheck() {
  useCountView("profit-leak-check");
  const [form, setForm] = React.useState<Form>(START);
  const [step, setStep] = React.useState(0);
  const top = React.useRef<HTMLDivElement>(null);
  const results = React.useRef<HTMLDivElement>(null);
  const { input, bad } = readForm(form);
  const result = profitCheck(input);
  const ready = hasResult(result);
  const set = (key: keyof Form, value: string) => setForm((f) => ({ ...f, [key]: value }));
  const s = STEPS[step]!;
  const last = step === STEPS.length - 1;
  const go = (n: number) => {
    setStep(n);
    top.current?.scrollIntoView({ block: "nearest" });
  };

  return (
    <div className="flex flex-col gap-6">
      <div className="grid overflow-hidden rounded-[24px] bg-card shadow-ring lg:grid-cols-[minmax(0,1fr)_minmax(0,1.05fr)] print:hidden">
        <div ref={top} className="flex scroll-mt-24 flex-col p-5 sm:p-7">
          <ol className="mb-5 grid grid-cols-4 gap-1.5">
            {STEPS.map((x, i) => (
              <li key={x.title}>
                <button
                  type="button"
                  onClick={() => go(i)}
                  aria-current={i === step ? "step" : undefined}
                  aria-label={`Step ${i + 1}: ${x.title}`}
                  className="group block w-full py-2"
                >
                  <span className={cn("block h-1.5 rounded-full transition-colors", i <= step ? "bg-brand" : "bg-hairline group-hover:bg-faint")} />
                </button>
              </li>
            ))}
          </ol>
          <div className="font-mono text-[12.5px] text-subtle">
            Step {step + 1} of {STEPS.length}
          </div>
          <h2 className="mt-1.5 text-[24px] font-semibold tracking-[-0.025em] text-ink">{s.title}</h2>
          <p className="mt-1 text-[15px] text-ink-2">{s.intro}</p>
          <div className="mt-5 flex flex-col gap-5">
            {s.questions.map((q) => {
              const id = `plc-${q.key}`;
              const props = { id, value: form[q.key], onChange: (v: string) => set(q.key, v), invalid: bad.has(q.key) };
              return (
                <Field
                  key={q.key}
                  label={q.label}
                  htmlFor={id}
                  hint={bad.has(q.key) ? <span className="text-danger">Type a number{q.max ? ` up to ${q.max.toLocaleString("en-GB")}` : ", such as 1,250"}.</span> : q.hint}
                >
                  {q.money ? <MoneyInput {...props} placeholder="" /> : <SuffixInput {...props} suffix={q.suffix!} placeholder="" />}
                </Field>
              );
            })}
            {last &&
              HABIT_QUESTIONS.map(([key, label]) => (
                <Field key={key} label={label}>
                  <Segmented label={label} value={form[key]} options={HABITS.map((h) => ({ value: h as string, label: HABIT_LABEL[h] }))} onChange={(v) => set(key, v)} />
                </Field>
              ))}
          </div>
          <div className="mt-7 flex items-center gap-2.5">
            {step > 0 && (
              <Button type="button" variant="outline" size="lg" onClick={() => go(step - 1)}>
                <ArrowLeft />
                Back
              </Button>
            )}
            {last ? (
              <Button type="button" size="lg" onClick={() => results.current?.scrollIntoView({ behavior: "smooth", block: "start" })} className="flex-1 lg:hidden">
                See my result
                <ArrowRight />
              </Button>
            ) : (
              <Button type="button" size="lg" onClick={() => go(step + 1)} className="flex-1">
                Next
                <ArrowRight />
              </Button>
            )}
          </div>
          <p className="mt-3 text-[12.5px] leading-[1.5] text-subtle">
            Not sure? Leave it blank and we won&apos;t count it. Your figures stay in your browser unless you ask us to email the report.
          </p>
        </div>

        <div ref={results} className="flex scroll-mt-20 flex-col gap-6 border-t border-hairline bg-surface-2 p-5 sm:p-7 lg:border-t-0 lg:border-l">
          {!ready ? (
            <div className="flex flex-1 flex-col justify-center gap-6 py-4">
              <div>
                <div className="text-[14px] font-medium text-ink-2">What you&apos;re losing in a year</div>
                <div className="mt-1 text-[clamp(36px,5vw,52px)] leading-none font-semibold tracking-[-0.04em] text-faint">£ ?</div>
              </div>
              <p className="max-w-[380px] text-[15px] leading-[1.55] text-ink-2">
                Your answer builds up here as you type. We only use your own figures, so there are no averages and no guesses.
              </p>
            </div>
          ) : (
            <>
              {result.leaks.length > 0 && (
                <>
                  <BigResult
                    label="What you're losing in a year"
                    value={formatGBP(result.totalPence, 0)}
                    tone={result.totalPence > 0 ? "bad" : "good"}
                    note={
                      result.totalPct !== null && result.totalPence > 0
                        ? `That's ${result.totalPct.toFixed(1)}% of everything you billed.`
                        : result.totalPence === 0
                          ? "Nothing so far. Keep going."
                          : undefined
                    }
                  />
                  <LeakBars result={result} />
                </>
              )}
              {result.pricing && <PricingCheck pricing={result.pricing} />}
              {(result.lostQuoteHours !== null || result.overduePence !== null) && (
                <div className="grid gap-3 sm:grid-cols-2">
                  {result.lostQuoteHours !== null && (
                    <Small label="Hours on quotes you didn't win" value={result.lostQuoteHours.toLocaleString("en-GB")} note="In a year. Not added to the total." />
                  )}
                  {result.overduePence !== null && (
                    <Small label="Your money, in someone else's bank" value={formatGBP(result.overduePence, 0)} note="Late today. Not added to the total." />
                  )}
                </div>
              )}
              {result.skipped.length > 0 && <Callout>Not counted yet: {result.skipped.map((x, i) => (i ? x.charAt(0).toLowerCase() + x.slice(1) : x)).join(", ")}.</Callout>}
            </>
          )}
        </div>
      </div>

      {ready && (
        <div id="report" className="grid gap-7 rounded-[24px] bg-brand-soft p-6 sm:p-9 lg:grid-cols-[1fr_1.05fr] lg:items-center print:hidden">
          <div>
            <h2 className="text-[clamp(23px,2.7vw,31px)] leading-[1.12] font-semibold tracking-[-0.03em] text-ink">Want the full report, with what to do about it?</h2>
            <ul className="mt-4 flex flex-col gap-2 text-[15.5px] leading-[1.5] text-ink-3">
              {[
                "Your figures and the sums behind them",
                "What to do about each leak, and the words to use",
                "A four-week plan, starting with the biggest one",
                "Made to print, or to share with your partner or accountant",
              ].map((t) => (
                <li key={t} className="flex gap-2.5">
                  <span className="mt-[9px] size-1.5 flex-none rounded-[2px] bg-brand" />
                  {t}
                </li>
              ))}
            </ul>
          </div>
          <div className="rounded-[20px] bg-card p-5 shadow-ring sm:p-6">
            <MagnetForm magnet="profit-leak-check" label="Email me the report" answers={input} />
          </div>
        </div>
      )}
    </div>
  );
}

function Small({ label, value, note }: { label: string; value: string; note: string }) {
  return (
    <div className="rounded-xl bg-card p-4 shadow-ring">
      <div className="text-[13.5px] leading-[1.35] font-medium text-ink-2">{label}</div>
      <div className="mt-1.5 text-[24px] leading-none font-semibold tracking-[-0.03em] text-ink tabular-nums">{value}</div>
      <div className="mt-1.5 text-[12.5px] text-subtle">{note}</div>
    </div>
  );
}
