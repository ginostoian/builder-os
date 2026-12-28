/** Letting Builder OS support into a company: asking, allowing, stopping, and the record of what was done. */
import "server-only";
import { and, desc, eq, gt, isNull, sql } from "drizzle-orm";
import { SUPPORT_DAYS, SUPPORT_NAME, SUPPORT_USER_ID, supportState, type SupportAccess } from "@/core/support-access";
import type { Tx } from "./index";
import { members, supportAccess, supportLog } from "./schema";

const fields = { id: supportAccess.id, requestedAt: supportAccess.requestedAt, reason: supportAccess.reason, grantedAt: supportAccess.grantedAt, expiresAt: supportAccess.expiresAt, endedAt: supportAccess.endedAt };

export async function latestAccess(tx: Tx, orgId: string): Promise<SupportAccess | null> {
  const [row] = await tx.select(fields).from(supportAccess).where(eq(supportAccess.orgId, orgId)).orderBy(desc(supportAccess.createdAt)).limit(1);
  return row ?? null;
}

export async function accessById(tx: Tx, orgId: string, id: string): Promise<SupportAccess | null> {
  const [row] = await tx.select(fields).from(supportAccess).where(and(eq(supportAccess.orgId, orgId), eq(supportAccess.id, id)));
  return row ?? null;
}

/** One change at a time for a company, so two clicks can't leave two open rows. */
const lock = (tx: Tx, orgId: string) => tx.execute(sql`select pg_advisory_xact_lock(hashtext('support_access'), hashtext(${orgId}))`);

/** Ask to come in. False if we've already asked, or are already allowed. */
export async function askForAccess(tx: Tx, orgId: string, by: string, reason: string | null): Promise<boolean> {
  await lock(tx, orgId);
  if (supportState(await latestAccess(tx, orgId)) !== "none") return false;
  await tx.insert(supportAccess).values({ orgId, requestedAt: new Date(), requestedBy: by, reason });
  return true;
}

/** Let support in for a week from now. */
export async function allowAccess(tx: Tx, orgId: string, memberId: string): Promise<void> {
  await lock(tx, orgId);
  const now = new Date();
  const granted = { grantedAt: now, grantedBy: memberId, expiresAt: new Date(now.getTime() + SUPPORT_DAYS * 86_400_000) };
  const latest = await latestAccess(tx, orgId);
  const state = supportState(latest);
  if (state === "asked") await tx.update(supportAccess).set(granted).where(and(eq(supportAccess.orgId, orgId), eq(supportAccess.id, latest!.id)));
  else if (state === "none") await tx.insert(supportAccess).values({ orgId, ...granted });
}

/** Stop it, or turn a request down. Takes effect on support's next click. */
export async function endAccess(tx: Tx, orgId: string): Promise<void> {
  await lock(tx, orgId);
  await tx.update(supportAccess).set({ endedAt: new Date() }).where(and(eq(supportAccess.orgId, orgId), isNull(supportAccess.endedAt)));
}

/** The person support's work is recorded under. Never active: not a login, not on any list, not a seat. */
export async function supportMember(tx: Tx, orgId: string): Promise<string> {
  const find = () => tx.select({ id: members.id }).from(members).where(and(eq(members.orgId, orgId), eq(members.clerkUserId, SUPPORT_USER_ID)));
  const [have] = await find();
  if (have) return have.id;
  await tx.insert(members).values({ orgId, clerkUserId: SUPPORT_USER_ID, role: "admin", name: SUPPORT_NAME, active: false }).onConflictDoNothing();
  return (await find())[0].id;
}

/** Note something support did. The same thing within the hour (an autosave, say) adds to one line. */
export async function logSupport(tx: Tx, orgId: string, accessId: string, staff: string, note: string): Promise<void> {
  const same = await tx
    .select({ id: supportLog.id })
    .from(supportLog)
    .where(and(eq(supportLog.orgId, orgId), eq(supportLog.accessId, accessId), eq(supportLog.staff, staff), eq(supportLog.note, note), gt(supportLog.lastAt, new Date(Date.now() - 3_600_000))))
    .orderBy(desc(supportLog.lastAt))
    .limit(1);
  if (same[0]) await tx.update(supportLog).set({ times: sql`${supportLog.times} + 1`, lastAt: new Date() }).where(and(eq(supportLog.orgId, orgId), eq(supportLog.id, same[0].id)));
  else await tx.insert(supportLog).values({ orgId, accessId, staff, note });
}

export const supportHistory = (tx: Tx, orgId: string) =>
  tx.select({ id: supportLog.id, note: supportLog.note, times: supportLog.times, at: supportLog.at }).from(supportLog).where(eq(supportLog.orgId, orgId)).orderBy(desc(supportLog.at)).limit(200);

/** Companies we can go into, or have asked (`withPlatform`). */
export async function platformSupportAccess(tx: Tx): Promise<{ orgId: string; company: string; open: boolean; expiresAt: Date | null }[]> {
  const rows = await tx.execute<{ org_id: string; company: string; granted_at: string | null; expires_at: string | null }>(sql`select * from app_platform_support_access()`);
  return rows.map((r) => ({ orgId: r.org_id, company: r.company, open: r.granted_at !== null, expiresAt: r.expires_at ? new Date(r.expires_at) : null }));
}
