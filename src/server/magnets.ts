/** Sending what people asked for on the website, and the follow-up emails for those who wanted them. */
import "server-only";
import { COMPANY_LINE } from "@/core/company";
import { MAGNET_INFO, SERIES, type MagnetId } from "@/core/magnets/magnets";
import { ukToday } from "@/core/payment-plan";
import { withPlatform } from "@/db";
import { claimFollowUps, endSeries, forgetOldLeads, retryFollowUp } from "@/db/magnets";
import { people } from "@/db/platform";
import { LEGAL } from "@/lib/content/legal";
import { emailConfigured, sendEmail } from "./email";

const US = { name: "Builder OS", brandColour: "#DB6235" };

/** Their link. Sent because they asked, so it goes whether or not they want the tips. */
export function sendMagnet(origin: string, to: string, magnet: MagnetId, requestToken: string, firstName?: string) {
  const info = MAGNET_INFO[magnet];
  return sendEmail({
    marketing: true,
    to,
    replyTo: LEGAL.supportEmail,
    subject: info.subject,
    content: {
      company: US,
      preheader: info.intro.slice(0, 120),
      heading: info.name,
      paragraphs: [...(firstName ? [`Hi ${firstName},`] : []), info.intro],
      button: { label: info.button, href: `${origin}/free/${requestToken}` },
      footer: `You're getting this because someone typed this address on builder-os.co.uk. If it wasn't you, ignore it and you won't hear from us again. ${COMPANY_LINE}`,
    },
  });
}

export type MarketingRun = { sent: number; failed: number; joined: number; forgotten: number };

/** The daily run. Anyone who has since joined Builder OS stops getting emails about trying it. */
export async function runMarketingEmails(origin: string, now = new Date()): Promise<MarketingRun> {
  const run: MarketingRun = { sent: 0, failed: 0, joined: 0, forgotten: await withPlatform((tx) => forgetOldLeads(tx, now)) };
  if (!emailConfigured()) return run;
  const { due, members } = await withPlatform(async (tx) => {
    const due = await claimFollowUps(tx, now);
    const members = due.length ? new Set((await people(tx, ukToday(now))).map((p) => p.email?.toLowerCase())) : new Set<string | undefined>();
    return { due, members };
  });
  for (const d of due) {
    if (members.has(d.email)) {
      await withPlatform((tx) => endSeries(tx, d.leadId));
      run.joined++;
      continue;
    }
    const mail = SERIES[d.series][d.step]!;
    const result = await sendEmail({
      marketing: true,
      to: d.email,
      replyTo: LEGAL.supportEmail,
      subject: mail.subject,
      headers: { "List-Unsubscribe": `<${origin}/api/unsubscribe/${d.token}>`, "List-Unsubscribe-Post": "List-Unsubscribe=One-Click" },
      content: {
        company: US,
        preheader: mail.paragraphs[0]!.slice(0, 120),
        heading: mail.subject,
        paragraphs: [...(d.firstName ? [`Hi ${d.firstName},`] : []), ...mail.paragraphs],
        button: { label: mail.button.label, href: `${origin}${mail.button.path}` },
        footer: `${COMPANY_LINE} You're getting this because you asked for tips on builder-os.co.uk. Don't want these emails?`,
        unsubscribe: `${origin}/unsubscribe/${d.token}`,
      },
    });
    if (result.ok) run.sent++;
    else {
      run.failed++;
      if (result.retry) await withPlatform((tx) => retryFollowUp(tx, d, now));
    }
  }
  return run;
}
