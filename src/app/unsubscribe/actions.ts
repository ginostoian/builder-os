"use server";

import { after } from "next/server";
import { forgetContact } from "@/server/newsletter";
import { allow, perIp } from "@/server/rate-limit";
import { findLeadForUnsubscribe, withPlatform, withTenant } from "@/db";
import { stopEmails } from "@/db/magnets";
import { optOut } from "@/db/pipeline";

export async function unsubscribeAction(token: string): Promise<{ ok: boolean }> {
  if (!(await allow(await perIp("unsubscribe_ip", 120, 3_600)))) return { ok: false };
  const found = typeof token === "string" ? await findLeadForUnsubscribe(token) : null;
  // Not one of a company's leads: maybe someone on our own list.
  if (!found) {
    const email = typeof token === "string" ? await withPlatform((tx) => stopEmails(tx, token)) : null;
    if (email) after(() => forgetContact(email));
    return { ok: email !== null };
  }
  await withTenant(found.orgId, (tx) => optOut(tx, found.orgId, found.leadId));
  return { ok: true };
}
