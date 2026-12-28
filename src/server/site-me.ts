/** Who's using the site app: the signed-in person's worker record, or why they can't. */
import "server-only";
import { getActionSession, withSession, type Session } from "@/auth/session";
import { can } from "@/core/roles";
import { workerForMember } from "@/db/site";
import { hasFeature, upgradeMessage } from "@/server/plan";

export type SiteMe = { session: Session; workerId: string; memberId: string };

export const SITE_MESSAGES = {
  no_worker: "You're not on the team list yet. Ask the office to add you.",
  not_found: "This was removed or changed in the office. Pull down to refresh.",
  not_yours: "That isn't one of your jobs any more. Pull down to refresh.",
  not_allowed: "Your login can't use the site app.",
} as const;

export async function siteMe(): Promise<SiteMe | { ok: false; message: string }> {
  const session = await getActionSession();
  if (!can(session.role, "site.app")) return { ok: false, message: SITE_MESSAGES.not_allowed };
  if (!(await hasFeature("site_app"))) return { ok: false, message: upgradeMessage("site_app") };
  const w = await withSession(session, (tx) => workerForMember(tx, session.orgId, session.memberId));
  if (!w) return { ok: false, message: SITE_MESSAGES.no_worker };
  return { session, workerId: w.id, memberId: session.memberId };
}
