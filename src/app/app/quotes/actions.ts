"use server";

import { CancelError, cancelContract } from "@/db/cancellations";
import { emailCancelled } from "@/server/contract-mail";
import { xeroLater } from "@/server/xero/sync";
import { FREE_QUOTES_PER_MONTH } from "@/core/plans";
import { ukToday } from "@/core/payment-plan";
import { londonToUtc } from "@/core/surveys";
import { firstSendsSince, isFirstSend } from "@/db/billing";
import { hasFeature, planBlock, upgradeMessage } from "@/server/plan";
import { QUOTE_MESSAGES as MESSAGES } from "@/server/quote-messages";
import { after } from "next/server";
import { revalidatePath } from "next/cache";
import { runCompanyAutomations } from "@/server/automations";
import { redirect } from "next/navigation";
import { can } from "@/core/roles";
import { id, newQuoteInput, quoteSave, sendQuoteInput, cancelContractInput, staffReplyInput } from "@/core/schemas";
import { plansForClient } from "@/db/floorplans";
import { QuoteError, attachedFloorPlans, createQuote, deleteDraft, duplicateQuote, saveQuote, type QuoteErrorReason } from "@/db/quotes";
import { addStaffReply, memberEmail, reviseQuote, sendQuote } from "@/db/sending";
import { emailConfigured, sendEmail } from "@/server/email";
import { formatGBP } from "@/core/money";
import { longDate } from "@/core/quote-snapshot";
import { appOrigin, portalUrl } from "@/server/origin";
import { withSignIn } from "@/server/portal-auth";
import { getActionSession, withSession, type Session } from "@/auth/session";
import type { RecordActionResult } from "@/components/app/archive-panel";

export type NewQuoteState = { status: "idle" | "error"; errors?: { clientId?: string; title?: string }; message?: string };
export type SaveQuoteResult = { ok: true; version: number } | { ok: false; reason: QuoteErrorReason | "invalid" | "not_allowed"; message: string };

const NOT_ALLOWED = "Your role can't change quotes.";

async function editor(support?: string): Promise<Session | null> {
  const session = await getActionSession(support);
  return can(session.role, "quotes.edit") ? session : null;
}

/** Start a draft from the "New quote" form, then open it. */
export async function startQuote(form: FormData): Promise<NewQuoteState> {
  const session = await editor("Started a draft quote");
  if (!session) return { status: "error", message: NOT_ALLOWED };
  const title = form.get("title");
  const clientId = form.get("clientId");
  const parsed = newQuoteInput.safeParse({ clientId, title: typeof title === "string" ? title.trim() : title });
  if (!parsed.success) {
    const errors: NewQuoteState["errors"] = {};
    for (const issue of parsed.error.issues) {
      if (issue.path[0] === "clientId") errors.clientId = "Choose a client";
      if (issue.path[0] === "title") errors.title = issue.code === "too_small" ? "Give the quote a title, e.g. Kitchen extension" : issue.message;
    }
    return { status: "error", errors, message: "Check the highlighted fields." };
  }
  let quoteId: string;
  try {
    quoteId = await withSession(session, (tx) => createQuote(tx, session.orgId, parsed.data));
  } catch (error) {
    if (error instanceof QuoteError) return { status: "error", errors: { clientId: MESSAGES[error.reason] }, message: "Check the highlighted fields." };
    throw error;
  }
  revalidatePath("/app/quotes");
  redirect(`/app/quotes/${quoteId}`);
}

/**
 * One autosave from the builder. The input is validated here (never trusted from the browser), and the whole
 * save is applied in one transaction or not at all.
 */
export async function saveQuoteChanges(input: unknown): Promise<SaveQuoteResult> {
  const session = await editor("Changed a draft quote");
  if (!session) return { ok: false, reason: "not_allowed", message: NOT_ALLOWED };
  const parsed = quoteSave.safeParse(input);
  if (!parsed.success) return { ok: false, reason: "invalid", message: "Some of these changes weren't valid, so they weren't saved. Reload and try again." };
  if (parsed.data.paymentPlan?.length && !(await hasFeature("invoicing"))) return { ok: false, reason: "invalid", message: upgradeMessage("invoicing") };
  const planIds = parsed.data.floorPlanIds;
  if (planIds?.length && !(await hasFeature("floor_plans"))) {
    // Off the plan that includes them: they can still be taken off a quote, just not added.
    const had = await withSession(session, (tx) => attachedFloorPlans(tx, session.orgId, parsed.data.quoteId));
    if (planIds.some((p) => !had.some((h) => h.id === p))) return { ok: false, reason: "invalid", message: upgradeMessage("floor_plans") };
  }
  try {
    const version = await withSession(session, (tx) => saveQuote(tx, session.orgId, parsed.data));
    return { ok: true, version };
  } catch (error) {
    if (error instanceof QuoteError) return { ok: false, reason: error.reason, message: MESSAGES[error.reason] };
    throw error;
  }
}

