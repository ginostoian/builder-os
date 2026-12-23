/** Retention: money held back from invoices, when it's due, and what's still to ask for. */
import "server-only";
import { and, asc, eq, inArray, isNull, lte, ne, or, sql } from "drizzle-orm";
import { alias } from "drizzle-orm/pg-core";
import type { Tx } from "./index";
import { clients, invoices, quotes, retentions } from "./schema";

const release = alias(invoices, "release_invoice");

/** Held, and not yet asked for (an invoice that asked for it but was voided doesn't count). */
function held(tx: Tx, orgId: string, extra?: Parameters<typeof and>[number]) {
  return tx
    .select({
      id: retentions.id,
      quoteId: retentions.quoteId,
      quoteTitle: quotes.title,
      clientName: clients.name,
      invoiceNumber: invoices.number,
      rateBps: retentions.rateBps,
      netPence: retentions.netPence,
      vatPence: retentions.vatPence,
      totalPence: retentions.totalPence,
      reverseChargeVatPence: retentions.reverseChargeVatPence,
      releaseOn: retentions.releaseOn,
    })
    .from(retentions)
    .innerJoin(invoices, and(eq(invoices.orgId, retentions.orgId), eq(invoices.id, retentions.invoiceId), ne(invoices.status, "void")))
    .innerJoin(quotes, and(eq(quotes.orgId, retentions.orgId), eq(quotes.id, retentions.quoteId)))
    .innerJoin(clients, and(eq(clients.orgId, quotes.orgId), eq(clients.id, quotes.clientId)))
    .leftJoin(release, and(eq(release.orgId, retentions.orgId), eq(release.id, retentions.releasedInvoiceId)))
    .where(and(eq(retentions.orgId, orgId), or(isNull(retentions.releasedInvoiceId), eq(release.status, "void")), extra))
    .orderBy(asc(retentions.releaseOn), asc(invoices.number));
}

export const heldRetentions = (tx: Tx, orgId: string, quoteId: string) => held(tx, orgId, eq(retentions.quoteId, quoteId));
export type HeldRetention = Awaited<ReturnType<typeof heldRetentions>>[number];

/** Everything held across the company, soonest first. */
export const allHeldRetentions = (tx: Tx, orgId: string) => held(tx, orgId);

/** Move the date some held money falls due (the job ran over, say). It's reminded about again. */
export async function setReleaseDate(tx: Tx, orgId: string, quoteId: string, ids: string[], releaseOn: string) {
  const rows = await tx
    .update(retentions)
    .set({ releaseOn, remindedAt: null })
    .where(and(eq(retentions.orgId, orgId), eq(retentions.quoteId, quoteId), inArray(retentions.id, ids)))
    .returning({ id: retentions.id });
  return rows.length;
}

/** Held money that's now due and nobody's been told about. */
export const retentionsToRemind = (tx: Tx, orgId: string, today: string) => held(tx, orgId, and(lte(retentions.releaseOn, today), isNull(retentions.remindedAt)));

export async function markRetentionsReminded(tx: Tx, orgId: string, ids: string[]) {
  if (ids.length) await tx.update(retentions).set({ remindedAt: sql`now()` }).where(and(eq(retentions.orgId, orgId), inArray(retentions.id, ids)));
}
