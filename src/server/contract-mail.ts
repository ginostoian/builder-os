/**
 * Emails to the client about their contract: a confirmation when they accept, and one when it's cancelled.
 * The Consumer Contracts Regulations ask for both in a form they can keep. Best effort, after the response.
 */
import "server-only";
import { and, eq } from "drizzle-orm";
import { START_EARLY, cancelBy, cancellationForm, cancellationNotice, refundBy } from "@/core/cancellation";
import { formatGBP } from "@/core/money";
import { longDate } from "@/core/quote-snapshot";
import { withTenant, type Tx } from "@/db";
import { contractCancellation } from "@/db/cancellations";
import { alertContext, latestVersion } from "@/db/sending";
import { clients, quoteDecisions, quotes } from "@/db/schema";
import { emailConfigured, sendEmail } from "./email";
import { appOrigin, portalUrl } from "./origin";
import { withSignIn } from "./portal-auth";

async function context(tx: Tx, orgId: string, quoteId: string) {
  const version = await latestVersion(tx, orgId, quoteId);
  const [client] = await tx
    .select({ email: clients.email })
    .from(quotes)
    .innerJoin(clients, and(eq(clients.orgId, quotes.orgId), eq(clients.id, quotes.clientId)))
    .where(and(eq(quotes.orgId, orgId), eq(quotes.id, quoteId)));
  if (!version || !client?.email) return undefined;
  const s = version.snapshot;
  const [decision] = await tx
    .select({ fullName: quoteDecisions.fullName, createdAt: quoteDecisions.createdAt, startEarly: quoteDecisions.startEarly })
    .from(quoteDecisions)
    .where(and(eq(quoteDecisions.orgId, orgId), eq(quoteDecisions.versionId, version.id)));
  return { s, decision, to: client.email, replyTo: (await alertContext(tx, orgId, quoteId))?.to[0] ?? null, company: s.company.tradingName ?? s.company.name };
}

export async function emailAccepted(orgId: string, quoteId: string, token: string): Promise<void> {
  if (!emailConfigured()) return;
  try {
    const c = await withTenant(orgId, (tx) => context(tx, orgId, quoteId));
    if (!c?.decision) return;
    const { s, decision, company } = c;
    const subject = `You accepted ${s.quote.ref}: ${s.quote.title}`;
    const r = await sendEmail({
      to: c.to,
      replyTo: c.replyTo,
      subject,
      content: {
        company: { name: company, brandColour: s.company.brandColour },
        preheader: subject,
        heading: "Thanks, that's confirmed",
        paragraphs: [
          `Hi ${s.client.name}, you've accepted ${company}'s quote for ${s.quote.title}. Keep this email: it's your record of what you agreed.`,
          ...(s.cancellation
            ? [
                ...cancellationNotice(company, s.cancellation, decision.createdAt).map((n) => `${n.heading}\n${n.body}`),
                decision.startEarly ? `You asked for this: “${START_EARLY}”` : `You haven't asked for work to start sooner, so it can begin after ${longDate(cancelBy(decision.createdAt))}.`,
                `Cancellation form (only fill this in if you want to cancel)\n${cancellationForm(company, s.cancellation, s.quote, s.client.name)}`,
              ]
            : []),
        ],
        details: [
          ["Quote", s.quote.ref],
          ["Total inc. VAT", formatGBP(s.totals.total)],
          ["Signed by", decision.fullName],
          ["Date", longDate(decision.createdAt)],
        ],
        button: { label: "View or print the quote", href: await withSignIn(orgId, token, portalUrl(await appOrigin(), token, s.quote.number)) },
      },
    });
    if (!r.ok) console.error("Acceptance email not sent");
  } catch (error) {
    console.error("Acceptance email failed", error instanceof Error ? error.message : "unknown");
  }
}

export async function emailCancelled(orgId: string, quoteId: string): Promise<void> {
  if (!emailConfigured()) return;
  try {
    const found = await withTenant(orgId, async (tx) => ({ c: await context(tx, orgId, quoteId), off: await contractCancellation(tx, orgId, quoteId) }));
    if (!found.c || !found.off) return;
    const { c, off } = found;
    const subject = `Cancelled: ${c.s.quote.title} (${c.s.quote.ref})`;
    const r = await sendEmail({
      to: c.to,
      replyTo: c.replyTo,
      subject,
      content: {
        company: { name: c.company, brandColour: c.s.company.brandColour },
        preheader: subject,
        heading: "Your contract is cancelled",
        paragraphs: [
          `Hi ${c.s.client.name}, this confirms that your contract with ${c.company} for ${c.s.quote.title} was cancelled on ${longDate(off.createdAt)}.`,
          c.s.cancellation
            ? off.startEarly
              ? `You asked for work to start early, so you'll pay for what was done up to then. Anything you've paid beyond that comes back to you by ${longDate(refundBy(off.createdAt))}.`
              : `If you've paid anything, it comes back to you by ${longDate(refundBy(off.createdAt))}.`
            : `Reply to this email if you have any questions about money or work already done.`,
        ],
      },
    });
    if (!r.ok) console.error("Cancellation email not sent");
  } catch (error) {
    console.error("Cancellation email failed", error instanceof Error ? error.message : "unknown");
  }
}
