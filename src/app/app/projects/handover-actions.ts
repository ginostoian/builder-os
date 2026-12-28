"use server";

import { revalidatePath } from "next/cache";
import { getActionSession, withSession, type Session } from "@/auth/session";
import { handoverRequestInput, snagInput, type SnagStatus, SNAG_STATUSES } from "@/core/handover";
import { can } from "@/core/roles";
import { id } from "@/core/schemas";
import { HandoverError, addSnag, addSnagPhoto, assignSnag, deleteSnag, requestHandover, setSnagStatus, withdrawHandover, type HandoverErrorReason } from "@/db/handover";
import { ensurePortalToken } from "@/db/sending";
import { hasFeature, planBlock } from "@/server/plan";
import { emailHandover } from "@/server/handover-mail";
import { appOrigin, portalHandoverUrl } from "@/server/origin";
import { storePhoto } from "@/server/photos";
import { deleteObject } from "@/server/storage";

export type SnagActionResult = { ok: true; id?: string; note?: string } | { ok: false; message: string };

const MESSAGES: Record<HandoverErrorReason, string> = {
  not_found: "This was removed or changed somewhere else. Reload to see the latest.",
  unknown_worker: "Choose someone on your team.",
  too_many: "This job has as many snags as it can take.",
  too_many_photos: "That snag has as many photos as it can take.",
  already_asked: "The client has already been asked to sign this job off.",
  signed: "The client has already signed this job off.",
  changed: "The list has changed. Reload to see the latest.",
};

async function change(projectId: unknown, fn: (s: Session, projectId: string) => Promise<{ id?: string; note?: string } | void>): Promise<SnagActionResult> {
  const session = await getActionSession();
  if (!can(session.role, "projects.edit")) return { ok: false, message: "Your role can't change projects." };
  if (!(await hasFeature("projects"))) return { ok: false, message: (await planBlock("projects")) ?? "Your plan doesn't include projects." };
  const pid = id.safeParse(projectId);
  if (!pid.success) return { ok: false, message: MESSAGES.not_found };
  try {
    const r = await fn(session, pid.data);
    revalidatePath(`/app/projects/${pid.data}`);
    return { ok: true, ...r };
  } catch (error) {
    if (error instanceof HandoverError) return { ok: false, message: MESSAGES[error.reason] };
    throw error;
  }
}

export async function addSnagAction(input: unknown): Promise<SnagActionResult> {
  const p = snagInput.safeParse(input);
  if (!p.success) return { ok: false, message: "Say what needs putting right (up to 300 characters)." };
  return change(p.data.projectId, async (s) => ({ id: await withSession(s, (tx) => addSnag(tx, s.orgId, p.data, s.memberId)) }));
}

export async function setSnagStatusAction(projectId: string, snagId: string, status: SnagStatus): Promise<SnagActionResult> {
  if (!id.safeParse(snagId).success || !SNAG_STATUSES.includes(status)) return { ok: false, message: MESSAGES.not_found };
  return change(projectId, (s, pid) => withSession(s, (tx) => setSnagStatus(tx, s.orgId, pid, snagId, status, s.memberId)));
}

export async function assignSnagAction(projectId: string, snagId: string, workerId: string | null): Promise<SnagActionResult> {
  if (!id.safeParse(snagId).success || (workerId !== null && !id.safeParse(workerId).success)) return { ok: false, message: MESSAGES.not_found };
  return change(projectId, (s, pid) => withSession(s, (tx) => assignSnag(tx, s.orgId, pid, snagId, workerId)));
}

export async function deleteSnagAction(projectId: string, snagId: string): Promise<SnagActionResult> {
  if (!id.safeParse(snagId).success) return { ok: false, message: MESSAGES.not_found };
  let keys: string[] = [];
  const r = await change(projectId, async (s, pid) => {
    keys = await withSession(s, (tx) => deleteSnag(tx, s.orgId, pid, snagId));
  });
  if (r.ok) for (const key of keys) await deleteObject(key);
  return r;
}

export async function uploadSnagPhotoAction(form: FormData): Promise<SnagActionResult> {
  const snagId = id.safeParse(form.get("snagId"));
  if (!snagId.success) return { ok: false, message: MESSAGES.not_found };
  let problem: string | undefined;
  const r = await change(form.get("projectId"), async (s, pid) => {
    const stored = await storePhoto(s.orgId, form.get("photo"));
    if (!stored.ok) return void (problem = stored.message);
    try {
      await withSession(s, (tx) => addSnagPhoto(tx, s.orgId, pid, snagId.data, { key: stored.key, after: form.get("after") === "1" }));
    } catch (error) {
      await deleteObject(stored.key);
      throw error;
    }
  });
  return problem ? { ok: false, message: problem } : r;
}

/** Ask the client to look over the finished job and sign it off, by email if we can. */
export async function requestHandoverAction(input: unknown): Promise<SnagActionResult> {
  const p = handoverRequestInput.safeParse(input);
  if (!p.success) return { ok: false, message: "Keep the message under 2,000 characters." };
  return change(p.data.projectId, async (s, pid) => {
    const { id: handoverId, token } = await withSession(s, async (tx) => {
      const h = await requestHandover(tx, s.orgId, pid, p.data.note, s.memberId);
      return { id: h.id, token: await ensurePortalToken(tx, s.orgId, h.clientId) };
    });
    if (!p.data.email) return { id: handoverId };
    const sent = await emailHandover(s, handoverId, token);
    return { id: handoverId, note: sent.ok ? undefined : sent.message };
  });
}

/** The client's sign-off link, to copy or send by WhatsApp. */
export async function handoverLinkAction(projectId: string, handoverId: string, clientId: string): Promise<{ ok: true; url: string } | { ok: false; message: string }> {
  const session = await getActionSession();
  if (!can(session.role, "projects.edit") || ![projectId, handoverId, clientId].every((x) => id.safeParse(x).success)) return { ok: false, message: MESSAGES.not_found };
  const token = await withSession(session, (tx) => ensurePortalToken(tx, session.orgId, clientId));
  return { ok: true, url: portalHandoverUrl(await appOrigin(), token, handoverId) };
}

export async function withdrawHandoverAction(projectId: string): Promise<SnagActionResult> {
  return change(projectId, (s, pid) => withSession(s, (tx) => withdrawHandover(tx, s.orgId, pid)));
}
