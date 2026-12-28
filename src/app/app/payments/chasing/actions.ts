"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { getActionSession, withSession } from "@/auth/session";
import { formatGBP } from "@/core/money";
import { invoiceRef, ukToday } from "@/core/payment-plan";
import { longDate } from "@/core/quote-snapshot";
import { can } from "@/core/roles";
import { id, logChaseInput } from "@/core/schemas";
import { clientAccount, logChase, recordLetter } from "@/db/chasing";
import { getClient } from "@/db/clients";
import { ensurePortalToken, memberEmail } from "@/db/sending";
import { sendEmail, emailConfigured } from "@/server/email";
import { appOrigin, portalUrl } from "@/server/origin";
import { withSignIn } from "@/server/portal-auth";

export type ChaseResult = { ok: true } | { ok: false; message: string };
const NOT_ALLOWED = "Your role can't manage invoices.";
const GONE = "This client was removed somewhere else.";

export async function logChaseAction(input: unknown): Promise<ChaseResult> {
  const session = await getActionSession();
  if (!can(session.role, "invoices.manage")) return { ok: false, message: NOT_ALLOWED };
  const parsed = logChaseInput.safeParse(input);
  if (!parsed.success) return { ok: false, message: parsed.error.issues[0]?.message ?? "Check what you've typed." };
  const v = parsed.data;
  const found = await withSession(session, async (tx) => {
    if (!(await getClient(tx, session.orgId, v.clientId))) return false;
    await logChase(tx, session.orgId, { ...v, memberId: session.memberId });
    return true;
  });
  if (!found) return { ok: false, message: GONE };
  revalidatePath("/app/payments/chasing", "layout");
  return { ok: true };
}

/** Email the client a list of everything they owe, with a link to the invoices in their portal. */
export async function emailStatement(clientId: string): Promise<ChaseResult> {
  const session = await getActionSession();
  if (!can(session.role, "invoices.manage")) return { ok: false, message: NOT_ALLOWED };
  if (!id.safeParse(clientId).success) return { ok: false, message: GONE };
  if (!emailConfigured()) return { ok: false, message: "Email isn't set up yet. Print the statement or save it as a PDF and send it yourself." };
  const today = ukToday();
  const ctx = await withSession(session, async (tx) => {
    const account = await clientAccount(tx, session.orgId, clientId, today);
    return account && { account, token: await ensurePortalToken(tx, session.orgId, clientId), replyTo: await memberEmail(tx, session.orgId, session.memberId) };
  });
  if (!ctx) return { ok: false, message: GONE };
  const { client, company, open, late } = ctx.account;
  if (!client.email) return { ok: false, message: `${client.name} has no email address. Add one, or print the statement.` };
  if (open.length === 0) return { ok: false, message: "They don't owe you anything." };
  const total = open.reduce((a, i) => a + i.totalPence, 0);
  const overdue = late.reduce((a, i) => a + i.totalPence, 0);
  const subject = `Your account with ${company.name}: ${formatGBP(overdue || total)} ${overdue ? "overdue" : "to pay"}`;
  const r = await sendEmail({
    to: client.email,
    replyTo: ctx.replyTo,
    subject,
    content: {
      company: { name: company.name, brandColour: company.brandColour },
      preheader: subject,
      heading: "Where your account stands",
      paragraphs: [
        `Hi ${client.name}, here's what's unpaid as of ${longDate(today)}.${overdue ? ` ${formatGBP(overdue)} of it is past its due date. Please pay that today, or reply and tell us when you will.` : ""}`,
        "If you've just paid, thank you, and ignore this. If something doesn't look right, reply and tell us which invoice.",
        ...(company.bank ? [`Pay by bank transfer to ${company.bank.accountName}, sort code ${company.bank.sortCode.replace(/(\d\d)(?=\d)/g, "$1-")}, account number ${company.bank.accountNumber}. Use the invoice number as the reference.`] : []),
      ],
      details: [...open.map((i): [string, string] => [`${invoiceRef(i.number)}, due ${longDate(i.dueDate)}`, formatGBP(i.totalPence)]), ["Total", formatGBP(total)]],
      button: { label: "See your invoices", href: await withSignIn(session.orgId, ctx.token, portalUrl(await appOrigin(), ctx.token)) },
    },
  });
  if (!r.ok) return { ok: false, message: r.message };
  await withSession(session, (tx) => logChase(tx, session.orgId, { clientId, kind: "statement", body: `Emailed to ${client.email}: ${formatGBP(total)} unpaid.`, memberId: session.memberId }));
  revalidatePath("/app/payments/chasing", "layout");
  return { ok: true };
}

/** Record the letter before action as sent, and show the copy to print. */
export async function recordLetterAction(clientId: string, to: string): Promise<ChaseResult> {
  const session = await getActionSession();
  if (!can(session.role, "invoices.manage")) return { ok: false, message: NOT_ALLOWED };
  if (!id.safeParse(clientId).success) return { ok: false, message: GONE };
  const letterId = await withSession(session, (tx) => recordLetter(tx, session.orgId, { clientId, to: to === "company" ? "company" : "person", signedBy: session.memberName, memberId: session.memberId }));
  if (!letterId) return { ok: false, message: "Nothing's overdue any more, so there's nothing to claim." };
  revalidatePath("/app/payments/chasing", "layout");
  redirect(`/app/payments/chasing/${clientId}/letter?sent=${letterId}`);
}
