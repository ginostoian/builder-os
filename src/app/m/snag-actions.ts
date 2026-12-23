"use server";

import { revalidatePath } from "next/cache";
import { withSession } from "@/auth/session";
import { SNAG_STATUSES, snagInput, type SnagStatus } from "@/core/handover";
import { id } from "@/core/schemas";
import { HandoverError, addSnag, addSnagPhoto, setSnagStatus } from "@/db/handover";
import { SiteError, isMyJob } from "@/db/site";
import type { Tx } from "@/db";
import { storePhoto } from "@/server/photos";
import { SITE_MESSAGES, siteMe, type SiteMe } from "@/server/site-me";
import { deleteObject } from "@/server/storage";
import type { SiteActionResult } from "./actions";

/** Snags from the phone, on jobs I'm on. */
async function onMyJob(projectId: unknown, fn: (tx: Tx, m: SiteMe, projectId: string) => Promise<string | void>): Promise<SiteActionResult> {
  const pid = id.safeParse(projectId);
  if (!pid.success) return { ok: false, message: SITE_MESSAGES.not_found };
  const m = await siteMe();
  if ("ok" in m) return m;
  try {
    const result = await withSession(m.session, async (tx) => {
      if (!(await isMyJob(tx, m.session.orgId, m, pid.data))) throw new SiteError("not_yours");
      return fn(tx, m, pid.data);
    });
    revalidatePath("/m", "layout");
    revalidatePath(`/app/projects/${pid.data}`);
    return { ok: true, id: result || undefined };
  } catch (error) {
    if (error instanceof SiteError) return { ok: false, message: SITE_MESSAGES[error.reason] };
    if (error instanceof HandoverError) return { ok: false, message: error.reason === "too_many_photos" ? "That snag has as many photos as it can take." : error.reason === "too_many" ? "This job has as many snags as it can take." : SITE_MESSAGES.not_found };
    throw error;
  }
}

export async function addSiteSnagAction(projectId: string, input: { title: string; location?: string }): Promise<SiteActionResult> {
  const p = snagInput.safeParse({ projectId, title: String(input?.title ?? "").trim(), location: input?.location?.trim() || undefined });
  if (!p.success) return { ok: false, message: "Say what needs putting right." };
  return onMyJob(projectId, (tx, m) => addSnag(tx, m.session.orgId, p.data, m.memberId));
}

export async function setSiteSnagStatusAction(projectId: string, snagId: string, status: SnagStatus): Promise<SiteActionResult> {
  if (!id.safeParse(snagId).success || !SNAG_STATUSES.includes(status)) return { ok: false, message: SITE_MESSAGES.not_found };
  return onMyJob(projectId, (tx, m, pid) => setSnagStatus(tx, m.session.orgId, pid, snagId, status, m.memberId));
}

export async function uploadSiteSnagPhotoAction(form: FormData): Promise<SiteActionResult> {
  const snagId = id.safeParse(form.get("snagId"));
  if (!snagId.success) return { ok: false, message: SITE_MESSAGES.not_found };
  // Check it's my job before storing anything.
  const allowed = await onMyJob(form.get("projectId"), async () => undefined);
  if (!allowed.ok) return allowed;
  const m = await siteMe();
  if ("ok" in m) return m;
  const stored = await storePhoto(m.session.orgId, form.get("photo"));
  if (!stored.ok) return stored;
  const r = await onMyJob(form.get("projectId"), (tx, me, pid) => addSnagPhoto(tx, me.session.orgId, pid, snagId.data, { key: stored.key, after: form.get("after") === "1" }));
  if (!r.ok) await deleteObject(stored.key);
  return r;
}
