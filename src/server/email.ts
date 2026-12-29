/**
 * Outgoing email through Resend's HTTP API (plan §2). Optional: without RESEND_API_KEY and EMAIL_FROM the
 * app still works, and the send dialog offers "copy link" and "open in your email app" instead.
 *
 * Every message is built with `renderEmail` (src/core/email-template.ts) and sent from the verified
 * EMAIL_FROM address, shown under the company's name. Our own marketing goes from MARKETING_EMAIL_FROM, a
 * separate address, so what people think of it can't land a company's quotes in junk.
 */
import "server-only";
import { randomUUID } from "node:crypto";
import { fromWithName, renderEmail, type EmailContent } from "@/core/email-template";

export { escapeHtml } from "@/core/email-template";

export const emailConfigured = () => Boolean(process.env.RESEND_API_KEY && process.env.EMAIL_FROM);

/** Where our own marketing comes from. Until the separate address is set up, guides use the usual one. */
export const marketingSender = () => {
  const from = process.env.MARKETING_EMAIL_FROM?.trim();
  return from ? { from, key: process.env.MARKETING_RESEND_API_KEY?.trim() || process.env.RESEND_API_KEY, own: true } : { from: process.env.EMAIL_FROM, key: process.env.RESEND_API_KEY, own: false };
};

/** `retry`: nothing wrong with the message, so trying again later may work (the service was busy or down). */
export type EmailResult = { ok: true } | { ok: false; message: string; retry?: boolean };

/** Waits before the 2nd and 3rd tries. Resend allows only a few emails a second, and the daily run sends many. */
const RETRY_WAITS = [1_000, 3_000];
const FAILED = "The email couldn't be sent. Copy the link and send it yourself.";

export type EmailAttachment = { filename: string; content: string; contentType: string };

export async function sendEmail(mail: {
  to: string | string[];
  replyTo?: string | null;
  subject: string;
  fromName?: string;
  headers?: Record<string, string>;
  /** Small text files only (e.g. a calendar invite); sent base64-encoded. */
  attachments?: EmailAttachment[];
  /** Our own marketing: guides, tips and newsletter tests. Never anything a company sends. */
  marketing?: boolean;
} & ({ content: EmailContent; rendered?: undefined } | { /** Already built, e.g. a newsletter. */ rendered: { html: string; text: string }; content?: undefined })): Promise<EmailResult> {
  const { key, from } = mail.marketing ? marketingSender() : { key: process.env.RESEND_API_KEY, from: process.env.EMAIL_FROM };
  if (!key || !from) return { ok: false, message: "Email isn't set up yet." };
  const { html, text } = mail.rendered ?? renderEmail(mail.content);
  const body = JSON.stringify({
    from: fromWithName(from, mail.fromName ?? mail.content?.company.name ?? ""),
    to: Array.isArray(mail.to) ? mail.to : [mail.to],
    reply_to: mail.replyTo ? [mail.replyTo] : undefined,
    subject: mail.subject,
    text,
    html,
    headers: mail.headers,
    attachments: mail.attachments?.map((a) => ({ filename: a.filename, content: Buffer.from(a.content).toString("base64"), content_type: a.contentType })),
  });
  // The same key on every try, so a try that did get through is never sent twice.
  const idempotencyKey = randomUUID();
  for (let attempt = 0; ; attempt++) {
    try {
      const res = await fetch("https://api.resend.com/emails", {
        method: "POST",
        headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json", "Idempotency-Key": idempotencyKey },
        body,
        signal: AbortSignal.timeout(10_000),
      });
      if (res.ok) return { ok: true };
      // Log the status only: the body can echo addresses.
      console.error("Resend refused an email", res.status);
      if (res.status !== 429 && res.status < 500) return { ok: false, message: FAILED };
    } catch (error) {
      console.error("Resend didn't answer", error instanceof Error ? error.name : "unknown");
    }
    if (attempt >= RETRY_WAITS.length) return { ok: false, message: FAILED, retry: true };
    await new Promise((r) => setTimeout(r, RETRY_WAITS[attempt]));
  }
}
