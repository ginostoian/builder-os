/** Telling people about feedback: us when something arrives, and them when we answer or finish it. */
import "server-only";
import { FEEDBACK_KIND_LABEL, feedbackStatusLabel, type FeedbackStatus } from "@/core/feedback";
import { can } from "@/core/roles";
import { FEEDBACK_STATUS_FOR } from "@/core/roadmap";
import { withPlatform, withTenant } from "@/db";
import { getFeedback, platformFeedback, setFeedbackStatus } from "@/db/feedback";
import { notify } from "@/db/notifications";
import { claimAnnouncement, getItem, votersOf } from "@/db/roadmap";
import { emailConfigured, sendEmail } from "./email";
import { appOrigin } from "./origin";

const US = { name: "Builder OS", brandColour: null };

/** The owner admins (PLATFORM_ADMIN_EMAILS). */
export const ownerEmails = () => (process.env.PLATFORM_ADMIN_EMAILS ?? "").split(",").map((e) => e.trim()).filter(Boolean);

/** Something new, or a reply to us. Never stops it being saved. */
export async function emailOwners(orgId: string, id: string, reply?: string): Promise<void> {
  if (!emailConfigured()) return;
  try {
    const [f, origin] = await Promise.all([withTenant(orgId, (tx) => getFeedback(tx, orgId, id)), appOrigin()]);
    if (!f) return;
    const what = FEEDBACK_KIND_LABEL[f.kind];
    for (const to of ownerEmails())
      await sendEmail({
        to,
        subject: `${reply ? `Reply: ` : ""}${what}: ${f.title}`,
        content: {
          company: US,
          preheader: (reply ?? f.body).slice(0, 120),
          heading: f.title,
          paragraphs: [reply ?? f.body],
          details: [["From", f.person], ...(f.page ? ([["Page", f.page]] as [string, string][]) : [])],
          button: { label: "Open it", href: `${origin}/admin/feedback/${orgId}/${id}` },
        },
      });
  } catch (error) {
    console.error("Couldn't email the owner admins about feedback", error);
  }
}

export type Update = { reply?: string; status?: FeedbackStatus; done?: { title: string; summary: string; link: string | null } };

/** A bell alert and an email to whoever sent it. */
export async function tellSender(orgId: string, id: string, u: Update): Promise<void> {
  const f = await withTenant(orgId, async (tx) => {
    const found = await getFeedback(tx, orgId, id);
    if (!found) return null;
    const base = can(found.role, "app.office") ? "/app/feedback" : "/m/feedback";
    const label = feedbackStatusLabel(found.kind, u.status ?? found.status);
    const title = u.done ? `It's done: ${found.title}` : u.reply ? `Builder OS replied: ${found.title}` : `${label}: ${found.title}`;
    await notify(tx, orgId, [found.memberId], { kind: "feedback", title, body: u.reply ?? u.done?.title ?? null, href: `${base}/${id}` });
    return { ...found, base, label };
  });
  if (!f?.email || !emailConfigured()) return;
  try {
    const origin = await appOrigin();
    const intro = f.kind === "bug" ? "the problem you told us about" : "the feature you asked for";
    await sendEmail({
      to: f.email,
      subject: u.done || u.status === "done" ? `It's done: ${f.title}` : u.reply ? `Re: ${f.title}` : `${f.label}: ${f.title}`,
      content: {
        company: US,
        preheader: u.reply?.slice(0, 120) ?? `An update on ${intro}.`,
        heading: u.done ? "It's done" : u.reply ? "We've replied" : f.label,
        paragraphs: [
          `Hi ${f.person.split(" ")[0]}, here's an update on ${intro}.`,
          ...(u.reply ? [u.reply] : []),
          ...(u.done ? [`${u.done.title}.${u.done.summary ? ` ${u.done.summary}` : ""}`, "Thank you for telling us. It helped us decide what to do next."] : []),
        ],
        details: [
          ["About", f.title],
          ["Status", f.label],
        ],
        button: { label: "See it in Builder OS", href: `${origin}${f.base}/${id}` },
        footer: "To reply, open it in Builder OS.",
      },
    });
  } catch (error) {
    console.error("Couldn't email someone about their feedback", error);
  }
}

/**
 * After a roadmap item is saved: requests linked to it take its status, and once it's published and done,
 * everyone who asked for it or voted for it is told, once.
 */
export async function followRoadmapItem(itemId: string): Promise<void> {
  const { item, linked, announce, voters } = await withPlatform(async (tx) => {
    const item = await getItem(tx, itemId);
    if (!item?.published) return { item: null, linked: [], announce: false, voters: [] };
    const announce = await claimAnnouncement(tx, itemId);
    return { item, announce, linked: (await platformFeedback(tx)).filter((f) => f.roadmapItemId === itemId && f.status !== "declined"), voters: announce ? await votersOf(tx, itemId) : [] };
  });
  if (!item) return;
  const status = FEEDBACK_STATUS_FOR[item.status];
  const done = item.status === "done" ? { title: item.title, summary: item.summary, link: item.link } : undefined;
  for (const f of linked) {
    const changed = await withTenant(f.orgId, (tx) => setFeedbackStatus(tx, f.orgId, f.id, status));
    if (done ? announce : changed) await tellSender(f.orgId, f.id, { status, done });
  }
  if (!announce) return;
  for (const v of voters) await withTenant(v.orgId, (tx) => notify(tx, v.orgId, [v.memberId], { kind: "roadmap", title: `You voted for it, and it's done: ${item.title}`, body: null, href: "/app/roadmap#new" }));
}
