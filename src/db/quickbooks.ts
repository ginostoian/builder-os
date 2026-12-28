/**
 * QuickBooks: the company's connection, which QuickBooks record each of ours became, and the queue of invoices to bring
 * up to date in QuickBooks. Runs in the tenant transaction like everything else. Tokens arrive here already
 * encrypted (src/server/quickbooks/client.ts).
 */
import "server-only";
import { and, asc, desc, eq, inArray, lte, ne, sql } from "drizzle-orm";
import type { QuickBooksSettings } from "@/core/quickbooks";
import type { Tx } from "./index";
import { invoices, qboConnections, qboJobs, qboLinks } from "./schema";

export type QboConnection = typeof qboConnections.$inferSelect;
export type QboLinkKind = (typeof qboLinks.$inferSelect)["kind"];

// ── Connection ───────────────────────────────────────────────────────────────

export async function getQboConnection(tx: Tx, orgId: string): Promise<QboConnection | undefined> {
  const [c] = await tx.select().from(qboConnections).where(eq(qboConnections.orgId, orgId));
  return c;
}

/** The connection row, locked until the transaction ends: one token refresh at a time per company. */
export async function lockQboConnection(tx: Tx, orgId: string): Promise<QboConnection | undefined> {
  const [c] = await tx.select().from(qboConnections).where(eq(qboConnections.orgId, orgId)).for("update");
  return c;
}

/**
 * Save a new or renewed connection. Connecting a different QuickBooks company forgets the old links and
 * queue (those records live in the other company); reconnecting the same one keeps them.
 */
export async function saveQboConnection(
  tx: Tx,
  orgId: string,
  c: { realmId: string; realmSealed: string; companyName: string; accessToken: string; refreshToken: string; accessExpiresAt: Date; memberId: string },
) {
  const existing = await getQboConnection(tx, orgId);
  const sameCompany = existing?.realmId === c.realmId;
  // Links outlive a disconnection, so this is checked even when there's no connection now.
  await tx.delete(qboLinks).where(and(eq(qboLinks.orgId, orgId), ne(qboLinks.realmId, c.realmId)));
  if (existing && !sameCompany) await tx.delete(qboJobs).where(eq(qboJobs.orgId, orgId));
  const values = {
    realmId: c.realmId,
    realmSealed: c.realmSealed,
    companyName: c.companyName.slice(0, 200) || "QuickBooks",
    accessToken: c.accessToken,
    refreshToken: c.refreshToken,
    accessExpiresAt: c.accessExpiresAt,
    status: "active" as const,
    lastError: null,
    connectedByMemberId: c.memberId,
    // Keep the choices made last time when it's the same company; otherwise they're set up next.
    settings: sameCompany ? (existing?.settings ?? null) : null,
  };
  await tx
    .insert(qboConnections)
    .values({ orgId, ...values })
    .onConflictDoUpdate({ target: qboConnections.orgId, set: values });
}

export async function saveQboTokens(tx: Tx, orgId: string, t: { accessToken: string; refreshToken: string; accessExpiresAt: Date }) {
  await tx
    .update(qboConnections)
    .set({ ...t, status: "active" })
    .where(eq(qboConnections.orgId, orgId));
}

/** QuickBooks won't accept our tokens any more: someone needs to connect again. */
export async function markQboReconnect(tx: Tx, orgId: string, message: string) {
  await tx
    .update(qboConnections)
    .set({ status: "reconnect", lastError: message.slice(0, 1000) })
    .where(eq(qboConnections.orgId, orgId));
}

export async function saveQboSettings(tx: Tx, orgId: string, settings: QuickBooksSettings, vatRegistered?: boolean): Promise<boolean> {
  const rows = await tx
    .update(qboConnections)
    .set({ settings, ...(vatRegistered === undefined ? {} : { vatRegistered }) })
    .where(eq(qboConnections.orgId, orgId))
    .returning({ orgId: qboConnections.orgId });
  return rows.length > 0;
}

