/**
 * Chasing money that's late: how old each debt is, what can be added to it, and the letter that comes
 * before a court claim in England and Wales.
 *
 * - A company: the Practice Direction on Pre-Action Conduct. Set out the claim and give a reasonable time
 *   to reply, 14 days when it's straightforward.
 * - A person, including a sole trader: the Pre-Action Protocol for Debt Claims. 30 days, sent by post, with
 *   a statement of the account and the protocol's information sheet, reply form and financial statement.
 *
 * Statutory interest and compensation (the 1998 Act) are only for debts between businesses.
 */
import type { ClientKind } from "./client-kind";
import { formatGBP } from "./money";
import { addDays, invoiceRef } from "./payment-plan";
import { longDate } from "./quote-snapshot";
import { daysBetween } from "./tools/dates";
import { lateInvoice } from "./tools/late-payment";

export type OpenInvoice = { number: number; dueDate: string; issueDate: string; totalPence: number; description: string; quoteTitle: string; quoteRef: string };

export const BANDS = ["1 to 30 days", "31 to 60 days", "61 to 90 days", "Over 90 days"] as const;

export const daysLate = (dueDate: string, today: string) => Math.max(0, daysBetween(dueDate, today));
/** Which column of the aged debt report a late invoice sits in, or null if it isn't late. */
export function bandOf(dueDate: string, today: string): 0 | 1 | 2 | 3 | null {
  const d = daysLate(dueDate, today);
  return d === 0 ? null : d <= 30 ? 0 : d <= 60 ? 1 : d <= 90 ? 2 : 3;
}

export type ClaimLine = { number: number; dueDate: string; days: number; amount: number; interest: number; compensation: number; ratePct: number; estimated: boolean };

/** Late invoices to a business with statutory interest and compensation, as of `today`. */
export function statutoryClaim(invoices: OpenInvoice[], today: string) {
  const lines: ClaimLine[] = invoices
    .filter((i) => daysLate(i.dueDate, today) > 0)
    .map((i) => {
      const r = lateInvoice({ amountPence: i.totalPence, invoiceDate: i.dueDate, termsDays: 0 }, today)!;
      return { number: i.number, dueDate: i.dueDate, days: r.daysLate, amount: i.totalPence, interest: r.interestPence, compensation: r.compensationPence, ratePct: r.ratePct, estimated: r.rateEstimated };
    });
  const sum = (k: "amount" | "interest" | "compensation") => lines.reduce((a, l) => a + l[k], 0);
  return { lines, amount: sum("amount"), interest: sum("interest"), compensation: sum("compensation"), total: sum("amount") + sum("interest") + sum("compensation"), estimated: lines.some((l) => l.estimated) };
}

/** The next sensible step, by how late the oldest debt is and what's been tried. */
export function nextStep(o: { oldestDays: number; brokenPromise: boolean; promisedOn: string | null; letterReplyBy: string | null; today: string }): string {
  if (o.letterReplyBy) return o.letterReplyBy >= o.today ? `Letter sent. They have until ${longDate(o.letterReplyBy)}.` : "The letter's deadline has passed. You can make a court claim.";
  if (o.promisedOn && !o.brokenPromise) return `Promised by ${longDate(o.promisedOn)}.`;
  if (o.brokenPromise) return "They missed the date they promised. Ring today.";
  if (o.oldestDays > 30) return "Reminders haven't worked. Send the letter before action.";
  if (o.oldestDays > 7) return "Ring them, and ask for a date.";
  return "Give them a quick, friendly call.";
}

// ── The letter before action ─────────────────────────────────────────────────

export type LetterTo = "company" | "person";
export const LETTER_DAYS: Record<LetterTo, number> = { company: 14, person: 30 };
export const DEBT_PROTOCOL_URL = "https://www.justice.gov.uk/courts/procedure-rules/civil/pdf/protocols/debt-pap.pdf";

