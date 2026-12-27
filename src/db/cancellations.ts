/** Cancelling an accepted quote: the client's 14-day right, or a cancellation the team records. */
import "server-only";
import { and, desc, eq, sql } from "drizzle-orm";
import { canStillCancel } from "@/core/cancellation";
import type { QuoteSnapshot } from "@/core/quote-snapshot";
import type { Tx } from ".";
import { contractCancellations, contractVersions, invoices, leads, organizations, quoteDecisions, quoteEvents, quoteVersions, quotes } from "./schema";
import { setStage } from "./pipeline";

export class CancelError extends Error {
  constructor(readonly reason: "not_found" | "not_accepted" | "too_late") {
    super(reason);
  }
}

/**
 * When the client's 14 days started, and whether they asked for work to start early. If they went on to sign
 * a contract for this quote that carries the right to cancel, the days run from then. Null: no such right.
 */
export async function cancelRights(tx: Tx, orgId: string, quoteId: string): Promise<{ from: Date; startEarly: boolean } | null> {
  const [signed] = await tx
    .select({ from: contractVersions.signedAt, startEarly: contractVersions.startEarly })
    .from(contractVersions)
    .where(and(eq(contractVersions.orgId, orgId), eq(contractVersions.quoteId, quoteId), sql`${contractVersions.signedAt} is not null and ${contractVersions.startEarly} is not null`))
    .orderBy(desc(contractVersions.signedAt))
    .limit(1);
  if (signed) return { from: signed.from!, startEarly: signed.startEarly! };
  const [d] = await tx
    .select({ from: quoteDecisions.createdAt, startEarly: quoteDecisions.startEarly, snapshot: quoteVersions.snapshot })
    .from(quoteDecisions)
    .innerJoin(quoteVersions, and(eq(quoteVersions.orgId, quoteDecisions.orgId), eq(quoteVersions.id, quoteDecisions.versionId)))
    .where(and(eq(quoteDecisions.orgId, orgId), eq(quoteDecisions.quoteId, quoteId), eq(quoteDecisions.decision, "accepted")));
  return d && (d.snapshot as QuoteSnapshot).cancellation ? { from: d.from, startEarly: d.startEarly ?? false } : null;
}

/** The cancellation of a quote, if there is one, and whether the client had asked for work to start early. */
export async function contractCancellation(tx: Tx, orgId: string, quoteId: string) {
  const [row] = await tx
    .select({ fullName: contractCancellations.fullName, note: contractCancellations.note, memberId: contractCancellations.memberId, createdAt: contractCancellations.createdAt, startEarly: quoteDecisions.startEarly })
    .from(contractCancellations)
    .innerJoin(quoteDecisions, and(eq(quoteDecisions.orgId, contractCancellations.orgId), eq(quoteDecisions.versionId, contractCancellations.versionId)))
    .where(and(eq(contractCancellations.orgId, orgId), eq(contractCancellations.quoteId, quoteId)));
  return row && { ...row, startEarly: (await cancelRights(tx, orgId, quoteId))?.startEarly ?? row.startEarly };
}

type By = { fullName: string; note?: string } & ({ clientId: string; ip: string | null; userAgent: string | null } | { memberId: string });

/**
 * Cancel an accepted quote. A client can do it from their portal only while the 14 days last; the team can
 * record one at any time (it may have come by letter, or both sides agreed). Unpaid invoices are cancelled
 * too, unless the client had asked for work to start early: then some of that money may be owed, so they're
 * left for the team to look at. What's been paid stays on record, to refund.
 */
