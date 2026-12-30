/**
 * What a client is sent: a frozen, client-safe copy of the quote. It holds selling prices only (never cost
 * rates or markups) and only the notes marked "show to client". The portal and any future PDF render from
 * this, never from the live draft, so what a client signs is exactly what they were sent.
 */
import type { Contact } from "./cancellation";
import type { PlanDoc } from "./floorplan/plan";
import type { MarkupPage } from "./takeoff/quote";
import type { Address } from "./schemas";
import { computePlan, type DueKind, type PlanStage } from "./payment-plan";
import { lineTotal, quoteRef, quoteTotals, sellRate } from "./quote";
import type { VatTreatment } from "./vat";

export type SnapshotLine = { id: string; name: string; qty: number; unit: string; unitPrice: number; total: number; note: string | null; kind: string };
export type SnapshotSection = { id: string; name: string; total: number; lines: SnapshotLine[] };

export type QuoteSnapshot = {
  v: 1;
  company: { name: string; tradingName: string | null; vatNumber: string | null; logoUrl: string | null; brandColour: string | null; terms: string | null };
  client: { name: string };
  /** vatTreatment: older snapshots have none, meaning standard. */
  quote: { number: number; ref: string; title: string; siteAddress: Address | null; validUntil: string | null; vatRateBps: number; vatTreatment?: VatTreatment; versionNo: number };
  sections: SnapshotSection[];
  /** reverseChargeVat: under the reverse charge, the VAT the client pays to HMRC (shown, not charged). */
  totals: { net: number; vat: number; total: number; reverseChargeVat?: number };
  /** How the client will pay: amounts worked out at send time, adding up to the total. */
  paymentPlan?: SnapshotStage[];
  /** Set when the quote carries the 14-day right to cancel: who to tell. */
  cancellation?: Contact;
  /** Floor plans attached to the quote, as they were when it was sent. Left out when there are none. */
    floorPlans?: SnapshotPlan[];
  /** Marked-up drawings from takeoffs attached to the quote: pictures, with no rates or costs. Left out when there are none. */
  drawings?: SnapshotDrawing[];
};

/** `url` is never stored: it's a link that expires, added just before the page is shown. */
export type SnapshotDrawing = { id: string; name: string; pages: (MarkupPage & { url?: string })[] };
export type SnapshotPlan = { id: string; name: string; doc: PlanDoc };
export type SnapshotStage = { id: string; label: string; amount: number; dueKind: DueKind; dueDate: string | null };

export type SnapshotInput = {
  company: QuoteSnapshot["company"];
  clientName: string;
  quote: { number: number; title: string; siteAddress: Address | null; validUntil: string | null; vatRateBps: number; vatTreatment?: VatTreatment };
  versionNo: number;
  /** The quote's plan; buildSnapshot throws PlanError if it doesn't add up. Empty means the default. */
  paymentPlan: PlanStage[];
  cancellation?: Contact;
    floorPlans?: SnapshotPlan[];
  drawings?: SnapshotDrawing[];
  sections: {
    id: string;
    name: string;
    lines: { id: string; name: string; qty: number; unit: string; ratePence: number; markupBps: number; note: string | null; noteVisible: boolean; kind: string }[];
  }[];
};

export class PlanError extends Error {}

export function buildSnapshot(input: SnapshotInput): QuoteSnapshot {
  const sections = input.sections.map((s) => {
    const lines = s.lines.map((l) => {
      const priced = { qty: l.qty, rate: l.ratePence, markup: l.markupBps };
      return {
        id: l.id,
        name: l.name,
        qty: l.qty,
        unit: l.unit,
        unitPrice: sellRate(priced),
        total: lineTotal(priced),
        note: l.noteVisible && l.note ? l.note : null,
        kind: l.kind,
      };
    });
    return { id: s.id, name: s.name, total: lines.reduce((sum, l) => sum + l.total, 0), lines };
  });
  const totals = quoteTotals(
    input.sections.map((s) => ({ id: s.id, name: s.name, lines: s.lines.map((l) => ({ id: l.id, name: l.name, unit: l.unit, qty: l.qty, rate: l.ratePence, markup: l.markupBps })) })),
    input.quote.vatRateBps,
    input.quote.vatTreatment,
  );
  const plan = computePlan(input.paymentPlan, totals.total);
  if (!plan.ok) throw new PlanError(plan.error);
  return {
    v: 1,
    company: input.company,
    client: { name: input.clientName },
    quote: { ...input.quote, vatTreatment: input.quote.vatTreatment === "reverse_charge" ? "reverse_charge" : undefined, ref: quoteRef(input.quote.number), versionNo: input.versionNo },
    sections,
    totals: { net: totals.net, vat: totals.vat, total: totals.total, ...(totals.reverseChargeVat ? { reverseChargeVat: totals.reverseChargeVat } : {}) },
    paymentPlan: plan.stages.map((st) => ({ id: st.id, label: st.label, amount: st.amount, dueKind: st.dueKind, dueDate: st.dueKind === "date" ? (st.dueDate ?? null) : null })),
    ...(input.cancellation ? { cancellation: input.cancellation } : {}),
    ...(input.floorPlans?.length ? { floorPlans: input.floorPlans.map(({ id, name, doc }) => ({ id, name, doc })) } : {}),
    ...(input.drawings?.length ? { drawings: input.drawings.map(({ id, name, pages }) => ({ id, name, pages: pages.map(({ key, name, w, h }) => ({ key, name, w, h })) })) } : {}),
  };
}

/** JSON with object keys sorted, so the same snapshot always hashes the same. */
export function canonicalJson(value: unknown): string {
  if (Array.isArray(value)) return `[${value.map(canonicalJson).join(",")}]`;
  if (value && typeof value === "object") {
    return `{${Object.keys(value)
      .sort()
      .filter((k) => (value as Record<string, unknown>)[k] !== undefined)
      .map((k) => `${JSON.stringify(k)}:${canonicalJson((value as Record<string, unknown>)[k])}`)
      .join(",")}}`;
  }
  return JSON.stringify(value);
}

/** True once the valid-until date has passed, in UK time. A quote is valid through the whole of that day. */
export function isExpired(validUntil: string | null, now = new Date()): boolean {
  if (!validUntil) return false;
  const today = new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/London" }).format(now); // YYYY-MM-DD
  return today > validUntil;
}

/** "31 January 2027" in UK time. Accepts a date-only string ("2027-01-31") or a timestamp. */
export const longDate = (d: string | Date) =>
  new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "long", year: "numeric", timeZone: "Europe/London" }).format(typeof d === "string" ? new Date(`${d}T12:00:00Z`) : d);
