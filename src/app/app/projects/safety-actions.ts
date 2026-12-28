"use server";

import { revalidatePath } from "next/cache";
import { getActionSession, withSession, type Session } from "@/auth/session";
import { can } from "@/core/roles";
import { safetyCreateInput, safetySaveInput } from "@/core/safety";
import { id } from "@/core/schemas";
import { SafetyError, createSafetyDocument, deleteSafetyDocument, issueSafetyDocument, saveSafetyDocument, type SafetyErrorReason } from "@/db/safety";
import { hasFeature, planBlock } from "@/server/plan";

export type SafetyActionResult = { ok: true; id?: string } | { ok: false; message: string; details?: string[] };

const MESSAGES: Record<SafetyErrorReason, string> = {
  not_found: "This was removed somewhere else. Reload to see the latest.",
  not_ready: "Not ready to issue yet:",
  unchanged: "Nothing has changed since you last issued it.",
  issued: "This has been issued, so it's kept as a record.",
  superseded: "There's a newer version.",
  already_signed: "Already signed.",
  too_many: "This job has as many safety documents as it can take.",
};

async function change(fn: (s: Session) => Promise<string | void>): Promise<SafetyActionResult> {
  const session = await getActionSession();
  if (!can(session.role, "projects.edit")) return { ok: false, message: "Your role can't change projects." };
  if (!(await hasFeature("projects"))) return { ok: false, message: (await planBlock("projects")) ?? "Your plan doesn't include projects." };
  try {
    const result = await fn(session);
    revalidatePath("/app/projects", "layout");
    return { ok: true, id: result || undefined };
  } catch (error) {
    if (error instanceof SafetyError) return { ok: false, message: MESSAGES[error.reason], details: error.details };
    throw error;
  }
}

export async function createSafetyAction(input: unknown): Promise<SafetyActionResult> {
  const p = safetyCreateInput.safeParse(input);
  if (!p.success) return { ok: false, message: "Choose what kind of job it is." };
  return change((s) => withSession(s, (tx) => createSafetyDocument(tx, s.orgId, p.data, s.memberId)));
}

const badContent = { ok: false as const, message: "Check the document: every hazard needs a name, and very long sections need shortening." };

export async function saveSafetyAction(input: unknown): Promise<SafetyActionResult> {
  const p = safetySaveInput.safeParse(input);
  if (!p.success) return badContent;
  return change((s) => withSession(s, (tx) => saveSafetyDocument(tx, s.orgId, p.data.documentId, p.data.title, p.data.content)));
}

/** Save what's on screen, then issue it. The draft is kept even if it isn't ready. */
export async function issueSafetyAction(input: unknown): Promise<SafetyActionResult> {
  const saved = await saveSafetyAction(input);
  if (!saved.ok) return saved;
  const documentId = safetySaveInput.parse(input).documentId;
  return change(async (s) => (await withSession(s, (tx) => issueSafetyDocument(tx, s.orgId, documentId, { id: s.memberId, name: s.memberName }))).id);
}

export async function deleteSafetyAction(documentId: string): Promise<SafetyActionResult> {
  if (!id.safeParse(documentId).success) return { ok: false, message: MESSAGES.not_found };
  return change((s) => withSession(s, (tx) => deleteSafetyDocument(tx, s.orgId, documentId)));
}