export async function cancelContract(tx: Tx, orgId: string, which: { quoteId: string } | { number: number }, by: By, now = new Date()) {
  const [q] = await tx
    .select({ id: quotes.id, versionId: quoteDecisions.versionId, startEarly: quoteDecisions.startEarly })
    .from(quotes)
    .innerJoin(quoteDecisions, and(eq(quoteDecisions.orgId, quotes.orgId), eq(quoteDecisions.quoteId, quotes.id), eq(quoteDecisions.decision, "accepted")))
    .innerJoin(quoteVersions, and(eq(quoteVersions.orgId, quotes.orgId), eq(quoteVersions.id, quoteDecisions.versionId)))
    .where(and(eq(quotes.orgId, orgId), "quoteId" in which ? eq(quotes.id, which.quoteId) : eq(quotes.number, which.number), "clientId" in by ? eq(quotes.clientId, by.clientId) : undefined));
  if (!q) throw new CancelError("not_found");
  const rights = await cancelRights(tx, orgId, q.id);
  if ("clientId" in by && (!rights || !canStillCancel(rights.from, now))) throw new CancelError("too_late");
  const claimed = await tx
    .update(quotes)
    .set({ status: "cancelled", version: sql`${quotes.version} + 1` })
    .where(and(eq(quotes.orgId, orgId), eq(quotes.id, q.id), eq(quotes.status, "accepted")))
    .returning({ id: quotes.id });
  if (claimed.length === 0) throw new CancelError("not_accepted");
  const client = "clientId" in by;
  await tx.insert(contractCancellations).values({
    orgId,
    quoteId: q.id,
    versionId: q.versionId,
    fullName: by.fullName,
    note: by.note ?? null,
    memberId: client ? null : by.memberId,
    ip: client ? (by.ip?.slice(0, 64) ?? null) : null,
    userAgent: client ? (by.userAgent?.slice(0, 500) ?? null) : null,
    createdAt: now,
  });
  await tx.insert(quoteEvents).values({ orgId, quoteId: q.id, versionId: q.versionId, kind: "cancelled", actor: client ? "client" : "staff", memberId: client ? null : by.memberId });
  const voided = (rights?.startEarly ?? q.startEarly)
    ? []
    : await tx
        .update(invoices)
        .set({ status: "void" })
        .where(and(eq(invoices.orgId, orgId), eq(invoices.quoteId, q.id), eq(invoices.status, "issued")))
        .returning({ id: invoices.id });
  const won = await tx.select({ id: leads.id }).from(leads).where(and(eq(leads.orgId, orgId), eq(leads.quoteId, q.id), eq(leads.stage, "won")));
  for (const l of won) await setStage(tx, orgId, l.id, { stage: "lost", lostReason: "other", lostNote: "Cancelled after accepting the quote." }, client ? null : by.memberId, now);
  return { quoteId: q.id, voided: voided.map((v) => v.id) };
}

/** For the team's view of a cancelled quote: what's been paid (to refund) and what's still unpaid. */
export async function cancelledMoney(tx: Tx, orgId: string, quoteId: string) {
  const [row] = await tx
    .select({
      paid: sql<number>`coalesce(sum(${invoices.totalPence}) filter (where ${invoices.status} = 'paid'), 0)`.mapWith(Number),
      unpaid: sql<number>`coalesce(sum(${invoices.totalPence}) filter (where ${invoices.status} = 'issued'), 0)`.mapWith(Number),
    })
    .from(invoices)
    .where(and(eq(invoices.orgId, orgId), eq(invoices.quoteId, quoteId)));
  return row!;
}

/** For the project page: how the contract behind a job stands. */
export async function contractStanding(tx: Tx, orgId: string, quoteId: string) {
  const [q] = await tx
    .select({ status: quotes.status, acceptedAt: quoteDecisions.createdAt, startEarly: quoteDecisions.startEarly })
    .from(quotes)
    .innerJoin(quoteDecisions, and(eq(quoteDecisions.orgId, quotes.orgId), eq(quoteDecisions.quoteId, quotes.id), eq(quoteDecisions.decision, "accepted")))
    .where(and(eq(quotes.orgId, orgId), eq(quotes.id, quoteId)));
  if (!q) return undefined;
  const rights = await cancelRights(tx, orgId, quoteId);
  return rights ? { ...q, acceptedAt: rights.from, startEarly: rights.startEarly } : { ...q, startEarly: null };
}

/** Whether the company has the address a right-to-cancel notice needs. */
export async function hasContactAddress(tx: Tx, orgId: string): Promise<boolean> {
  const [org] = await tx.select({ address: organizations.contactAddress }).from(organizations).where(eq(organizations.id, orgId));
  return Boolean(org?.address);
}
