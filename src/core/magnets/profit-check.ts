/**
 * The profit leak check: what a building firm's own figures say it's losing in a year. Only what they typed
 * is counted. Anything left blank is left out and listed as such, never filled in with an average.
 *
 * - Cash leaks: extras done but not billed, days spent going back for free, and bills never paid.
 * - Pricing: what their markup should leave after overheads, and the markup that would reach their goal.
 * - Shown but not added up: hours spent on quotes they lost, and money owed to them that's overdue.
 *
 * Money is pence.
 */
import { z } from "zod";

export const HABITS = ["yes", "sometimes", "no"] as const;
export type Habit = (typeof HABITS)[number];

const money = z.number().int().min(0).max(100_000_000_00).nullable();
const number = (max: number) => z.number().min(0).max(max).nullable();
const habit = z.enum(HABITS).nullable();

export const profitCheckInput = z.strictObject({
  turnoverPence: money,
  jobs: number(5_000),
  markupPct: number(500),
  overheadsPence: money,
  goalPct: number(60),
  extrasPerJob: number(100),
  extraPence: money,
  returnDaysPerJob: number(100),
  dayPence: money,
  writtenOffPence: money,
  overduePence: money,
  quotesPerMonth: number(500),
  quoteHours: number(200),
  winPct: number(100),
  extrasSigned: habit,
  stagePayments: habit,
  taxPot: habit,
});
export type ProfitCheckInput = z.infer<typeof profitCheckInput>;

export type LeakId = "extras" | "returns" | "unpaid";
export type Leak = { id: LeakId; pence: number; working: string };
export type Pricing = {
  /** Turnover less what the markup says the jobs cost. */
  grossPence: number;
  overheadsPence: number;
  /** What should be left after overheads if every job costs what was quoted. */
  leftPence: number;
  leftPct: number;
  goalPct: number;
  /** How far short of the goal their prices are; 0 when they reach it. */
  gapPence: number;
  /** The markup that covers the same jobs and overheads and leaves the goal. */
  neededMarkupPct: number;
};
export type ProfitCheckResult = {
  leaks: Leak[];
  totalPence: number;
  /** Of turnover; null without a turnover. */
  totalPct: number | null;
  pricing: Pricing | null;
  /** Hours a year on quotes that didn't win. */
  lostQuoteHours: number | null;
  overduePence: number | null;
  /** The questions we couldn't work out, in plain words. */
  skipped: string[];
};

export const DEFAULT_GOAL_PCT = 10;

const gbp = (pence: number) => `£${Math.round(pence / 100).toLocaleString("en-GB")}`;
const count = (n: number, one: string, many = `${one}s`) => `${n.toLocaleString("en-GB", { maximumFractionDigits: 2 })} ${n === 1 ? one : many}`;

export function profitCheck(i: ProfitCheckInput): ProfitCheckResult {
  const leaks: Leak[] = [];
  const skipped: string[] = [];

  // An answer of "none" settles a question even when the rest is blank.
  if (i.extrasPerJob === 0) leaks.push({ id: "extras", pence: 0, working: "You bill every extra." });
  else if (i.jobs !== null && i.extrasPerJob !== null && i.extraPence !== null)
    leaks.push({ id: "extras", pence: Math.round(i.jobs * i.extrasPerJob * i.extraPence), working: `${count(i.jobs, "job")} × ${count(i.extrasPerJob, "unbilled extra")} × ${gbp(i.extraPence)}` });
  else skipped.push("Extras you didn't bill");

  if (i.returnDaysPerJob === 0) leaks.push({ id: "returns", pence: 0, working: "You don't go back for free." });
  else if (i.jobs !== null && i.returnDaysPerJob !== null && i.dayPence !== null)
    leaks.push({ id: "returns", pence: Math.round(i.jobs * i.returnDaysPerJob * i.dayPence), working: `${count(i.jobs, "job")} × ${count(i.returnDaysPerJob, "day")} × ${gbp(i.dayPence)} a day` });
  else skipped.push("Going back for free");

  if (i.writtenOffPence !== null) leaks.push({ id: "unpaid", pence: i.writtenOffPence, working: i.writtenOffPence ? "Bills you gave up on in the last 12 months" : "Nobody left you unpaid." });
  else skipped.push("Bills that were never paid");

  leaks.sort((a, b) => b.pence - a.pence);
  const totalPence = leaks.reduce((s, l) => s + l.pence, 0);

  let pricing: Pricing | null = null;
  if (i.turnoverPence && i.markupPct !== null && i.overheadsPence !== null) {
    const goalPct = i.goalPct ?? DEFAULT_GOAL_PCT;
    const cost = i.turnoverPence / (1 + i.markupPct / 100);
    const gross = i.turnoverPence - cost;
    const left = gross - i.overheadsPence;
    const neededPrice = (cost + i.overheadsPence) / (1 - goalPct / 100);
    pricing = {
      grossPence: Math.round(gross),
      overheadsPence: i.overheadsPence,
      leftPence: Math.round(left),
      leftPct: (left / i.turnoverPence) * 100,
      goalPct,
      gapPence: Math.max(0, Math.round(neededPrice - i.turnoverPence)),
      neededMarkupPct: (neededPrice / cost - 1) * 100,
    };
  } else skipped.push("Whether your prices leave enough");

  const lostQuoteHours = i.quotesPerMonth !== null && i.quoteHours !== null && i.winPct !== null ? Math.round(i.quotesPerMonth * 12 * i.quoteHours * (1 - i.winPct / 100)) : null;
  if (lostQuoteHours === null) skipped.push("Time on quotes you didn't win");

  return { leaks, totalPence, totalPct: i.turnoverPence ? (totalPence / i.turnoverPence) * 100 : null, pricing, lostQuoteHours, overduePence: i.overduePence, skipped };
}

/** Enough typed in to be worth showing. */
export const hasResult = (r: ProfitCheckResult) => r.leaks.length > 0 || r.pricing !== null;

export type Fix = { title: string; steps: string[]; link: { label: string; href: string } };

/** What to do about each leak: things to do this week, and where to read more. */
export const LEAK_INFO: Record<LeakId, { name: string; fix: Fix }> = {
  extras: {
    name: "Extras you didn't bill",
    fix: {
      title: "Price it, get a yes in writing, then do it",
      steps: [
        "When a client asks for something new, say: “Happy to. I'll send you a price tonight, and we'll start once you've said yes.”",
        "Write down what's changing, the price, and any extra days. A text they reply to is better than nothing; a signed form is better still.",
        "Bill it with the next stage, not at the end when it looks like a surprise.",
      ],
      link: { label: "Get the extras form in the get paid pack", href: "/guides/get-paid-pack" },
    },
  },
  returns: {
    name: "Going back for free",
    fix: {
      title: "Finish once",
      steps: [
        "Walk the job with the client a week before you finish. Write one list together and agree that it's the list.",
        "Keep one day in the price of every job for snags, so going back is already paid for.",
        "Note why you went back each time. Three visits for the same reason is something to fix, not bad luck.",
      ],
      link: { label: "Keep snag lists in Builder OS", href: "/features/job-management-software" },
    },
  },
  unpaid: {
    name: "Bills that were never paid",
    fix: {
      title: "Never be owed enough to hurt",
      steps: [
        "Split every job into stages, so the most anyone can owe you is one stage.",
        "Send the bill the day a stage is finished, and chase the day after it's due.",
        "Agree in the contract what happens if a stage isn't paid, before you need it.",
      ],
      link: { label: "Get the stage plan and chasing messages", href: "/guides/get-paid-pack" },
    },
  },
};
