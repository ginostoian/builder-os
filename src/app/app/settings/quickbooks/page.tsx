import type { Metadata } from "next";
import { after } from "next/server";
import { and, eq } from "drizzle-orm";
import { LiveAppShell } from "@/components/app/live-app-shell";
import { SettingsFrame } from "@/components/app/settings/settings-frame";
import { QuickBooksSettingsPanel, type QuickBooksView } from "@/components/app/settings/quickbooks-settings";
import { can } from "@/core/roles";
import { planAllows } from "@/db/billing";
import { organizations, quotes } from "@/db/schema";
import { getQboConnection, qboActivity } from "@/db/quickbooks";
import { getXeroConnection } from "@/db/xero";
import { requirePermission, withSession } from "@/auth/session";
import { onlinePaymentsReady } from "@/server/payments";
import { QboApiError, quickBooksConfigured } from "@/server/quickbooks/client";
import { quickBooksChoices } from "@/server/quickbooks/setup";
import { runQuickBooksSync } from "@/server/quickbooks/sync";

export const metadata: Metadata = { title: "QuickBooks" };

const NOTICES: Record<string, { ok: boolean; text: string }> = {
  connected: { ok: true, text: "Connected. New invoices now go to QuickBooks automatically. Check the choices below, then you're done." },
  state: { ok: false, text: "That connection attempt had expired. Press Connect to QuickBooks again." },
  cancelled: { ok: false, text: "QuickBooks wasn't connected. Press Connect to QuickBooks to try again." },
  not_allowed: { ok: false, text: "Only an Admin on the Essentials or Pro plan can connect QuickBooks." },
  failed: { ok: false, text: "QuickBooks didn't finish connecting. Please try again in a minute." },
  taken: { ok: false, text: "That QuickBooks company is already connected to another company in Builder OS. Disconnect it there first, or choose a different one." },
  xero: { ok: false, text: "You're connected to Xero. Disconnect it in Settings, Xero first, then connect QuickBooks." },
  currency: { ok: false, text: "That QuickBooks company doesn't work in pounds. Builder OS works with UK QuickBooks Online." },
};

/** Settings, QuickBooks: connect the company's QuickBooks, choose where things go, and see what's been sent. */
export default async function QuickBooksSettingsPage({ searchParams }: { searchParams: Promise<{ connected?: string; error?: string }> }) {
  const session = await requirePermission("settings.view");
  const q = await searchParams;
  const notice = q.connected ? NOTICES.connected : q.error ? (NOTICES[q.error] ?? NOTICES.failed) : null;

  const data = await withSession(session, async (tx) => ({
    allowed: await planAllows(tx, session.orgId, "invoicing"),
    conn: await getQboConnection(tx, session.orgId),
    other: Boolean(await getXeroConnection(tx, session.orgId)),
    activity: await qboActivity(tx, session.orgId),
    usesReverseCharge:
      (
        await tx
          .select({ id: quotes.id })
          .from(quotes)
          .where(and(eq(quotes.orgId, session.orgId), eq(quotes.vatTreatment, "reverse_charge")))
          .limit(1)
      ).length > 0,
    chargesVat: Boolean((await tx.select({ vat: organizations.vatNumber }).from(organizations).where(eq(organizations.id, session.orgId)))[0]?.vat),
    online: Boolean(await onlinePaymentsReady(tx, session.orgId)),
  }));

  let view: QuickBooksView;
  if (!quickBooksConfigured()) view = { state: "unavailable" };
  else if (!data.allowed) view = { state: "upgrade" };
  else if (!data.conn) view = { state: "disconnected", other: data.other };
  else {
    const active = data.conn.status === "active";
    const choices =
      active && data.conn.settings
        ? await quickBooksChoices(session.orgId).then(
            (c) => ({ c, e: null }),
            (e) => ({ c: null, e: e instanceof QboApiError ? e.message : "Couldn't reach QuickBooks just now." }),
          )
        : { c: null, e: null };
    view = {
      state: active ? "connected" : "reconnect",
      companyName: data.conn.companyName,
      lastError: data.conn.lastError,
      lastSyncedAt: data.conn.lastSyncedAt?.toISOString() ?? null,
      settings: data.conn.settings,
      choices: choices.c,
      choicesError: choices.e,
      usesReverseCharge: data.usesReverseCharge,
      chargesVat: data.chargesVat,
      takesOnlinePayments: data.online,
      activity: { ...data.activity, recent: data.activity.recent.map((j) => ({ ...j, updatedAt: j.updatedAt.toISOString() })) },
    };
    // Anything waiting gets another go while they look.
    if (active && data.activity.pending > 0) after(() => runQuickBooksSync(session.orgId, 10));
  }

  return (
    <LiveAppShell active="settings" crumbs={["Settings", "QuickBooks"]}>
      <SettingsFrame active="quickbooks" title="QuickBooks" subtitle="Your invoices and payments in QuickBooks automatically, with the right VAT codes and each job tagged.">
        <QuickBooksSettingsPanel view={view} canEdit={can(session.role, "settings.manage")} notice={notice} />
      </SettingsFrame>
    </LiveAppShell>
  );
}
