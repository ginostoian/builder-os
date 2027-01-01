"use server";

import { after } from "next/server";
import { kitchenFeedbackInput } from "@/core/kitchen/share";
import { findKitchen, withTenant } from "@/db";
import { addKitchenFeedback, KitchenError } from "@/db/kitchens";
import { alertKitchen } from "@/server/kitchen";
import { allow, checkFormToken, looksLikeSpam, perIp } from "@/server/rate-limit";

export type KitchenReply = { ok: true } | { ok: false; message: string; reload?: boolean };

/** A client's comment or favourite finishes. Open to anyone with the link, so it's limited like our other open forms. */
export async function replyToKitchenAction(token: string, input: unknown): Promise<KitchenReply> {
  const p = kitchenFeedbackInput.safeParse(input);
  if (!p.success) return { ok: false, message: p.error.issues[0]?.path[0] === "name" ? "Add your name." : "Something isn't right. Reload the page and try again." };
  const { website, formToken, ...d } = p.data;
  const form = checkFormToken("kitchen", formToken);
  if (form === "too_fast") return { ok: false, message: "That was quick! Wait a couple of seconds, then press send again." };
  if (form !== "ok") return { ok: false, message: "This page has been open a while. We've refreshed it, so press send again in a few seconds.", reload: true };
  if (website || looksLikeSpam(d.name, d.message)) return { ok: false, message: "That couldn't be sent. If your message has links in it, take them out and try again." };
  if (!(await allow(await perIp("kitchen_ip", 10, 600), await perIp("kitchen_ip_day", 40, 86_400)))) return { ok: false, message: "You've sent a lot in a short time. Please try again later." };
  const found = await findKitchen(token);
  if (!found) return { ok: false, message: "This link has been switched off. Get in touch with the company directly." };
  try {
    const reply = await withTenant(found.orgId, (tx) => addKitchenFeedback(tx, found.orgId, found.planId, d));
    after(() => alertKitchen(found.orgId, reply).catch(() => undefined));
    return { ok: true };
  } catch (error) {
    if (!(error instanceof KitchenError)) throw error;
    if (error.reason === "empty") return { ok: false, message: "Write a message, or try some different finishes first." };
    if (error.reason === "not_offered") return { ok: false, message: "The choices have changed since you opened this page. Reload it and pick again." };
    return { ok: false, message: "That couldn't be sent. Get in touch with the company directly." };
  }
}
