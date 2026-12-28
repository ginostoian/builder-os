"use server";

import { revalidatePath } from "next/cache";
import { headers } from "next/headers";
import { MAX_FEEDBACK_FILES, browserName, feedbackInput, feedbackReply, type FeedbackFile } from "@/core/feedback";
import { MAX_PHOTO_BYTES, orgFileKey, sniffImage } from "@/core/files";
import { can } from "@/core/roles";
import { id } from "@/core/schemas";
import { addFeedbackMessage, createFeedback, getFeedback, setFeedbackStatus } from "@/db/feedback";
import { sawNews, setVote } from "@/db/roadmap";
import { getActionSession, withSession } from "@/auth/session";
import { emailOwners } from "@/server/feedback";
import { allow } from "@/server/rate-limit";
import { deleteObject, putObject, randomName, storageConfigured } from "@/server/storage";

/** Bug reports, feature requests and roadmap votes, from the office app and the site app alike. */

export type FeedbackResult = { ok: true; id: string } | { ok: false; message: string };
const refresh = () => {
  revalidatePath("/app/feedback", "layout");
  revalidatePath("/m/feedback", "layout");
  revalidatePath("/admin/feedback", "layout");
};

export async function sendFeedbackAction(form: FormData): Promise<FeedbackResult> {
  const s = await getActionSession();
  const text = (k: string) => (typeof form.get(k) === "string" ? (form.get(k) as string) : null);
  const p = feedbackInput.safeParse({ kind: text("kind"), title: text("title"), body: text("body"), page: text("page"), screen: text("screen") });
  if (!p.success) return { ok: false, message: p.error.issues[0]?.path[0] === "title" ? "Give it a short title." : "Tell us a little more, in up to 2,000 characters." };
  if (!(await allow({ bucket: "feedback", subject: s.memberId, max: 20, windowSeconds: 3_600 }))) return { ok: false, message: "That's a lot in one hour. Please send the rest a bit later." };

  const pictures = form.getAll("files").filter((f): f is File => f instanceof File && f.size > 0);
  if (pictures.length > MAX_FEEDBACK_FILES) return { ok: false, message: `Add up to ${MAX_FEEDBACK_FILES} pictures.` };
  const files: FeedbackFile[] = [];
  const undo = () => Promise.all(files.map((f) => deleteObject(f.key)));
  for (const f of pictures) {
    const bytes = new Uint8Array(await f.arrayBuffer());
    const type = f.size <= MAX_PHOTO_BYTES ? sniffImage(bytes) : null;
    const key = type && orgFileKey(s.orgId, "feedback", randomName(), type.ext);
    const stored = key && storageConfigured() ? await putObject(key, bytes, type.mime) : null;
    if (!stored?.ok) {
      await undo();
      return { ok: false, message: type ? "Your pictures couldn't be saved. Try again, or send it without them." : "Use JPEG, PNG or WebP pictures." };
    }
    files.push({ key: key! });
  }
  const { kind, title, body, page, screen } = p.data;
  const version = process.env.VERCEL_GIT_COMMIT_SHA?.slice(0, 7);
  const device = [browserName((await headers()).get("user-agent")), screen, version && `version ${version}`].filter(Boolean).join(", ").slice(0, 200) || null;
  let made: string;
  try {
    made = await withSession(s, (tx) => createFeedback(tx, s.orgId, s.memberId, { kind, title, body, page, device, files }));
  } catch (error) {
    await undo();
    throw error;
  }
  await emailOwners(s.orgId, made);
  refresh();
  return { ok: true, id: made };
}

/** Add to a report: whoever sent it, or one of the company's Admins. Opens it again if it was closed. */
export async function replyFeedbackAction(feedbackId: string, body: string): Promise<FeedbackResult> {
  const s = await getActionSession();
  const text = feedbackReply.safeParse(body);
  if (!id.safeParse(feedbackId).success) return { ok: false, message: "This was removed." };
  if (!text.success) return { ok: false, message: "Write a message first." };
  if (!(await allow({ bucket: "feedback", subject: s.memberId, max: 20, windowSeconds: 3_600 }))) return { ok: false, message: "That's a lot in one hour. Please send the rest a bit later." };
  const ok = await withSession(s, async (tx) => {
    const f = await getFeedback(tx, s.orgId, feedbackId);
    if (!f || (f.memberId !== s.memberId && !can(s.role, "settings.manage"))) return false;
    await addFeedbackMessage(tx, s.orgId, feedbackId, { fromUs: false, author: s.memberName, body: text.data });
    if (f.status === "done" || f.status === "declined") await setFeedbackStatus(tx, s.orgId, feedbackId, "looking");
    return true;
  });
  if (!ok) return { ok: false, message: "This was removed." };
  await emailOwners(s.orgId, feedbackId, text.data);
  refresh();
  return { ok: true, id: feedbackId };
}

export async function voteAction(itemId: string, on: boolean): Promise<{ ok: boolean }> {
  const s = await getActionSession();
  if (!id.safeParse(itemId).success) return { ok: false };
  const ok = await withSession(s, (tx) => setVote(tx, s.orgId, s.memberId, itemId, on === true));
  revalidatePath("/app/roadmap");
  return { ok };
}

/** They've opened "What's new", so its dot goes. */
export async function sawNewsAction(): Promise<void> {
  const s = await getActionSession();
  await withSession(s, (tx) => sawNews(tx, s.orgId, s.memberId));
}
