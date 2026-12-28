import { NextResponse } from "next/server";
import { can } from "@/core/roles";
import { getActionSession } from "@/auth/session";
import { appOrigin } from "@/server/origin";
import { hasFeature } from "@/server/plan";
import { quickBooksConfigured } from "@/server/quickbooks/client";
import { completeConnection, NotUkError, QuickBooksTakenError, XeroConnectedError } from "@/server/quickbooks/setup";
import { checkQuickBooksState, quickBooksRedirectUri } from "@/server/quickbooks/state";

export const dynamic = "force-dynamic";

/** QuickBooks sends the person back here after they allow (or cancel) the connection. */
export async function GET(request: Request) {
  const origin = await appOrigin();
  const back = (query: string) => NextResponse.redirect(`${origin}/app/settings/quickbooks?${query}`);
  const session = await getActionSession();
  const q = new URL(request.url).searchParams;
  if (!(await checkQuickBooksState(q.get("state"), session.orgId))) return back("error=state");
  if (q.get("error")) return back("error=cancelled");
  if (!can(session.role, "settings.manage") || !quickBooksConfigured() || !(await hasFeature("invoicing"))) return back("error=not_allowed");
  const code = q.get("code");
  const realmId = q.get("realmId");
  if (!code || !realmId || !/^\d{1,30}$/.test(realmId)) return back("error=cancelled");
  try {
    await completeConnection(session.orgId, session.memberId, code, realmId, quickBooksRedirectUri(origin));
    return back("connected=1");
  } catch (error) {
    if (error instanceof QuickBooksTakenError) return back("error=taken");
    if (error instanceof XeroConnectedError) return back("error=xero");
    if (error instanceof NotUkError) return back("error=currency");
    console.error("QuickBooks connection failed", error instanceof Error ? error.message : error);
    return back("error=failed");
  }
}
