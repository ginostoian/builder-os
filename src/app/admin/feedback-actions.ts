"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { FEEDBACK_STATUSES, feedbackReply, type FeedbackStatus } from "@/core/feedback";
import { TEXT } from "@/core/limits";
import { ukToday } from "@/core/payment-plan";
import { FEEDBACK_STATUS_FOR, roadmapInput } from "@/core/roadmap";
import { starterLeft } from "@/core/roadmap-starter";
import { id, singleLine } from "@/core/schemas";
import { SUPPORT_DAYS, supportState } from "@/core/support-access";
import { withPlatform, withTenant } from "@/db";
import { addFeedbackMessage, getFeedback, linkFeedback, setFeedbackStatus } from "@/db/feedback";
import { members } from "@/db/schema";
import { membersWithRoles, notify } from "@/db/notifications";
import { allItems, deleteItem, getItem, saveItem } from "@/db/roadmap";
import { askForAccess, latestAccess, logSupport } from "@/db/support";
import { platformAccess } from "@/auth/platform-admin";
import { startSupport } from "@/auth/support-session";
import { and, eq, inArray } from "drizzle-orm";
import { followRoadmapItem, tellSender } from "@/server/feedback";
import { forgetRoadmap } from "@/server/roadmap";
import { emailConfigured, sendEmail } from "@/server/email";
import { appOrigin } from "@/server/origin";

/** The owner admin's side of feedback, the roadmap and support access. Every action checks who's asking. */

export type AdminResult = { ok: true; message?: string } | { ok: false; message: string };
const NOT_ALLOWED = { ok: false as const, message: "Not allowed. Reload the page and enter your code." };
const GONE = { ok: false as const, message: "This was removed." };
const refresh = () => revalidatePath("/admin", "layout");

export async function answerFeedbackAction(orgId: string, feedbackId: string, input: { reply?: string; status?: string }): Promise<AdminResult> {
  const me = await platformAccess();
  if (!me.ok) return NOT_ALLOWED;
  if (!id.safeParse(orgId).success || !id.safeParse(feedbackId).success) return GONE;
  const reply = input.reply?.trim() ? feedbackReply.safeParse(input.reply) : null;
  if (reply && !reply.success) return { ok: false, message: "Keep the reply under 2,000 characters." };
  const status = (FEEDBACK_STATUSES as readonly string[]).includes(input.status ?? "") ? (input.status as FeedbackStatus) : undefined;
  const done = await withTenant(orgId, async (tx) => {
    if (!(await getFeedback(tx, orgId, feedbackId))) return null;
    const changed = status ? await setFeedbackStatus(tx, orgId, feedbackId, status) : false;
    if (reply) await addFeedbackMessage(tx, orgId, feedbackId, { fromUs: true, author: me.name, body: reply.data });
    return { changed };
  });
  if (!done) return GONE;
  if (!reply && !done.changed) return { ok: false, message: "Write a reply or change the status first." };
  await tellSender(orgId, feedbackId, { reply: reply?.data, status });
  refresh();
  return { ok: true, message: "Sent. They've been told." };
}

/** Link a report to a roadmap item (or unlink it). It takes the item's status, if that's published. */
export async function linkFeedbackAction(orgId: string, feedbackId: string, itemId: string | null): Promise<AdminResult> {
  if (!(await platformAccess()).ok) return NOT_ALLOWED;
  if (!id.safeParse(orgId).success || !id.safeParse(feedbackId).success || (itemId !== null && !id.safeParse(itemId).success)) return GONE;
  const item = itemId ? await withPlatform((tx) => getItem(tx, itemId)) : null;
  if (itemId && !item) return GONE;
  const status = item?.published ? FEEDBACK_STATUS_FOR[item.status] : undefined;
  const changed = await withTenant(orgId, async (tx) => {
    await linkFeedback(tx, orgId, feedbackId, itemId);
    return status ? setFeedbackStatus(tx, orgId, feedbackId, status) : false;
  });
  if (changed) await tellSender(orgId, feedbackId, { status });
  refresh();
  return { ok: true };
}

/** Add or change a roadmap item. `from`: the request it came from, linked to it. */
export async function saveRoadmapAction(itemId: string | null, input: unknown, from?: { orgId: string; feedbackId: string }): Promise<AdminResult & { id?: string }> {
  if (!(await platformAccess()).ok) return NOT_ALLOWED;
  if (itemId !== null && !id.safeParse(itemId).success) return GONE;
  const p = roadmapInput.safeParse(input);
  if (!p.success) {
    const field = String(p.error.issues[0]?.path[0]);
    return { ok: false, message: ({ title: "Give it a title.", link: "Links must be a page on this site, such as /help/floor-plans.", shippedOn: "Say when it was finished." } as Record<string, string>)[field] ?? "Check what you've entered." };
  }
  if (p.data.shippedOn && p.data.shippedOn > ukToday()) return { ok: false, message: "The finish date can't be in the future." };
  const saved = await withPlatform((tx) => saveItem(tx, itemId, p.data));
  if (!saved) return GONE;
  if (from && id.safeParse(from.orgId).success && id.safeParse(from.feedbackId).success) await withTenant(from.orgId, (tx) => linkFeedback(tx, from.orgId, from.feedbackId, saved));
  forgetRoadmap();
  await followRoadmapItem(saved);
  refresh();
  return { ok: true, id: saved };
}

