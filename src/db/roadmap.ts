/** The roadmap and "What's new". Items are ours, written with `withPlatform`; votes belong to each company. */
import "server-only";
import { and, count, desc, eq, sql } from "drizzle-orm";
import type { RoadmapInput } from "@/core/roadmap";
import type { Tx } from "./index";
import { members, roadmapItems, roadmapVotes } from "./schema";

export type RoadmapItem = typeof roadmapItems.$inferSelect;

/** What anyone may see. */
export const publishedItems = (tx: Tx) =>
  tx.select().from(roadmapItems).where(eq(roadmapItems.published, true)).orderBy(sql`${roadmapItems.shippedOn} desc nulls last`, desc(roadmapItems.createdAt)).limit(500);

/** Everything, for the owner admin. */
export const allItems = (tx: Tx) => tx.select().from(roadmapItems).orderBy(sql`${roadmapItems.shippedOn} desc nulls last`, desc(roadmapItems.createdAt)).limit(1_000);

export async function getItem(tx: Tx, id: string): Promise<RoadmapItem | undefined> {
  const [row] = await tx.select().from(roadmapItems).where(eq(roadmapItems.id, id));
  return row;
}

/** Create (`id` null) or change an item. `shippedOn` only means something once it's done. */
export async function saveItem(tx: Tx, id: string | null, input: RoadmapInput): Promise<string | null> {
  const values = { ...input, shippedOn: input.status === "done" ? input.shippedOn : null };
  const [row] = id === null ? await tx.insert(roadmapItems).values(values).returning({ id: roadmapItems.id }) : await tx.update(roadmapItems).set(values).where(eq(roadmapItems.id, id)).returning({ id: roadmapItems.id });
  return row?.id ?? null;
}

export async function deleteItem(tx: Tx, id: string) {
  await tx.delete(roadmapItems).where(eq(roadmapItems.id, id));
}

/** Claim telling people it's finished. True the first time only. */
export async function claimAnnouncement(tx: Tx, id: string): Promise<boolean> {
  const rows = await tx
    .update(roadmapItems)
    .set({ announcedAt: new Date() })
    .where(and(eq(roadmapItems.id, id), eq(roadmapItems.status, "done"), eq(roadmapItems.published, true), sql`${roadmapItems.announcedAt} is null`))
    .returning({ id: roadmapItems.id });
  return rows.length > 0;
}

export async function voteCounts(tx: Tx): Promise<Map<string, number>> {
  const rows = await tx.execute<{ item_id: string; votes: number }>(sql`select item_id, votes from app_roadmap_votes()`);
  return new Map(rows.map((r) => [r.item_id, r.votes]));
}

export async function votersOf(tx: Tx, itemId: string): Promise<{ orgId: string; memberId: string }[]> {
  const rows = await tx.execute<{ org_id: string; member_id: string }>(sql`select org_id, member_id from app_platform_roadmap_voters(${itemId}::uuid)`);
  return rows.map((r) => ({ orgId: r.org_id, memberId: r.member_id }));
}

export async function myVotes(tx: Tx, orgId: string, memberId: string): Promise<string[]> {
  const rows = await tx.select({ id: roadmapVotes.itemId }).from(roadmapVotes).where(and(eq(roadmapVotes.orgId, orgId), eq(roadmapVotes.memberId, memberId)));
  return rows.map((r) => r.id);
}

/** Vote, or take a vote back. False if the item isn't open to votes. */
export async function setVote(tx: Tx, orgId: string, memberId: string, itemId: string, on: boolean): Promise<boolean> {
  const item = await getItem(tx, itemId);
  if (!item || !item.published || item.status === "done") return false;
  if (on) await tx.insert(roadmapVotes).values({ orgId, memberId, itemId }).onConflictDoNothing();
  else await tx.delete(roadmapVotes).where(and(eq(roadmapVotes.orgId, orgId), eq(roadmapVotes.memberId, memberId), eq(roadmapVotes.itemId, itemId)));
  return true;
}

/** How many finished things this person hasn't seen yet. Someone new isn't shown what came before them. */
export async function unseenNews(tx: Tx, orgId: string, memberId: string): Promise<number> {
  const [{ n }] = await tx
    .select({ n: count() })
    .from(roadmapItems)
    .innerJoin(members, and(eq(members.orgId, orgId), eq(members.id, memberId)))
    .where(and(eq(roadmapItems.published, true), eq(roadmapItems.status, "done"), sql`${roadmapItems.updatedAt} > coalesce(${members.whatsNewAt}, ${members.createdAt})`, sql`${roadmapItems.shippedOn} >= (coalesce(${members.whatsNewAt}, ${members.createdAt}))::date - 7`));
  return n;
}

export async function sawNews(tx: Tx, orgId: string, memberId: string) {
  await tx.update(members).set({ whatsNewAt: new Date() }).where(and(eq(members.orgId, orgId), eq(members.id, memberId)));
}