export type LetterSnapshot = {
  v: 1;
  to: LetterTo;
  date: string;
  replyBy: string;
  from: { name: string; address: string | null; email: string | null; phone: string | null };
  client: { name: string; address: string | null };
  lines: { ref: string; description: string; due: string; amount: number; interest: number; compensation: number }[];
  totals: { amount: number; interest: number; compensation: number; total: number };
  paragraphs: string[];
  bank: { accountName: string; sortCode: string; accountNumber: string } | null;
  enclosures: string[];
  signedBy: string;
};

export function buildLetter(o: {
  to: LetterTo;
  clientKind: ClientKind;
  today: string;
  from: LetterSnapshot["from"];
  client: LetterSnapshot["client"];
  invoices: OpenInvoice[];
  bank: LetterSnapshot["bank"];
  signedBy: string;
}): LetterSnapshot | null {
  const late = o.invoices.filter((i) => daysLate(i.dueDate, o.today) > 0);
  if (late.length === 0) return null;
  // The Act only covers business to business, so a homeowner is never charged statutory interest.
  const business = o.clientKind === "business";
  const claim = statutoryClaim(late, o.today);
  const interest = business ? claim.interest : 0;
  const compensation = business ? claim.compensation : 0;
  const total = claim.amount + interest + compensation;
  const replyBy = addDays(o.today, LETTER_DAYS[o.to]);
  const jobs = [...new Map(late.map((i) => [i.quoteRef, `${i.quoteTitle} (${i.quoteRef})`])).values()];
  const daily = claim.lines.reduce((a, l) => a + Math.round((l.amount * l.ratePct) / 100 / 365), 0);
  const paragraphs = [
    `You owe us ${formatGBP(total)} under your contract with us: ${jobs.join(", ")}. The amounts are below, and we've asked for them already.`,
    "You accepted our written quote for this work in writing. We can send you a copy of it, with the date and your signature, and of each invoice, if you ask.",
    business
      ? `The total includes interest of ${formatGBP(interest)} and fixed compensation of ${formatGBP(compensation)} under the Late Payment of Commercial Debts (Interest) Act 1998. Interest is at 8% a year over the Bank of England rate and is growing by ${formatGBP(daily)} a day until you pay.`
      : "We aren't adding interest or charges at the moment. If this goes to court, we'll ask the court for interest at 8% a year under section 69 of the County Courts Act 1984, and for our court fees.",
    o.to === "company"
      ? `Please pay the full amount, or write to us with your reasons for not paying, by ${longDate(replyBy)}. If you dispute any of it, tell us which part and why, and send any documents you rely on.`
      : `Please pay, or fill in and return the enclosed Reply Form to the address at the top of this letter, by ${longDate(replyBy)} (30 days from the date of this letter). If you can't pay it all at once, tell us on the form and we'll talk about paying in instalments. If you dispute any of it, tell us which part and why. The enclosed Information Sheet says where to get free, independent advice.`,
    `If we don't hear from you by then, we may start a court claim without writing to you again. That could add court fees and costs to what you owe, and a court judgment can affect your credit rating. We'd rather settle this without going to court, and we're happy to talk${o.from.phone ? ` on ${o.from.phone}` : ""} or to use a mediator.`,
  ];
  return {
    v: 1,
    to: o.to,
    date: o.today,
    replyBy,
    from: o.from,
    client: o.client,
    lines: claim.lines.map((l, i) => ({ ref: invoiceRef(l.number), description: late[i]!.description, due: l.dueDate, amount: l.amount, interest: business ? l.interest : 0, compensation: business ? l.compensation : 0 })),
    totals: { amount: claim.amount, interest, compensation, total },
    paragraphs,
    bank: o.bank,
    enclosures: o.to === "person" ? ["Statement of your account", "Information Sheet and Reply Form (Annex 1 to the Pre-Action Protocol for Debt Claims)", "Financial Statement form (Annex 2)"] : ["Statement of your account"],
    signedBy: o.signedBy,
  };
}
