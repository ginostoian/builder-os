/** Emails and alerts about contracts: asking the client to sign, their signed copy, and telling the team. */
import "server-only";
import { START_EARLY, cancelBy } from "@/core/cancellation";
import { contractCancellationNotice, contractText } from "@/core/contracts/contract";
import type { NewNotification } from "@/core/notifications";
import { longDate } from "@/core/quote-snapshot";
import { withTenant } from "@/db";
import { contractVersion } from "@/db/contracts";
import { handoverAudience } from "@/db/handover";
import { notify } from "@/db/notifications";
import { ensurePortalToken } from "@/db/sending";
import { emailConfigured, sendEmail, type EmailResult } from "./email";
import { appOrigin, portalContractUrl } from "./origin";
import { withSignIn } from "./portal-auth";

const load = (orgId: string, versionId: string) =>
  withTenant(orgId, async (tx) => {
    const v = await contractVersion(tx, orgId, versionId);
    return v && { v, token: await ensurePortalToken(tx, orgId, v.clientId) };
  });
const brand = (s: { company: { name: string; tradingName: string | null; brandColour: string | null } }) => ({ name: s.company.tradingName ?? s.company.name, brandColour: s.company.brandColour });

export async function emailContract(orgId: string, versionId: string): Promise<EmailResult> {
  if (!emailConfigured()) return { ok: false, message: "Email isn't set up yet, so copy the link and send it yourself." };
  const found = await load(orgId, versionId);
  if (!found) return { ok: false, message: "This was removed somewhere else." };
  const { v, token } = found;
  if (!v.clientEmail) return { ok: false, message: "This client has no email address, so copy the link and send it yourself." };
  const s = v.snapshot;
  const subject = `${s.versionNo > 1 ? "Updated contract" : "Your contract"} to sign: ${s.project.name}`;
  return sendEmail({
    to: v.clientEmail,
    replyTo: v.sentByEmail,
    subject,
    content: {
      company: brand(s),
      preheader: subject,
      heading: s.versionNo > 1 ? "Your updated contract is ready" : "Your contract is ready to sign",
      paragraphs: [
        `Hi ${s.client.name.split(" ")[0]}, here's the contract for ${s.project.name}. Please read it through before you sign. It takes a few minutes.`,
        "If something isn't clear or isn't what we agreed, ask for a change on the same page and we'll sort it out first.",
      ],
      button: { label: "Read and sign", href: await withSignIn(orgId, token, portalContractUrl(await appOrigin(), token, v.contractId)) },
    },
  });
}

/** Both sides get a copy that nobody can change afterwards. For homeowners the law asks for one. */
export async function emailSignedContract(orgId: string, versionId: string): Promise<void> {
  if (!emailConfigured()) return;
  try {
    const found = await load(orgId, versionId);
    if (!found?.v.signedAt) return;
    const { v, token } = found;
    const s = v.snapshot;
    const at = v.signedAt!;
    const attachment = {
      filename: `contract-${s.project.name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 60) || "signed"}.txt`,
      // The mark at the start tells older Windows apps it's UTF-8, so £ signs survive.
      content: `\uFEFF${contractText(s, { fullName: v.fullName!, signature: v.signature!, at, startEarly: v.startEarly ? START_EARLY : null, ref: v.contentHash.slice(0, 16) }).replace(/\n/g, "\r\n")}`,
      contentType: "text/plain; charset=utf-8",
    };
    const details: [string, string][] = [
      ["For", s.project.name],
      ["Signed by", v.fullName!],
      ["Date", longDate(at)],
    ];
    if (v.clientEmail) {
      const subject = `Signed: your contract for ${s.project.name}`;
      const r = await sendEmail({
        to: v.clientEmail,
        replyTo: v.sentByEmail,
        subject,
        attachments: [attachment],
        content: {
          company: brand(s),
          preheader: subject,
          heading: "Thanks, that's signed",
          paragraphs: [
            `Hi ${s.client.name.split(" ")[0]}, you've signed the contract for ${s.project.name}. The whole contract is attached. Keep this email: it's your record of what you agreed.`,
            ...contractCancellationNotice(s, at).map((n) => `${n.heading}\n${n.body}`),
            ...(s.blocks.cancellation ? [v.startEarly ? `You asked for this: “${START_EARLY}”` : `You haven't asked for work to start sooner, so it can begin after ${longDate(cancelBy(at))}.`] : []),
          ],
          details,
          button: { label: "View or print the contract", href: await withSignIn(orgId, token, portalContractUrl(await appOrigin(), token, v.contractId)) },
        },
      });
      if (!r.ok) console.error("Signed contract email not sent");
    }
    if (v.sentByEmail) {
      const subject = `${s.client.name} signed the contract for ${s.project.name}`;
      await sendEmail({
        to: v.sentByEmail,
        subject,
        attachments: [attachment],
        content: {
          company: brand(s),
          preheader: subject,
          heading: "Your contract is signed",
          paragraphs: [
            `${v.fullName} has signed. A copy is attached, and it's saved with the project.`,
            ...(s.blocks.cancellation ? [v.startEarly ? "They asked for work to start inside the 14 days, so you can start when you're ready." : `They can cancel until the end of ${longDate(cancelBy(at))}, and haven't asked you to start sooner. Wait until after that before you start.`] : []),
          ],
          details,
          button: { label: "Open the contract", href: `${await appOrigin()}/app/contracts/${v.contractId}` },
        },
      });
    }
  } catch (error) {
    console.error("Signed contract email failed", error instanceof Error ? error.message : "unknown");
  }
}

export async function emailChangeAsked(orgId: string, versionId: string): Promise<void> {
  if (!emailConfigured()) return;
  try {
    const v = (await load(orgId, versionId))?.v;
    if (!v?.sentByEmail || !v.changeNote) return;
    const s = v.snapshot;
    const subject = `${s.client.name} asked for a change to the contract for ${s.project.name}`;
    await sendEmail({
      to: v.sentByEmail,
      replyTo: v.clientEmail,
      subject,
      content: { company: brand(s), preheader: subject, heading: "They'd like something changed", paragraphs: [`“${v.changeNote}”`, "Take the contract back, change it, and send it again. Or reply to this email to talk it through."], button: { label: "Open the contract", href: `${await appOrigin()}/app/contracts/${v.contractId}` } },
    });
  } catch (error) {
    console.error("Contract change email failed", error instanceof Error ? error.message : "unknown");
  }
}

/** Tell whoever sent it, whoever runs the job and the office, in the app. Never in the client's way. */
export async function notifyContract(orgId: string, contractId: string, to: { projectId: string; sentBy: string | null }, n: Omit<NewNotification, "href">): Promise<void> {
  try {
    await withTenant(orgId, async (tx) => notify(tx, orgId, [...new Set([to.sentBy, ...(await handoverAudience(tx, orgId, to.projectId))])], { ...n, href: `/app/contracts/${contractId}` }));
  } catch (error) {
    console.error("Contract alert failed", error instanceof Error ? error.message : "unknown");
  }
}
