"use server";

import { revalidatePath } from "next/cache";
import { can } from "@/core/roles";
import { id } from "@/core/schemas";
import { signOutEverywhere } from "@/db/portal-auth";
import { ensurePortalToken, rotatePortalToken } from "@/db/sending";
import { getActionSession, withSession } from "@/auth/session";
import { appOrigin, portalUrl } from "@/server/origin";

export type PortalLinkResult = { ok: true; link: string } | { ok: false; message: string };

/** The client's portal link, created on first use. Anyone who can see quotes can copy it. */
export async function getPortalLink(clientId: string): Promise<PortalLinkResult> {
  const session = await getActionSession();
  if (!can(session.role, "quotes.edit")) return { ok: false, message: "Your role can't share client links." };
  if (!id.safeParse(clientId).success) return { ok: false, message: "This client no longer exists." };
  const token = await withSession(session, (tx) => ensurePortalToken(tx, session.orgId, clientId));
  return { ok: true, link: portalUrl(await appOrigin(), token) };
}

/** Kill the current link (e.g. sent to the wrong person) and issue a new one. */
export async function resetPortalLink(clientId: string): Promise<PortalLinkResult> {
  const session = await getActionSession();
  if (!can(session.role, "clients.manage")) return { ok: false, message: "Your role can't reset client links." };
  if (!id.safeParse(clientId).success) return { ok: false, message: "This client no longer exists." };
  const token = await withSession(session, (tx) => rotatePortalToken(tx, session.orgId, clientId));
  revalidatePath(`/app/clients/${clientId}`);
  return { ok: true, link: portalUrl(await appOrigin(), token) };
}

/** Sign the client out of the portal on every device (a shared computer, a forwarded email). */
export async function signOutEverywhereAction(clientId: string): Promise<{ ok: true; count: number } | { ok: false; message: string }> {
  const session = await getActionSession();
  if (!can(session.role, "clients.manage")) return { ok: false, message: "Your role can't sign clients out." };
  if (!id.safeParse(clientId).success) return { ok: false, message: "This client no longer exists." };
  const count = await withSession(session, (tx) => signOutEverywhere(tx, session.orgId, clientId));
  revalidatePath(`/app/clients/${clientId}`);
  return { ok: true, count };
}
