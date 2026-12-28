/**
 * The signed-in user and their company, for Server Components and Server Actions.
 *
 * This is where the tenant comes from: Clerk's verified session names the organization, and we map it to
 * our `organizations.id`. Request input never chooses the tenant. Use `withSession` for queries.
 */
import "server-only";
import { cache } from "react";
import { redirect } from "next/navigation";
import { auth, clerkClient, currentUser } from "@clerk/nextjs/server";
import { and, eq } from "drizzle-orm";
import { emailOrNull, personName } from "@/core/clerk";
import { can, effectiveRole, roleFromClerk, type Permission, type Role } from "@/core/roles";
import { findOrgByClerkId, withTenant, type Tx } from "@/db";
import { members, organizations } from "@/db/schema";
import { FILL_ONLY, syncMember, syncOrganization } from "./clerk-sync";
import { PLAN_LIMIT_PATH, SELECT_COMPANY_PATH } from "./paths";
import { hasSeat } from "@/db/billing";
import { logSupport } from "@/db/support";
import { SUPPORT_NAME } from "@/core/support-access";
import { SUPPORT_END_PATH, supportVisit } from "./support-session";

export type Session = {
  /** Our tenant id (`organizations.id`). */
  orgId: string;
  orgName: string;
  clerkOrgId: string;
  clerkUserId: string;
  memberId: string;
  memberName: string;
  role: Role;
  /** Set when this is one of our admins helping the company, not someone who works there. */
  support?: { accessId: string; staff: string; until: Date };
};

export { SELECT_COMPANY_PATH };

/**
 * The current session, or a redirect: to sign-in without a user, to company selection without an active
 * company (or if the company or membership was removed). Cached per request.
 */
export const getSession = cache(async (): Promise<Session> => {
  const { userId, redirectToSignIn } = await auth();
  if (!userId) return redirectToSignIn();
  const session = await loadSession();
  return typeof session === "string" ? redirect(session) : session;
});

/** The company one of our admins is helping right now, if they are. Never redirects. */
export async function supportNow(): Promise<{ orgName: string; until: Date } | null> {
  const s = await loadSession();
  return typeof s === "string" || !s.support ? null : { orgName: s.orgName, until: s.support.until };
}

/** Whether the active company opens for this person. If so, they have nothing to choose on /select-company. */
export const hasOpenCompany = async () => typeof (await loadSession()) !== "string";

/** The current session, or where to send someone who can't have one. Never redirects itself. */
const loadSession = cache(async (): Promise<Session | typeof SELECT_COMPANY_PATH | typeof PLAN_LIMIT_PATH | typeof SUPPORT_END_PATH> => {
  const { userId, orgId: clerkOrgId, orgRole } = await auth();
  const visit = userId ? await supportVisit(userId) : null;
  if (visit === "over") return SUPPORT_END_PATH;
  if (visit) {
    const { orgId, orgName, memberId, accessId, staff, until } = visit;
    return { orgId, orgName, clerkOrgId: visit.clerkOrgId, clerkUserId: userId!, memberId, memberName: SUPPORT_NAME, role: "admin", support: { accessId, staff, until } };
  }
  if (!userId || !clerkOrgId) return SELECT_COMPANY_PATH;
  const clerkRole = roleFromClerk(orgRole);

  const orgId = await resolveOrg(clerkOrgId);
  if (!orgId) return SELECT_COMPANY_PATH;
  const member = await withTenant(orgId, async (tx) => {
    const [org] = await tx.select({ name: organizations.name }).from(organizations).where(eq(organizations.id, orgId));
    const found = await findMember(tx, orgId, userId);
    return { orgName: org?.name ?? "", found };
  });

  let found = member.found;
  if (!found) {
    // First request before the membership webhook arrived: create the member from Clerk's own records.
    const user = await currentUser();
    const primary = user?.primaryEmailAddress?.emailAddress;
    await syncMember({
      org: { clerkOrgId, name: member.orgName, at: FILL_ONLY },
      clerkUserId: userId,
      role: clerkRole,
      name: personName(user?.firstName, user?.lastName, primary ?? user?.username),
      email: emailOrNull(primary),
      active: true,
      at: FILL_ONLY,
    });
    found = await withTenant(orgId, (tx) => findMember(tx, orgId, userId));
  }
  // Clerk session tokens live up to 60 s, so a just-removed member can still present one. The database
  // (updated by the membership.deleted webhook) has the final word.
  if (!found?.active) return SELECT_COMPANY_PATH;
  // Free includes one login (src/core/plans.ts): everyone else is asked to have the company upgrade.
  if (!(await withTenant(orgId, (tx) => hasSeat(tx, orgId, found.id)))) return PLAN_LIMIT_PATH;

  const role = effectiveRole(orgRole, found.role);
  return { orgId, orgName: member.orgName, clerkOrgId, clerkUserId: userId, memberId: found.id, memberName: found.name, role };
});

/** Where support is sent when it tries something it may not do. */
export const SUPPORT_BLOCKED_PATH = "/app/support-blocked";

/**
 * The session, for Server Actions and routes that change or hand over something. Always use this in them, not
 * `getSession`: when it's our support helping a customer, everything is refused unless the action says what
 * support is doing (`support`), which is then written in the company's record. "read" is for actions that
 * only look something up: allowed, and not recorded.
 */
export async function getActionSession(support?: string): Promise<Session> {
  const session = await getSession();
  if (!session.support) return session;
  if (!support) redirect(SUPPORT_BLOCKED_PATH);
  const { accessId, staff } = session.support;
  if (support !== "read") await withTenant(session.orgId, (tx) => logSupport(tx, session.orgId, accessId, staff, support));
  return session;
}

async function resolveOrg(clerkOrgId: string): Promise<string | null> {
  const existing = await findOrgByClerkId(clerkOrgId);
  if (existing) return existing.deleted ? null : existing.id;
  // First request before the organization webhook arrived.
  const client = await clerkClient();
  const org = await client.organizations.getOrganization({ organizationId: clerkOrgId });
  return syncOrganization({ clerkOrgId, name: org.name, at: FILL_ONLY });
}

async function findMember(tx: Tx, orgId: string, clerkUserId: string) {
  const [row] = await tx
    .select({ id: members.id, name: members.name, active: members.active, role: members.role })
    .from(members)
    .where(and(eq(members.orgId, orgId), eq(members.clerkUserId, clerkUserId)));
  return row;
}

/** The session, or a redirect to the right home if this role lacks `permission`. For pages. */
export async function requirePermission(permission: Permission): Promise<Session> {
  const session = await getSession();
  if (!can(session.role, permission)) redirect(can(session.role, "app.office") ? "/app" : "/m");
  return session;
}

/** Run `fn` in the session's tenant. The only way Server Components and Actions should query. */
export async function withSession<T>(session: Session, fn: (tx: Tx) => Promise<T>): Promise<T> {
  return withTenant(session.orgId, fn);
}
