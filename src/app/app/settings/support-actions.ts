"use server";

import { revalidatePath } from "next/cache";
import { can } from "@/core/roles";
import { allowAccess, endAccess } from "@/db/support";
import { getActionSession, withSession } from "@/auth/session";

/** Let Builder OS support in for a week, or stop it. Admins only; support itself is refused, like any action. */
export async function supportAccessAction(on: boolean): Promise<{ ok: boolean; message?: string }> {
  const s = await getActionSession();
  if (!can(s.role, "settings.manage")) return { ok: false, message: "Only an Admin can change this." };
  await withSession(s, (tx) => (on === true ? allowAccess(tx, s.orgId, s.memberId) : endAccess(tx, s.orgId)));
  revalidatePath("/app/settings/support");
  return { ok: true };
}
