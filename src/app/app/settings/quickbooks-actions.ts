"use server";

import { revalidatePath } from "next/cache";
import { after } from "next/server";
import { can } from "@/core/roles";
import { quickBooksSettings } from "@/core/quickbooks";
import { getActionSession, withSession } from "@/auth/session";
import { deleteQboConnection, getQboConnection, queueQboInvoicesSince, retryFailedQboJobs, saveQboSettings } from "@/db/quickbooks";
import { getXeroConnection } from "@/db/xero";
import { appOrigin } from "@/server/origin";
import { hasFeature, upgradeMessage } from "@/server/plan";
import { authorizeUrl, openToken, quickBooksConfigured, revokeToken } from "@/server/quickbooks/client";
import { quickBooksRedirectUri, startQuickBooksState } from "@/server/quickbooks/state";
import { runQuickBooksSync } from "@/server/quickbooks/sync";

export type QuickBooksActionResult = { ok: true; message?: string; url?: string } | { ok: false; message: string };

const NOT_ADMIN = "Only an Admin can change the QuickBooks connection.";
const PAGE = "/app/settings/quickbooks";

async function admin() {
  const session = await getActionSession();
  return can(session.role, "settings.manage") ? session : null;
}

/** Start connecting: QuickBooks' sign-in page, then back to /api/quickbooks/callback. */
export async function connectQuickBooksAction(): Promise<QuickBooksActionResult> {
  const session = await admin();
  if (!session) return { ok: false, message: NOT_ADMIN };
  if (!quickBooksConfigured()) return { ok: false, message: "QuickBooks isn't available yet. We're nearly there." };
  if (!(await hasFeature("invoicing"))) return { ok: false, message: upgradeMessage("invoicing") };
  if (await withSession(session, (tx) => getXeroConnection(tx, session.orgId))) return { ok: false, message: "You're connected to Xero. Disconnect it in Settings, Xero first." };
  const state = await startQuickBooksState(session.orgId);
  return { ok: true, url: authorizeUrl(quickBooksRedirectUri(await appOrigin()), state) };
}

export async function saveQuickBooksSettingsAction(input: unknown): Promise<QuickBooksActionResult> {
  const session = await admin();
  if (!session) return { ok: false, message: NOT_ADMIN };
  const parsed = quickBooksSettings.safeParse(input);
  if (!parsed.success) {
    const field = String(parsed.error.issues[0]?.path[0] ?? "");
    const labels: Record<string, string> = {
      itemId: "Choose the product or service for your invoices.",
      syncFrom: "Enter the date to start sending invoices from.",
      numberPrefix: "Keep the prefix to letters, numbers and dashes, up to 10.",
    };
    return { ok: false, message: labels[field] ?? "Check the settings and try again." };
  }
  const saved = await withSession(session, (tx) => saveQboSettings(tx, session.orgId, parsed.data));
  if (!saved) return { ok: false, message: "Connect QuickBooks first." };
  revalidatePath(PAGE);
  return { ok: true, message: "Saved." };
}

/** Send invoices issued since the start date (the ones already there are matched, not duplicated). */
export async function sendPastToQuickBooksAction(): Promise<QuickBooksActionResult> {
  const session = await admin();
  if (!session) return { ok: false, message: NOT_ADMIN };
  const conn = await withSession(session, (tx) => getQboConnection(tx, session.orgId));
  if (!conn?.settings) return { ok: false, message: "Connect QuickBooks first." };
  const n = await withSession(session, (tx) => queueQboInvoicesSince(tx, session.orgId, conn.settings!.syncFrom));
  after(() => runQuickBooksSync(session.orgId, 40));
  revalidatePath(PAGE);
  return { ok: true, message: n ? `Sending ${n} invoice${n === 1 ? "" : "s"} to QuickBooks. This page shows how it's going.` : "There are no invoices from that date yet." };
}

/** Try everything that's stuck again, now. */
export async function retryQuickBooksAction(): Promise<QuickBooksActionResult> {
  const session = await admin();
  if (!session) return { ok: false, message: NOT_ADMIN };
  await withSession(session, (tx) => retryFailedQboJobs(tx, session.orgId));
  const r = await runQuickBooksSync(session.orgId, 20);
  revalidatePath(PAGE);
  return { ok: true, message: r.failed ? `${r.done} sent, ${r.failed} still need attention.` : r.done ? `All ${r.done} sent.` : "Nothing was waiting." };
}

/** Disconnect: end the connection at QuickBooks and forget the tokens. Nothing in QuickBooks is deleted. */
export async function disconnectQuickBooksAction(): Promise<QuickBooksActionResult> {
  const session = await admin();
  if (!session) return { ok: false, message: NOT_ADMIN };
  const conn = await withSession(session, (tx) => getQboConnection(tx, session.orgId));
  if (conn) {
    const refresh = openToken(conn.refreshToken);
    if (refresh && quickBooksConfigured()) await revokeToken(refresh);
    await withSession(session, (tx) => deleteQboConnection(tx, session.orgId));
  }
  revalidatePath(PAGE);
  return { ok: true, message: "Disconnected. Everything already in QuickBooks stays there." };
}