/** Floor plans that could go on a quote for this client. */
export async function floorPlansForQuote(clientId: string) {
  const session = await editor("read");
  if (!session) return { ok: false as const, message: NOT_ALLOWED };
  const blocked = await planBlock("floor_plans");
  if (blocked) return { ok: false as const, message: blocked };
  if (!id.safeParse(clientId).success) return { ok: false as const, message: MESSAGES.unknown_client };
  const plans = await withSession(session, (tx) => plansForClient(tx, session.orgId, clientId));
  return { ok: true as const, plans: plans.map((p) => ({ id: p.id, name: p.name, clientId: p.clientId, content: p.content })) };
}

export async function removeDraft(quoteId: string): Promise<RecordActionResult> {
  const session = await editor();
  if (!session) return { ok: false, message: NOT_ALLOWED };
  if (!id.safeParse(quoteId).success) return { ok: false, message: MESSAGES.not_found };
  const result = await withSession(session, (tx) => deleteDraft(tx, session.orgId, quoteId));
  if (result === "not_draft") return { ok: false, message: "Only drafts can be deleted." };
  if (result === "was_sent") return { ok: false, message: "This quote has been sent before, so it's kept as a record and can't be deleted." };
  if (result === "not_found") return { ok: false, message: MESSAGES.not_found };
  revalidatePath("/app/quotes");
  redirect("/app/quotes");
}

// ── Sending ──────────────────────────────────────────────────────────────────

export type SendQuoteResult =
  | { ok: true; link: string; emailed: boolean; emailError?: string; clientEmail: string | null; versionNo: number }
  | { ok: false; message: string };

/**
 * Freeze the draft, mark it sent, and give back the client's portal link. Emails it too when asked and email
 * is set up; the quote is sent either way (the email is a courtesy, the link is the quote).
 */
export async function sendQuoteToClient(input: unknown): Promise<SendQuoteResult> {
  const session = await editor();
  if (!session) return { ok: false, message: NOT_ALLOWED };
  const parsed = sendQuoteInput.safeParse(input);
  if (!parsed.success) return { ok: false, message: "That message is too long or has odd characters in it." };
  // Free plan: 3 new quotes sent a month (sending an updated version doesn't count).
  if (!(await hasFeature("unlimited_quotes"))) {
    const used = await withSession(session, async (tx) => ((await isFirstSend(tx, session.orgId, parsed.data.quoteId)) ? firstSendsSince(tx, session.orgId, londonToUtc(`${ukToday().slice(0, 7)}-01`, 0)) : 0));
    if (used >= FREE_QUOTES_PER_MONTH) return { ok: false, message: `You've sent ${FREE_QUOTES_PER_MONTH} new quotes this month, the most on the Free plan. Upgrade to Essentials for unlimited quotes.` };
  }
  let sent: Awaited<ReturnType<typeof sendQuote>>;
  let senderEmail: string | null = null;
  try {
    ({ sent, senderEmail } = await withSession(session, async (tx) => ({
      sent: await sendQuote(tx, session.orgId, { quoteId: parsed.data.quoteId, baseVersion: parsed.data.baseVersion, memberId: session.memberId, cancellationNotice: parsed.data.cancellationNotice }),
      senderEmail: await memberEmail(tx, session.orgId, session.memberId),
    })));
  } catch (error) {
    if (error instanceof QuoteError) return { ok: false, message: MESSAGES[error.reason] };
    throw error;
  }
  const link = portalUrl(await appOrigin(), sent.token, sent.snapshot.quote.number);
  // The lead (if any) is now "Quote sent": same-day follow-ups go out after this responds.
  after(() => runCompanyAutomations(session.orgId).catch(() => undefined));
  revalidatePath("/app/quotes");
  revalidatePath(`/app/quotes/${parsed.data.quoteId}`);

  if (!parsed.data.email || !sent.clientEmail) return { ok: true, link, emailed: false, clientEmail: sent.clientEmail, versionNo: sent.versionNo };
  if (!emailConfigured()) return { ok: true, link, emailed: false, emailError: "Email isn't set up yet, so copy the link and send it yourself.", clientEmail: sent.clientEmail, versionNo: sent.versionNo };
  const s = sent.snapshot;
  const company = s.company.tradingName ?? s.company.name;
  const message = parsed.data.message?.trim();
  const result = await sendEmail({
    to: sent.clientEmail,
    replyTo: senderEmail,
    subject: `${sent.versionNo > 1 ? "Updated quote" : "Your quote"} from ${company}: ${s.quote.title}`,
    content: {
      company: { name: company, brandColour: s.company.brandColour },
      preheader: `${s.quote.ref} for ${formatGBP(s.totals.total)} inc. VAT`,
      heading: sent.versionNo > 1 ? `Your updated quote for ${s.quote.title}` : `Your quote for ${s.quote.title}`,
      paragraphs: [`Hi ${s.client.name},`, message ?? `${company} has sent you a quote for ${s.quote.title}. You can read it, ask questions and accept it online.`],
      details: [
        ["Quote", s.quote.ref],
        ["Total inc. VAT", formatGBP(s.totals.total)],
        ...(s.quote.validUntil ? ([["Valid until", longDate(s.quote.validUntil)]] as [string, string][]) : []),
      ],
      button: { label: "View your quote", href: await withSignIn(session.orgId, sent.token, link) },
      footer: `${session.memberName}, ${company}. Reply to this email to reach us.`,
    },
  });
  return { ok: true, link, emailed: result.ok, emailError: result.ok ? undefined : result.message, clientEmail: sent.clientEmail, versionNo: sent.versionNo };
}

