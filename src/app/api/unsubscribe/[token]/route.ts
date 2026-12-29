import { after } from "next/server";
import { findLeadForUnsubscribe, withPlatform, withTenant } from "@/db";
import { stopEmails } from "@/db/magnets";
import { optOut } from "@/db/pipeline";
import { forgetContact } from "@/server/newsletter";

export const dynamic = "force-dynamic";

/** One-click unsubscribe (RFC 8058): mail apps POST here from their own "Unsubscribe" button. */
export async function POST(_request: Request, { params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const found = await findLeadForUnsubscribe(token);
  if (found) await withTenant(found.orgId, (tx) => optOut(tx, found.orgId, found.leadId));
  else {
    const email = await withPlatform((tx) => stopEmails(tx, token));
    if (email) after(() => forgetContact(email));
  }
  return new Response(null, { status: 204 });
}
