import { after } from "next/server";
import { validQuickBooksSignature, webhookChanges } from "@/core/quickbooks";
import { findOrgByQboRealm } from "@/db";
import { realmKey } from "@/server/quickbooks/client";
import { pullPayments } from "@/server/quickbooks/sync";

export const dynamic = "force-dynamic";

/**
 * QuickBooks tells us when an invoice or payment changes. It wants a quick 200 for a correctly signed
 * delivery, so the work happens after the reply. A payment only says its own id, so then every open
 * invoice of that company is checked.
 */
export async function POST(request: Request) {
  const token = process.env.QUICKBOOKS_WEBHOOK_TOKEN?.trim();
  const raw = await request.text();
  if (!token || !validQuickBooksSignature(raw, request.headers.get("intuit-signature"), token)) return new Response(null, { status: 401 });
  let body: unknown;
  try {
    body = JSON.parse(raw);
  } catch {
    return new Response(null, { status: 200 });
  }
  const byRealm = new Map<string, { all: boolean; ids: Set<string> }>();
  for (const c of webhookChanges(body)) {
    const r = byRealm.get(c.realmId) ?? { all: false, ids: new Set<string>() };
    if (c.entity === "payment") r.all = true;
    else r.ids.add(c.id);
    byRealm.set(c.realmId, r);
  }
  if (byRealm.size)
    after(async () => {
      for (const [realmId, r] of byRealm) {
        try {
          const orgId = await findOrgByQboRealm(realmKey(realmId));
          if (orgId) await pullPayments(orgId, r.all ? undefined : [...r.ids]);
        } catch (error) {
          console.error("QuickBooks webhook processing failed", error instanceof Error ? error.message : error);
        }
      }
    });
  return new Response(null, { status: 200 });
}
