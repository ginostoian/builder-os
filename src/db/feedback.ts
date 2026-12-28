/** Bug reports and feature requests. In a company's own tenant, except the lists for the owner admin. */
import "server-only";
import { and, asc, desc, eq, sql } from "drizzle-orm";
import type { FeedbackFile, FeedbackKind, FeedbackStatus } from "@/core/feedback";
import type { Tx } from "./index";
import { feedback, feedbackMessages, members } from "./schema";

export type NewFeedback = { kind: FeedbackKind; title: string; body: string; page: string | null; device: string | null; files: FeedbackFile[] };

export async function createFeedback(tx: Tx, orgId: string, memberId: string, input: NewFeedback): Promise<string> {
  const [row] = await tx.insert(feedback).values({ orgId, memberId, ...input }).returning({ id: feedback.id });
  return row.id;
}

/** My reports, or with `memberId` null the whole company's (for its Admins). */
export async function listFeedback(tx: Tx, orgId: string, memberId: string | null) {
  return tx
    .select({
      id: feedback.id,
      kind: feedback.kind,
      title: feedback.title,
      status: feedback.status,
      createdAt: feedback.createdAt,
      person: members.name,
      replies: sql<number>`(select count(*)::int from ${feedbackMessages} m where m.org_id = ${feedback.orgId} and m.feedback_id = ${feedback.id} and m.from_us)`,
    })
    .from(feedback)
    .innerJoin(members, and(eq(members.orgId, feedback.orgId), eq(members.id, feedback.memberId)))
    .where(and(eq(feedback.orgId, orgId), memberId ? eq(feedback.memberId, memberId) : undefined))
    .orderBy(desc(feedback.createdAt))
    .limit(200);
}

export async function getFeedback(tx: Tx, orgId: string, id: string) {
  const [row] = await tx
    .select({ f: feedback, person: members.name, email: members.email, role: members.role })
    .from(feedback)
    .innerJoin(members, and(eq(members.orgId, feedback.orgId), eq(members.id, feedback.memberId)))
    .where(and(eq(feedback.orgId, orgId), eq(feedback.id, id)));
  if (!row) return null;
  const messages = await tx
    .select({ id: feedbackMessages.id, fromUs: feedbackMessages.fromUs, author: feedbackMessages.author, body: feedbackMessages.body, createdAt: feedbackMessages.createdAt })
    .from(feedbackMessages)
    .where(and(eq(feedbackMessages.orgId, orgId), eq(feedbackMessages.feedbackId, id)))
    .orderBy(asc(feedbackMessages.createdAt))
    .limit(500);
  return { ...row.f, person: row.person, email: row.email, role: row.role, messages };
}

export async function addFeedbackMessage(tx: Tx, orgId: string, id: string, m: { fromUs: boolean; author: string; body: string }) {
  await tx.insert(feedbackMessages).values({ orgId, feedbackId: id, ...m });
}

/** True if it changed. */
export async function setFeedbackStatus(tx: Tx, orgId: string, id: string, status: FeedbackStatus): Promise<boolean> {
  const rows = await tx
    .update(feedback)
    .set({ status })
    .where(and(eq(feedback.orgId, orgId), eq(feedback.id, id), sql`${feedback.status} <> ${status}`))
    .returning({ id: feedback.id });
  return rows.length > 0;
}

export async function linkFeedback(tx: Tx, orgId: string, id: string, itemId: string | null) {
  await tx.update(feedback).set({ roadmapItemId: itemId }).where(and(eq(feedback.orgId, orgId), eq(feedback.id, id)));
}

export type FeedbackRow = {
  id: string;
  orgId: string;
  company: string;
  person: string;
  kind: FeedbackKind;
  title: string;
  status: FeedbackStatus;
  roadmapItemId: string | null;
  createdAt: Date;
  lastAt: Date;
  /** Open, and the last word is theirs. */
  waiting: boolean;
};

/** Every company's, for the owner admin (`withPlatform`). */
export async function platformFeedback(tx: Tx): Promise<FeedbackRow[]> {
  const rows = await tx.execute<Record<string, string | boolean | null>>(sql`select * from app_platform_feedback()`);
  return rows.map((r) => ({
    id: String(r.id),
    orgId: String(r.org_id),
    company: String(r.company),
    person: String(r.person),
    kind: r.kind as FeedbackKind,
    title: String(r.title),
    status: r.status as FeedbackStatus,
    roadmapItemId: (r.roadmap_item_id as string | null) ?? null,
    createdAt: new Date(String(r.created_at)),
    lastAt: new Date(String(r.last_at)),
    waiting: r.waiting === true,
  }));
}
