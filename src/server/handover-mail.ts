/** Emails around the end of a job: asking the client to sign it off, and telling the team what they did. */
import "server-only";
import { and, eq } from "drizzle-orm";
import { withSession, type Session } from "@/auth/session";
import type { NewNotification } from "@/core/notifications";
import { withTenant } from "@/db";
import { handoverAudience, portalHandover } from "@/db/handover";
import { notify } from "@/db/notifications";
import { memberEmail } from "@/db/sending";
import { clients, organizations, projectHandovers } from "@/db/schema";
import { emailConfigured, sendEmail, type EmailResult } from "./email";
import { appOrigin, portalHandoverUrl } from "./origin";
import { withSignIn } from "./portal-auth";

export async function emailHandover(session: Session, handoverId: string, token: string): Promise<EmailResult> {
  if (!emailConfigured()) return { ok: false, message: "Email isn't set up yet, so copy the link and send it yourself." };
  const ctx = await withSession(session, async (tx) => {
    const [row] = await tx
      .select({ clientId: clients.id, name: clients.name, email: clients.email })
      .from(projectHandovers)
      .innerJoin(clients, and(eq(clients.orgId, projectHandovers.orgId), eq(clients.id, projectHandovers.clientId)))
      .where(and(eq(projectHandovers.orgId, session.orgId), eq(projectHandovers.id, handoverId)));
    if (!row) return null;
    const [org] = await tx.select({ brandColour: organizations.brandColour }).from(organizations).where(eq(organizations.id, session.orgId));
    return { client: row, brandColour: org.brandColour, handover: (await portalHandover(tx, session.orgId, row.clientId, handoverId))!, replyTo: await memberEmail(tx, session.orgId, session.memberId) };
  });
  if (!ctx) return { ok: false, message: "This was removed somewhere else." };
  if (!ctx.client.email) return { ok: false, message: "This client has no email address, so copy the link and send it yourself." };
  const s = ctx.handover.snapshot;
  const open = s.outstanding.length;
  const subject = `Is everything right? Sign off ${s.project.name}`;
  return sendEmail({
    to: ctx.client.email,
    replyTo: ctx.replyTo,
    subject,
    content: {
      company: { name: s.company, brandColour: ctx.brandColour },
      preheader: subject,
      heading: "Have a last look round",
      paragraphs: [
        `Hi ${s.client.split(" ")[0]}, we think ${s.project.name} is ${open ? "nearly there" : "finished"}. Before we call it done, please walk round and check you're happy.`,
        open ? `We already have ${open === 1 ? "one thing" : `${open} things`} on our list to put right. If you spot anything else, add it.` : "If something isn't right, add it to the list and we'll sort it. If it's all good, sign it off.",
        ...(s.note ? [s.note] : []),
      ],
      button: { label: "Check and sign off", href: await withSignIn(session.orgId, token, portalHandoverUrl(await appOrigin(), token, handoverId)) },
    },
  });
}

/** Tell whoever runs the job (and the office), in the app. Best effort: never in the client's way. */
export async function notifyHandover(orgId: string, projectId: string, n: Omit<NewNotification, "href">): Promise<void> {
  try {
    await withTenant(orgId, async (tx) => notify(tx, orgId, await handoverAudience(tx, orgId, projectId), { ...n, href: `/app/projects/${projectId}?view=snags` }));
  } catch (error) {
    console.error("Handover alert failed", error instanceof Error ? error.message : "unknown");
  }
}