export async function noteQboSynced(tx: Tx, orgId: string, error: string | null) {
  await tx
    .update(qboConnections)
    .set({ lastSyncedAt: new Date(), lastError: error?.slice(0, 1000) ?? null })
    .where(eq(qboConnections.orgId, orgId));
}

/** Forget the connection and its queue. Links stay, so reconnecting the same company carries on. */
export async function deleteQboConnection(tx: Tx, orgId: string) {
  await tx.delete(qboJobs).where(eq(qboJobs.orgId, orgId));
  await tx.delete(qboConnections).where(eq(qboConnections.orgId, orgId));
}

// ── Links ────────────────────────────────────────────────────────────────────

export async function qboLink(tx: Tx, orgId: string, kind: QboLinkKind, localId: string): Promise<string | null> {
  const [l] = await tx
    .select({ qboId: qboLinks.qboId })
    .from(qboLinks)
    .where(and(eq(qboLinks.orgId, orgId), eq(qboLinks.kind, kind), eq(qboLinks.localId, localId)));
  return l?.qboId ?? null;
}

export async function setQboLink(tx: Tx, orgId: string, kind: QboLinkKind, localId: string, qboId: string) {
  const c = await getQboConnection(tx, orgId);
  if (!c) return;
  await tx
    .insert(qboLinks)
    .values({ orgId, kind, localId, qboId, realmId: c.realmId })
    .onConflictDoUpdate({ target: [qboLinks.orgId, qboLinks.kind, qboLinks.localId], set: { qboId, realmId: c.realmId, createdAt: new Date() } });
}

export async function removeQboLink(tx: Tx, orgId: string, kind: QboLinkKind, localId: string) {
  await tx.delete(qboLinks).where(and(eq(qboLinks.orgId, orgId), eq(qboLinks.kind, kind), eq(qboLinks.localId, localId)));
}

/** Our invoice behind a QuickBooks invoice id (for webhooks). */
export async function invoiceForQboId(tx: Tx, orgId: string, qboInvoiceId: string): Promise<string | null> {
  const [l] = await tx
    .select({ localId: qboLinks.localId })
    .from(qboLinks)
    .where(and(eq(qboLinks.orgId, orgId), eq(qboLinks.kind, "invoice"), eq(qboLinks.qboId, qboInvoiceId)));
  return l?.localId ?? null;
}

// ── Queue ────────────────────────────────────────────────────────────────────

/**
 * Ask for an invoice to be brought up to date in QuickBooks. One open job per invoice: asking again while one is
 * waiting just makes it due now (and gives a stuck one a fresh set of tries).
 */
export async function queueQboInvoice(tx: Tx, orgId: string, invoiceId: string) {
  const connected = await getQboConnection(tx, orgId);
  if (!connected?.settings) return false;
  // Example invoices from onboarding never go to QuickBooks.
  const [inv] = await tx
    .select({ isSample: invoices.isSample })
    .from(invoices)
    .where(and(eq(invoices.orgId, orgId), eq(invoices.id, invoiceId)));
  if (!inv || inv.isSample) return false;
  const reopened = await tx
    .update(qboJobs)
    .set({ status: "pending", runAfter: new Date(), attempts: sql`case when ${qboJobs.status} = 'failed' then 0 else ${qboJobs.attempts} end` })
    .where(and(eq(qboJobs.orgId, orgId), eq(qboJobs.invoiceId, invoiceId), ne(qboJobs.status, "done")))
    .returning({ id: qboJobs.id });
  if (reopened.length === 0) await tx.insert(qboJobs).values({ orgId, invoiceId }).onConflictDoNothing();
  return true;
}

/** Queue every invoice issued since a date (for a first sync, or after changing the start date). */
export async function queueQboInvoicesSince(tx: Tx, orgId: string, from: string): Promise<number> {
  const rows = await tx
    .select({ id: invoices.id })
    .from(invoices)
    .where(and(eq(invoices.orgId, orgId), eq(invoices.isSample, false), sql`${invoices.issueDate} >= ${from}`))
    .orderBy(asc(invoices.number))
    .limit(2_000);
  for (const r of rows) await queueQboInvoice(tx, orgId, r.id);
  return rows.length;
}

