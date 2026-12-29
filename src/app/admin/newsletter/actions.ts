"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { platformAccess, requirePlatformAdmin } from "@/auth/platform-admin";
import { newsletterInput, newsletterProblems, renderNewsletter } from "@/core/newsletter";
import { ukToday } from "@/core/payment-plan";
import { id as uuid } from "@/core/schemas";
import { londonToUtc } from "@/core/surveys";
import { withPlatform } from "@/db";
import { createNewsletter, deleteNewsletter, getNewsletter, saveNewsletter } from "@/db/newsletters";
import { LEGAL } from "@/lib/content/legal";
import type { SaveResult } from "@/components/app/use-autosave";
import { marketingSender, sendEmail } from "@/server/email";
import { cancelNewsletter, dropBroadcast, sendNewsletter, settleNewsletter, type SendResult } from "@/server/newsletter";
import { appOrigin } from "@/server/origin";

/** Writing and sending the newsletter. Every action checks who's asking. */

export type NewsResult = { ok: true; message?: string } | { ok: false; message: string };
const NOT_ALLOWED = { ok: false as const, message: "Not allowed. Reload the page and enter your code." };
const GONE = { ok: false as const, message: "This newsletter has been removed." };
/** Furthest ahead one can be scheduled. */
const MAX_DAYS = 30;

export async function newNewsletterAction(form: FormData): Promise<void> {
  await requirePlatformAdmin();
  const copy = uuid.safeParse(form.get("copy"));
  const newId = await withPlatform(async (tx) => {
    const from = copy.success ? await getNewsletter(tx, copy.data) : null;
    return createNewsletter(tx, from ?? undefined);
  });
  revalidatePath("/admin/newsletter");
  redirect(`/admin/newsletter/${newId}`);
}

export async function saveNewsletterAction(id: string, revision: number, input: unknown): Promise<SaveResult> {
  if (!(await platformAccess()).ok) return NOT_ALLOWED;
  const parsed = newsletterInput.safeParse(input);
  if (!uuid.safeParse(id).success || !Number.isInteger(revision)) return GONE;
  if (!parsed.success) return { ok: false, message: parsed.error.issues[0]?.message ?? "Check what you've typed." };
  const saved = await withPlatform((tx) => saveNewsletter(tx, id, revision, parsed.data));
  if (saved === null) return { ok: false, conflict: true, message: "This was changed or sent in another tab. Copy anything you need, then reload the page." };
  revalidatePath("/admin/newsletter");
  return { ok: true, revision: saved };
}

export async function deleteNewsletterAction(id: string): Promise<NewsResult> {
  if (!(await platformAccess()).ok) return NOT_ALLOWED;
  if (!uuid.safeParse(id).success) return GONE;
  const was = await withPlatform((tx) => deleteNewsletter(tx, id));
  if (!was) return { ok: false, message: "Only a draft can be deleted. Reload the page." };
  await dropBroadcast(was);
  revalidatePath("/admin/newsletter");
  return { ok: true };
}

/** One copy to whoever is signed in, from the marketing address. */
export async function testNewsletterAction(id: string): Promise<NewsResult> {
  const me = await platformAccess();
  if (!me.ok) return NOT_ALLOWED;
  const n = uuid.safeParse(id).success ? await withPlatform((tx) => getNewsletter(tx, id)) : null;
  if (!n) return GONE;
  const problems = newsletterProblems(n);
  if (problems.length) return { ok: false, message: problems[0]! };
  if (!marketingSender().from) return { ok: false, message: "Email isn't set up yet." };
  const mail = renderNewsletter(n, { greeting: `Hi ${me.name.split(" ")[0]},`, unsubscribe: `${await appOrigin()}/unsubscribe/this-is-a-test` });
  const sent = await sendEmail({ marketing: true, to: me.email, replyTo: LEGAL.supportEmail, subject: `Test: ${mail.subject}`, fromName: "Builder OS", rendered: mail });
  return sent.ok ? { ok: true, message: `Sent to ${me.email}.` } : { ok: false, message: "The test couldn't be sent. Check the setup on the Newsletter page." };
}

const when = z.object({ day: z.iso.date(), time: z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/) });

/** Send to everyone on the list, now or at a UK day and time. `more`: call again, it's still copying the list. */
export async function sendNewsletterAction(id: string, revision: number, at: { day: string; time: string } | null): Promise<SendResult> {
  if (!(await platformAccess()).ok) return NOT_ALLOWED;
  const n = uuid.safeParse(id).success ? await withPlatform((tx) => getNewsletter(tx, id)) : null;
  if (!n) return GONE;
  const problems = newsletterProblems(n);
  if (problems.length) return { ok: false, message: problems[0]! };
  let date: Date | null = null;
  if (at) {
    const parsed = when.safeParse(at);
    if (!parsed.success) return { ok: false, message: "Pick a day and a time." };
    const [h, m] = parsed.data.time.split(":").map(Number);
    date = londonToUtc(parsed.data.day, h! * 60 + m!);
    const ahead = date.getTime() - Date.now();
    if (ahead < 5 * 60_000) return { ok: false, message: `Pick a time at least five minutes from now${parsed.data.day < ukToday() ? ", not in the past" : ""}.` };
    if (ahead > MAX_DAYS * 86_400_000) return { ok: false, message: `Pick a day in the next ${MAX_DAYS} days.` };
  }
  const result = await sendNewsletter(id, revision, date);
  if (!result.ok || result.more === undefined) revalidatePath("/admin/newsletter", "layout");
  return result;
}

export async function settleNewsletterAction(id: string): Promise<NewsResult> {
  if (!(await platformAccess()).ok) return NOT_ALLOWED;
  if (!uuid.safeParse(id).success) return GONE;
  const result = await settleNewsletter(id);
  revalidatePath("/admin/newsletter", "layout");
  return result;
}

export async function cancelNewsletterAction(id: string): Promise<NewsResult> {
  if (!(await platformAccess()).ok) return NOT_ALLOWED;
  if (!uuid.safeParse(id).success) return GONE;
  const result = await cancelNewsletter(id);
  revalidatePath("/admin/newsletter", "layout");
  return result;
}
