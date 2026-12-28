/** What the feedback pages show, for the office app and the site app. */
import "server-only";
import { notFound } from "next/navigation";
import { feedbackInput, type FeedbackKind } from "@/core/feedback";
import { can } from "@/core/roles";
import { id as uuid } from "@/core/schemas";
import { getFeedback, listFeedback } from "@/db/feedback";
import { getSession, withSession } from "@/auth/session";
import { privateUrl } from "./storage";

export type FeedbackParams = Promise<{ kind?: string; from?: string }>;

export async function feedbackHome(params: FeedbackParams): Promise<{ rows: Awaited<ReturnType<typeof listFeedback>>; everyone: boolean; kind: FeedbackKind; from: string | null; support: boolean }> {
  const s = await getSession();
  const { kind, from } = await params;
  const everyone = can(s.role, "settings.manage");
  const page = feedbackInput.shape.page.safeParse(from ?? null);
  return { rows: await withSession(s, (tx) => listFeedback(tx, s.orgId, everyone ? null : s.memberId)), everyone, kind: kind === "idea" ? "idea" : "bug", from: page.success ? page.data : null, support: Boolean(s.support) };
}

/** One report: whoever sent it, or one of the company's Admins. */
export async function feedbackThread(id: string) {
  const s = await getSession();
  const f = uuid.safeParse(id).success ? await withSession(s, (tx) => getFeedback(tx, s.orgId, id)) : null;
  if (!f || (f.memberId !== s.memberId && !can(s.role, "settings.manage"))) notFound();
  return { ...f, files: f.files.map((x) => ({ url: privateUrl(x.key) })) };
}