/** Publish the ready-written items with these titles. Any already on the roadmap are left alone. */
export async function publishSuggestionsAction(titles: string[]): Promise<AdminResult> {
  if (!(await platformAccess()).ok) return NOT_ALLOWED;
  if (!Array.isArray(titles)) return GONE;
  const added = await withPlatform(async (tx) => {
    const chosen = starterLeft((await allItems(tx)).map((i) => i.title)).filter((i) => titles.includes(i.title));
    const ids: string[] = [];
    for (const i of chosen) ids.push((await saveItem(tx, null, i))!);
    return ids;
  });
  forgetRoadmap();
  for (const itemId of added) await followRoadmapItem(itemId);
  refresh();
  return { ok: true, message: added.length ? `Published ${added.length}. They can take a minute to show on the website.` : "Those are already on the roadmap." };
}

export async function deleteRoadmapAction(itemId: string): Promise<AdminResult> {
  if (!(await platformAccess()).ok) return NOT_ALLOWED;
  if (!id.safeParse(itemId).success) return GONE;
  await withPlatform((tx) => deleteItem(tx, itemId));
  forgetRoadmap();
  refresh();
  return { ok: true };
}

// ── Helping a company ────────────────────────────────────────────────────────

/** Ask a company's Admins to let us in. */
export async function askForAccessAction(orgId: string, reason: string): Promise<AdminResult> {
  const me = await platformAccess();
  if (!me.ok) return NOT_ALLOWED;
  if (!id.safeParse(orgId).success) return GONE;
  const why = reason.trim() ? singleLine(TEXT.line).safeParse(reason) : null;
  if (why && !why.success) return { ok: false, message: "Keep the reason to one line." };
  const admins = await withTenant(orgId, async (tx) => {
    if (!(await askForAccess(tx, orgId, me.email, why?.data ?? null))) return null;
    const ids = await membersWithRoles(tx, orgId, ["admin"]);
    await notify(tx, orgId, ids, { kind: "support_access", title: "Builder OS support is asking to help in your account", body: why?.data ?? null, href: "/app/settings/support" });
    return ids.length ? tx.select({ name: members.name, email: members.email }).from(members).where(and(eq(members.orgId, orgId), inArray(members.id, ids))) : [];
  });
  refresh();
  if (!admins) return { ok: false, message: "You've already asked, or they've already said yes." };
  if (!emailConfigured()) return { ok: true, message: "Asked. They'll see it in the app; email isn't set up." };
  const origin = await appOrigin();
  for (const a of admins)
    if (a.email)
      await sendEmail({
        to: a.email,
        subject: "Can we help you in Builder OS?",
        content: {
          company: { name: "Builder OS", brandColour: null },
          preheader: "You choose whether to let us in, and you can stop it at any time.",
          heading: "Can we come in and help?",
          paragraphs: [
            `Hi ${a.name.split(" ")[0]}, we'd like to open your company in Builder OS to help you.${why ? ` ${why.data}` : ""}`,
            `It's up to you. If you say yes, it lasts ${SUPPORT_DAYS} days and you can stop it whenever you like. We can add and change things like clients, price lists and draft quotes. We can't send anything to your clients, sign, take money or delete anything, and you'll see a list of what we did.`,
            "We'll never ask for your password.",
          ],
          button: { label: "Choose yes or no", href: `${origin}/app/settings/support` },
          footer: "If you weren't expecting this, you can leave it. Nothing happens unless you allow it.",
        },
      });
  return { ok: true, message: "Asked. Their Admins have an email and an alert." };
}

/** Go into a company that has let us in. */
export async function openCompanyAction(orgId: string): Promise<AdminResult> {
  const me = await platformAccess();
  if (!me.ok) return NOT_ALLOWED;
  if (!id.safeParse(orgId).success) return GONE;
  const access = await withTenant(orgId, async (tx) => {
    const a = await latestAccess(tx, orgId);
    if (supportState(a) !== "open") return null;
    await logSupport(tx, orgId, a!.id, me.email, "Opened your company");
    return a!.id;
  });
  if (!access) {
    refresh();
    return { ok: false, message: "They haven't let us in, or it's run out. Ask them first." };
  }
  await startSupport(orgId, access);
  redirect("/app");
}
