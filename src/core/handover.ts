/**
 * The end of the job: snags (small things to put right), the client signing off the finished work, and
 * retention (money held back until later, so it isn't forgotten).
 */
import { z } from "zod";
import { TEXT } from "./limits";
import { id, multiLine, singleLine, type Address } from "./schemas";

export const SNAG_STATUSES = ["open", "fixed"] as const;
export type SnagStatus = (typeof SNAG_STATUSES)[number];

/** `after` photos show it put right. */
export type SnagPhoto = { key: string; after: boolean };

export const MAX_SNAG_PHOTOS = 8;
export const MAX_SNAGS_PER_PROJECT = 500;
/** Snags a client can add to one job in an hour. */
export const MAX_CLIENT_SNAGS_PER_HOUR = 40;

export const snagInput = z.strictObject({
  projectId: id,
  title: singleLine(TEXT.line),
  location: singleLine(TEXT.name).optional(),
  workerId: id.optional(),
});
export type SnagInput = z.output<typeof snagInput>;

export const clientSnagInput = z.strictObject({ title: singleLine(TEXT.line), location: singleLine(TEXT.name).optional() });

export const handoverRequestInput = z.strictObject({ projectId: id, note: multiLine(TEXT.note).optional(), email: z.boolean() });

export const handoverSignInput = z.strictObject({
  fullName: singleLine(TEXT.name),
  signature: singleLine(TEXT.name),
  /** The hash of what was on their screen: if the list has changed since, they're asked to look again. */
  contentHash: z.string().regex(/^[0-9a-f]{64}$/),
});

/** What the client signs: the job, and anything still to put right. */
export type HandoverSnapshot = {
  v: 1;
  company: string;
  client: string;
  project: { name: string; siteAddress: Address | null };
  /** Snags still open when they signed. The firm still has to do these. */
  outstanding: { title: string; location: string | null }[];
  note: string | null;
};

/** The sentence they put their name to. */
export function handoverStatement(s: Pick<HandoverSnapshot, "company" | "project" | "outstanding">): string {
  const base = `I've looked over the work at ${s.project.name}`;
  if (s.outstanding.length === 0) return `${base} and I'm happy that ${s.company} has finished it.`;
  return `${base} and I'm happy that ${s.company} has finished it, apart from the ${s.outstanding.length === 1 ? "item" : `${s.outstanding.length} items`} listed, which ${s.company} will put right.`;
}

// ── Retention ────────────────────────────────────────────────────────────────

/** A percentage to hold back, and when it falls due: one date, or half on each of two. */
export type HoldBack = { rateBps: number; releaseOn: string[] };
export type Hold = { net: number; vat: number; reverseChargeVat: number; releaseOn: string };

/** Splits what's held back from an invoice's work into its release dates. Adds up exactly, to the penny. */
export function splitRetention(lines: { net: number; vat: number; reverseChargeVat?: number }[], h: HoldBack): Hold[] {
  const part = (pence: number) => Math.round((pence * h.rateBps) / 10_000);
  const total = {
    net: part(lines.reduce((a, l) => a + l.net, 0)),
    vat: part(lines.reduce((a, l) => a + l.vat, 0)),
    reverseChargeVat: part(lines.reduce((a, l) => a + (l.reverseChargeVat ?? 0), 0)),
  };
  if (total.net <= 0) return [];
  const dates = [...h.releaseOn].sort();
  if (dates.length === 1 || total.net < 2) return [{ ...total, releaseOn: dates[dates.length - 1] }];
  const first = { net: Math.floor(total.net / 2), vat: Math.floor(total.vat / 2), reverseChargeVat: Math.floor(total.reverseChargeVat / 2) };
  return [
    { ...first, releaseOn: dates[0] },
    { net: total.net - first.net, vat: total.vat - first.vat, reverseChargeVat: total.reverseChargeVat - first.reverseChargeVat, releaseOn: dates[1] },
  ];
}
