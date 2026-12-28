"use server";

import { randomBytes } from "node:crypto";
import { isMagnet, magnetRequestInput, sourceOf } from "@/core/magnets/magnets";
import { hasResult, profitCheck } from "@/core/magnets/profit-check";
import { ukToday } from "@/core/payment-plan";
import { withPlatform } from "@/db";
import { confirmRequest, countView, saveRequest } from "@/db/magnets";
import { LEGAL } from "@/lib/content/legal";
import { emailConfigured } from "@/server/email";
import { sendMagnet } from "@/server/magnets";
import { appOrigin } from "@/server/origin";
import { allow, checkFormToken, formToken, looksLikeSpam, perIp, spendFormToken } from "@/server/rate-limit";

export type MagnetResult = { ok: true } | { ok: false; message: string };

const secret = () => randomBytes(24).toString("base64url");

/** The pages are static, so the form asks for its signed start time when it opens. */
export async function magnetFormToken(): Promise<string> {
  return formToken("magnet");
}

/**
 * Someone wants a download: save it and email them their link. The email holds only our own words (and a
 * first name with no links in it), and each address can be sent very few, so the form is no use for spam.
 */
export async function requestMagnet(input: unknown): Promise<MagnetResult> {
  const parsed = magnetRequestInput.safeParse(input);
  if (!parsed.success) return { ok: false, message: parsed.error.issues[0]?.path[0] === "email" ? "Please check your email address." : "Please check what you've entered." };
  const d = parsed.data;
  if (d.answers && !hasResult(profitCheck(d.answers))) return { ok: false, message: "Answer a few more questions first, so there's something to report." };
  const form = checkFormToken("magnet", d.formToken);
  if (form === "expired" || d.formToken === undefined) return { ok: false, message: "This page has been open a while. Please reload it and try again." };
  if (form === "too_fast") return { ok: false, message: "That was quick! Please wait a couple of seconds and press it again." };
  // Bots are told it worked.
  if (form !== "ok" || d.website || looksLikeSpam(d.firstName) || /[/:]|www\./i.test(d.firstName ?? "")) return { ok: true };
  if (!(await spendFormToken("magnet", d.formToken))) return { ok: false, message: "Please reload the page and try again." };
  const limits = [await perIp("magnet_ip", 6, 600), await perIp("magnet_ip_day", 20, 86_400), { bucket: "magnet_email", subject: d.email, max: 5, windowSeconds: 86_400 }];
  if (!(await allow(...limits))) return { ok: false, message: "You've asked for a few of these just now. Check your inbox and junk folder, or try again tomorrow." };
  if (!emailConfigured()) return { ok: false, message: `We can't send emails right now. Please write to ${LEGAL.supportEmail} and we'll send it to you.` };
  const requestToken = secret();
  await withPlatform((tx) => saveRequest(tx, { email: d.email, firstName: d.firstName, magnet: d.magnet, tips: d.tips || d.magnet === "newsletter", source: d.from, answers: d.answers, leadToken: secret(), requestToken }));
  const sent = await sendMagnet(await appOrigin(), d.email, d.magnet, requestToken, d.firstName);
  return sent.ok ? { ok: true } : { ok: false, message: `The email didn't send. Please try again, or write to ${LEGAL.supportEmail}.` };
}

/** Count a look at a download's page. A daily total: no cookie, and nothing about the person. */
export async function countMagnetView(magnet: unknown, from: unknown): Promise<void> {
  if (!isMagnet(magnet) || !(await allow(await perIp("magnet_view", 60, 3_600)))) return;
  await withPlatform((tx) => countView(tx, magnet, sourceOf(typeof from === "string" ? from : null) ?? "", ukToday(new Date()))).catch(() => undefined);
}

/** From the page behind their link, once it's open in a real browser (mail scanners only fetch it). */
export async function confirmMagnet(token: unknown): Promise<void> {
  if (typeof token !== "string" || !(await allow(await perIp("magnet_confirm", 60, 3_600)))) return;
  await withPlatform((tx) => confirmRequest(tx, token));
}
