/**
 * An owner admin working inside a customer's company (src/core/support-access.ts). A signed cookie names the
 * company and the permission they were let in under; the permission itself is checked in the database on
 * every request, so the customer stopping it stops us at once.
 */
import "server-only";
import { timingSafeEqual } from "node:crypto";
import { cookies } from "next/headers";
import { auth } from "@clerk/nextjs/server";
import { eq } from "drizzle-orm";
import { SUPPORT_VISIT_HOURS, supportState } from "@/core/support-access";
import { withTenant } from "@/db";
import { organizations } from "@/db/schema";
import { accessById, supportMember } from "@/db/support";
import { appSignature } from "@/server/rate-limit";
import { platformAccess } from "./platform-admin";

const COOKIE = "bos_support";
/** Clears the cookie, then goes back to the company in the owner admin. */
export const SUPPORT_END_PATH = "/admin/support/end";
const sign = (parts: string) => appSignature(`support\n${parts}`);

export async function startSupport(orgId: string, accessId: string): Promise<void> {
  const { userId } = await auth();
  const expires = Date.now() + SUPPORT_VISIT_HOURS * 3_600_000;
  const parts = `${orgId}.${accessId}.${userId}.${expires}`;
  (await cookies()).set(COOKIE, `${parts}.${sign(parts)}`, { httpOnly: true, secure: process.env.NODE_ENV === "production", sameSite: "lax", path: "/", maxAge: SUPPORT_VISIT_HOURS * 3_600 });
}

export async function endSupport(): Promise<string | null> {
  const jar = await cookies();
  const orgId = jar.get(COOKIE)?.value.split(".")[0] ?? null;
  jar.delete(COOKIE);
  return orgId;
}

export type SupportVisit = { orgId: string; orgName: string; clerkOrgId: string; memberId: string; accessId: string; staff: string; until: Date };

/**
 * The company this owner admin is helping. Null: they're not helping anyone. "over": they were, but the time
 * is up or the customer stopped it; never fall back to their own company, where the next click could land.
 */
export async function supportVisit(userId: string): Promise<SupportVisit | "over" | null> {
  const value = (await cookies()).get(COOKIE)?.value;
  if (!value) return null;
  const [orgId, accessId, forUser, expires, mac] = value.split(".");
  const expected = sign(`${orgId}.${accessId}.${forUser}.${expires}`);
  if (!mac || mac.length !== expected.length || !timingSafeEqual(Buffer.from(mac), Buffer.from(expected))) return null;
  if (forUser !== userId || Number(expires) < Date.now()) return "over";
  const admin = await platformAccess();
  if (!admin.ok) return "over";
  return withTenant(orgId, async (tx) => {
    const access = await accessById(tx, orgId, accessId);
    const [org] = await tx.select({ name: organizations.name, clerkOrgId: organizations.clerkOrgId, deletedAt: organizations.deletedAt }).from(organizations).where(eq(organizations.id, orgId));
    if (!org || org.deletedAt || supportState(access) !== "open") return "over" as const;
    return { orgId, orgName: org.name, clerkOrgId: org.clerkOrgId, memberId: await supportMember(tx, orgId), accessId, staff: admin.email, until: new Date(Math.min(Number(expires), access!.expiresAt!.getTime())) };
  });
}
