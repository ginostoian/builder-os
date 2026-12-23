"use server";

import { revalidatePath } from "next/cache";
import { after } from "next/server";
import { clientSnagInput, handoverSignInput } from "@/core/handover";
import { id } from "@/core/schemas";
import { withTenant } from "@/db";
import { HandoverError, addClientSnag, signHandover } from "@/db/handover";
import { notifyHandover } from "@/server/handover-mail";
import { requestEvidence } from "@/server/origin";
import { requirePortal } from "@/server/portal-auth";
import { allow, perIp } from "@/server/rate-limit";
import type { PortalActionResult } from "./actions";

const BUSY = "That's a lot of requests in a short time. Please wait a few minutes and try again.";
const GONE = "This link no longer works, or you've been signed out. Reload the page.";

const message = (e: HandoverError) =>
  ({
    not_found: "This isn't available any more. Reload the page.",
    signed: "This job has already been signed off.",
    changed: "The list has changed since you opened this page. Reload it, check the list, then sign.",
    too_many: "That's a lot of items in a short time. Please try again in a while.",
    unknown_worker: GONE,
    too_many_photos: GONE,
    already_asked: GONE,
  })[e.reason];

/** The client adds something that isn't right yet. */
export async function addClientSnagAction(token: string, handoverId: string, input: unknown): Promise<PortalActionResult> {
  const p = clientSnagInput.safeParse(input);
  if (!p.success) return { ok: false, message: "Say what isn't right (up to 300 characters)." };
  if (!(await allow(await perIp("portal_snag_ip", 60, 3_600)))) return { ok: false, message: BUSY };
  const access = typeof token === "string" ? await requirePortal(token) : null;
  if (!access || !id.safeParse(handoverId).success) return { ok: false, message: GONE };
  try {
    const r = await withTenant(access.orgId, (tx) => addClientSnag(tx, access.orgId, access.clientId, handoverId, p.data));
    after(() => notifyHandover(access.orgId, r.projectId, { kind: "snag_added", title: `${r.clientName} added a snag at ${r.projectName}`, body: p.data.title }));
  } catch (error) {
    if (error instanceof HandoverError) return { ok: false, message: message(error) };
    throw error;
  }
  revalidatePath(`/portal/${token}`, "layout");
  return { ok: true };
}

/** The client signs the finished job off. */
export async function signHandoverAction(token: string, handoverId: string, input: unknown): Promise<PortalActionResult> {
  const p = handoverSignInput.safeParse(input);
  if (!p.success) return { ok: false, message: "Check what you've typed and try again." };
  if (!(await allow(await perIp("portal_decide_ip", 20, 3_600)))) return { ok: false, message: BUSY };
  const access = typeof token === "string" ? await requirePortal(token) : null;
  if (!access || !id.safeParse(handoverId).success) return { ok: false, message: GONE };
  const evidence = await requestEvidence();
  try {
    const r = await withTenant(access.orgId, (tx) => signHandover(tx, access.orgId, access.clientId, handoverId, p.data, evidence));
    after(() =>
      notifyHandover(access.orgId, r.projectId, {
        kind: "handover_signed",
        title: `${r.clientName} signed off ${r.projectName}`,
        body: r.outstanding ? `${r.outstanding} ${r.outstanding === 1 ? "snag" : "snags"} still to put right.` : "Nothing outstanding. A good day to send the final invoice.",
      }),
    );
  } catch (error) {
    if (error instanceof HandoverError) return { ok: false, message: message(error) };
    throw error;
  }
  revalidatePath(`/portal/${token}`, "layout");
  return { ok: true };
}