/** How long a run may take over a job before another run can pick it up (it crashed, or timed out). */
const LEASE_MS = 5 * 60_000;

/**
 * Take the jobs due now, oldest first. Each is leased (pushed back a few minutes) rather than locked, so
 * the work with QuickBooks happens outside any database transaction and two runs never do the same job.
 */
export async function claimQboJobs(tx: Tx, orgId: string, now: Date, limit: number) {
  const due = tx
    .select({ id: qboJobs.id })
    .from(qboJobs)
    .where(and(eq(qboJobs.orgId, orgId), eq(qboJobs.status, "pending"), lte(qboJobs.runAfter, now)))
    .orderBy(asc(qboJobs.createdAt))
    .limit(limit)
    .for("update", { skipLocked: true });
  return tx
    .update(qboJobs)
    .set({ runAfter: new Date(now.getTime() + LEASE_MS) })
    .where(and(eq(qboJobs.orgId, orgId), inArray(qboJobs.id, due)))
    .returning({ id: qboJobs.id, invoiceId: qboJobs.invoiceId, attempts: qboJobs.attempts });
}

export async function finishQboJob(tx: Tx, orgId: string, jobId: string, note: string | null = null) {
  await tx
    .update(qboJobs)
    .set({ status: "done", doneAt: new Date(), lastError: note?.slice(0, 1000) ?? null })
    .where(and(eq(qboJobs.orgId, orgId), eq(qboJobs.id, jobId)));
}

/** A failed try: wait until `retryAt`, or with none, stop until someone presses Retry. */
export async function failQboJob(tx: Tx, orgId: string, jobId: string, attempts: number, error: string, retryAt: Date | null) {
  await tx
    .update(qboJobs)
    .set(retryAt ? { attempts, lastError: error.slice(0, 1000), runAfter: retryAt } : { attempts, lastError: error.slice(0, 1000), status: "failed" })
    .where(and(eq(qboJobs.orgId, orgId), eq(qboJobs.id, jobId)));
}

/** Retry everything that's stuck. */
export async function retryFailedQboJobs(tx: Tx, orgId: string): Promise<number> {
  const rows = await tx
    .update(qboJobs)
    .set({ status: "pending", attempts: 0, runAfter: new Date() })
    .where(and(eq(qboJobs.orgId, orgId), eq(qboJobs.status, "failed")))
    .returning({ id: qboJobs.id });
  return rows.length;
}

/** The sync log: recent jobs with their invoice, newest first, plus counts. */
export async function qboActivity(tx: Tx, orgId: string, limit = 30) {
  const recent = await tx
    .select({
      id: qboJobs.id,
      status: qboJobs.status,
      attempts: qboJobs.attempts,
      lastError: qboJobs.lastError,
      runAfter: qboJobs.runAfter,
      updatedAt: qboJobs.updatedAt,
      invoiceId: qboJobs.invoiceId,
      invoiceNumber: invoices.number,
      invoiceStatus: invoices.status,
      totalPence: invoices.totalPence,
    })
    .from(qboJobs)
    .innerJoin(invoices, and(eq(invoices.orgId, qboJobs.orgId), eq(invoices.id, qboJobs.invoiceId)))
    .where(eq(qboJobs.orgId, orgId))
    .orderBy(desc(qboJobs.updatedAt))
    .limit(limit);
  const counts = await tx
    .select({ status: qboJobs.status, n: sql<number>`count(*)::int` })
    .from(qboJobs)
    .where(eq(qboJobs.orgId, orgId))
    .groupBy(qboJobs.status);
  const n = (s: string) => counts.find((c) => c.status === s)?.n ?? 0;
  return { recent, pending: n("pending"), failed: n("failed"), done: n("done") };
}

/** Clear finished jobs older than 90 days so the log stays short. */
export async function pruneQboJobs(tx: Tx, orgId: string) {
  await tx.delete(qboJobs).where(and(eq(qboJobs.orgId, orgId), eq(qboJobs.status, "done"), sql`${qboJobs.doneAt} < now() - interval '90 days'`));
}
