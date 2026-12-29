/** Newsletters, and who gets them. Ours, not any company's: use with `withPlatform`. */
import "server-only";
import { and, asc, desc, eq, inArray, isNotNull, isNull, sql } from "drizzle-orm";
import { EMPTY_NEWS, cleanNewsletter, type Newsletter } from "@/core/newsletter";
import type { Tx } from "./index";
import { marketingLeads, newsletters } from "./schema";

type Row = typeof newsletters.$inferSelect;
export type NewsletterRow = Omit<Row, "doc"> & Newsletter;
const read = (r: Row): NewsletterRow => ({ ...r, doc: cleanNewsletter(r.doc) ?? EMPTY_NEWS });

export const listNewsletters = async (tx: Tx): Promise<NewsletterRow[]> => (await tx.select().from(newsletters).orderBy(desc(newsletters.createdAt)).limit(200)).map(read);

export async function getNewsletter(tx: Tx, id: string): Promise<NewsletterRow | null> {
  const [row] = await tx.select().from(newsletters).where(eq(newsletters.id, id));
  return row ? read(row) : null;
}

export async function createNewsletter(tx: Tx, from?: Newsletter): Promise<string> {
  const [row] = await tx
    .insert(newsletters)
    .values(from ? { subject: from.subject, preview: from.preview, doc: from.doc, buttonLabel: from.buttonLabel, buttonUrl: from.buttonUrl } : { doc: EMPTY_NEWS })
    .returning({ id: newsletters.id });
  return row!.id;
}

/** Save a draft. Null if it's been changed elsewhere since, or has already gone. */
export async function saveNewsletter(tx: Tx, id: string, revision: number, n: Newsletter): Promise<number | null> {
  const [row] = await tx
    .update(newsletters)
    .set({ subject: n.subject, preview: n.preview, doc: n.doc, buttonLabel: n.buttonLabel, buttonUrl: n.buttonUrl, revision: revision + 1, updatedAt: new Date() })
    .where(and(eq(newsletters.id, id), eq(newsletters.revision, revision), eq(newsletters.status, "draft")))
    .returning({ revision: newsletters.revision });
  return row?.revision ?? null;
}

/** Only a draft: what's been sent stays as a record. */
export async function deleteNewsletter(tx: Tx, id: string): Promise<NewsletterRow | null> {
  const [row] = await tx
    .delete(newsletters)
    .where(and(eq(newsletters.id, id), eq(newsletters.status, "draft")))
    .returning();
  return row ? read(row) : null;
}

/** Take it for sending, exactly as it was when they pressed send. Null if someone else has, or it changed. */
export async function claimSend(tx: Tx, id: string, revision: number, now: Date): Promise<NewsletterRow | null> {
  const [row] = await tx
    .update(newsletters)
    .set({ status: "sending", sendingAt: now, updatedAt: now })
    .where(and(eq(newsletters.id, id), eq(newsletters.revision, revision), eq(newsletters.status, "draft")))
    .returning();
  return row ? read(row) : null;
}

/** Kept as soon as Resend gives us its id, so trying again uses the same one and nobody gets two. */
export async function rememberBroadcast(tx: Tx, id: string, broadcastId: string) {
  await tx.update(newsletters).set({ broadcastId }).where(eq(newsletters.id, id));
}

export async function markSent(tx: Tx, id: string, o: { scheduledFor: Date | null; recipients: number | null; now: Date }) {
  await tx
    .update(newsletters)
    .set({
      status: o.scheduledFor ? "scheduled" : "sent",
      scheduledFor: o.scheduledFor,
      sentAt: o.scheduledFor ? null : o.now,
      ...(o.recipients === null ? {} : { recipients: o.recipients }),
      sendingAt: null,
      updatedAt: o.now,
    })
    .where(eq(newsletters.id, id));
}

/** Sending didn't happen, or the schedule was called off: a draft again. */
export async function backToDraft(tx: Tx, id: string) {
  await tx
    .update(newsletters)
    .set({ status: "draft", sendingAt: null, scheduledFor: null, sentAt: null, recipients: null })
    .where(and(eq(newsletters.id, id), inArray(newsletters.status, ["sending", "scheduled"])));
}

/** Everyone who ticked the box, proved the address is theirs, and hasn't unsubscribed. */
export const newsletterList = (tx: Tx): Promise<{ email: string; firstName: string | null }[]> =>
  tx
    .select({ email: marketingLeads.email, firstName: marketingLeads.firstName })
    .from(marketingLeads)
    .where(and(isNotNull(marketingLeads.confirmedAt), isNotNull(marketingLeads.optedInAt), isNull(marketingLeads.unsubscribedAt)))
    .orderBy(asc(marketingLeads.createdAt));

/** People who unsubscribed through Resend's link: off everything of ours, the follow-up tips included. */
export async function stopEmailsFor(tx: Tx, emails: string[], now = new Date()): Promise<number> {
  if (!emails.length) return 0;
  const rows = await tx
    .update(marketingLeads)
    .set({ unsubscribedAt: now, nextEmailAt: null, updatedAt: now })
    .where(and(inArray(sql`lower(${marketingLeads.email})`, emails), isNull(marketingLeads.unsubscribedAt)))
    .returning({ id: marketingLeads.id });
  return rows.length;
}
