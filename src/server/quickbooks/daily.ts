/** The daily QuickBooks run: retry what's due, mark paid anything paid there (in case a webhook was missed), and keep quiet connections alive. */
import "server-only";
import { findOrgsWithDueQboJobs, findOrgsWithQbo, withTenant } from "@/db";
import { getQboConnection, pruneQboJobs } from "@/db/quickbooks";
import { keepAlive, quickBooksConfigured } from "./client";
import { pullPayments, runQuickBooksSync } from "./sync";

export async function runQuickBooksDaily(): Promise<{
  companies: number;
  sent: number;
  failed: number;
  markedPaid: number;
}> {
  const out = { companies: 0, sent: 0, failed: 0, markedPaid: 0 };
  if (!quickBooksConfigured()) return out;
  const due = new Set(await findOrgsWithDueQboJobs(new Date()));
  for (const orgId of await findOrgsWithQbo()) {
    out.companies++;
    try {
      const conn = await withTenant(orgId, (tx) => getQboConnection(tx, orgId));
      if (conn?.status === "active") await keepAlive(orgId, conn.accessExpiresAt);
      if (due.has(orgId)) {
        const r = await runQuickBooksSync(orgId, 50);
        out.sent += r.done;
        out.failed += r.failed;
      }
      out.markedPaid += await pullPayments(orgId);
      await withTenant(orgId, (tx) => pruneQboJobs(tx, orgId));
    } catch (error) {
      console.error("QuickBooks daily run failed for a company", error instanceof Error ? error.message : error);
    }
  }
  return out;
}