/** Reopen a sent quote for changes. The client keeps the last version until it's sent again. */
export async function reviseSentQuote(quoteId: string): Promise<RecordActionResult> {
  const session = await editor();
  if (!session) return { ok: false, message: NOT_ALLOWED };
  if (!id.safeParse(quoteId).success) return { ok: false, message: MESSAGES.not_found };
  try {
    await withSession(session, (tx) => reviseQuote(tx, session.orgId, quoteId, session.memberId));
  } catch (error) {
    if (error instanceof QuoteError) return { ok: false, message: error.reason === "not_editable" ? "Accepted quotes are final and can't be changed." : MESSAGES[error.reason] };
    throw error;
  }
  revalidatePath(`/app/quotes/${quoteId}`);
  revalidatePath("/app/quotes");
  return { ok: true };
}

/** Record that the client cancelled an accepted quote some other way: by letter, email or a call. */
export async function recordCancellation(quoteId: string, input: unknown): Promise<RecordActionResult> {
  const session = await editor();
  if (!session) return { ok: false, message: NOT_ALLOWED };
  const parsed = cancelContractInput.safeParse(input);
  if (!id.safeParse(quoteId).success || !parsed.success) return { ok: false, message: "Say who told you, and check your note." };
  try {
    const r = await withSession(session, (tx) => cancelContract(tx, session.orgId, { quoteId }, { ...parsed.data, memberId: session.memberId }));
    for (const invoiceId of r.voided) xeroLater(session.orgId, invoiceId);
    after(() => emailCancelled(session.orgId, quoteId));
  } catch (error) {
    if (error instanceof CancelError) return { ok: false, message: "This quote isn't accepted any more. Reload the page." };
    throw error;
  }
  revalidatePath("/app", "layout");
  return { ok: true };
}

export async function replyToClient(input: unknown): Promise<RecordActionResult> {
  const session = await editor();
  if (!session) return { ok: false, message: NOT_ALLOWED };
  const parsed = staffReplyInput.safeParse(input);
  if (!parsed.success) return { ok: false, message: "Write a reply first (up to 2,000 characters)." };
  let reply: Awaited<ReturnType<typeof addStaffReply>>;
  let senderEmail: string | null;
  try {
    ({ reply, senderEmail } = await withSession(session, async (tx) => ({
      reply: await addStaffReply(tx, session.orgId, { ...parsed.data, memberId: session.memberId, memberName: session.memberName }),
      senderEmail: await memberEmail(tx, session.orgId, session.memberId),
    })));
  } catch (error) {
    if (error instanceof QuoteError) return { ok: false, message: MESSAGES[error.reason] };
    throw error;
  }
  revalidatePath(`/app/quotes/${parsed.data.quoteId}`);
  // Let the client know, with a link that signs them straight in to the conversation.
  if (reply.to && reply.token && emailConfigured()) {
    const { to, token } = reply;
    const link = portalUrl(await appOrigin(), token, reply.number);
    const body = parsed.data.body;
    after(async () => {
      const result = await sendEmail({
        to,
        replyTo: senderEmail,
        subject: `${reply.company.name} replied about your quote: ${reply.title}`,
        content: {
          company: reply.company,
          preheader: body.slice(0, 120),
          heading: `${session.memberName} replied to your question`,
          paragraphs: [`Hi ${reply.clientName},`, `${session.memberName} from ${reply.company.name} has replied on your quote ${reply.ref}:`, `“${body}”`],
          button: { label: "See the conversation", href: await withSignIn(session.orgId, token, link) },
          footer: `${session.memberName}, ${reply.company.name}. You can reply on the quote page or to this email.`,
        },
      });
      if (!result.ok) console.error("Couldn't email the client about a reply:", result.message);
    });
  }
  return { ok: true };
}

/** Copy a quote into a new draft and open it. */
export async function duplicateQuoteAction(quoteId: string): Promise<RecordActionResult> {
  const session = await editor("Copied a quote");
  if (!session) return { ok: false, message: NOT_ALLOWED };
  if (!id.safeParse(quoteId).success) return { ok: false, message: MESSAGES.not_found };
  let copy: string;
  try {
    copy = await withSession(session, (tx) => duplicateQuote(tx, session.orgId, quoteId));
  } catch (error) {
    if (error instanceof QuoteError) return { ok: false, message: error.reason === "unknown_client" ? "This client is archived. Restore them first to start a new quote." : MESSAGES[error.reason] };
    throw error;
  }
  revalidatePath("/app/quotes");
  redirect(`/app/quotes/${copy}`);
}
