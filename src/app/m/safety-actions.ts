"use server";

import { revalidatePath } from "next/cache";
import { withSession } from "@/auth/session";
import { safetySignInput } from "@/core/safety";
import { SafetyError, getSafetyIssue, signSafetyIssue } from "@/db/safety";
import { isMyJob } from "@/db/site";
import { SITE_MESSAGES, siteMe } from "@/server/site-me";
import type { SiteActionResult } from "./actions";

/** Sign a safety document: for myself, or for someone reading it on my phone. */
export async function signSafetyAction(input: unknown): Promise<SiteActionResult> {
  const p = safetySignInput.safeParse(input);
  if (!p.success) return { ok: false, message: "Type the full name and tick the box." };
  const m = await siteMe();
  if ("ok" in m) return m;
  const orgId = m.session.orgId;
  try {
    const result = await withSession(m.session, async (tx): Promise<SiteActionResult> => {
      const issue = await getSafetyIssue(tx, orgId, p.data.issueId);
      if (!issue || !(await isMyJob(tx, orgId, m, issue.projectId))) return { ok: false, message: SITE_MESSAGES.not_yours };
      await signSafetyIssue(tx, orgId, { issueId: issue.id, workerId: p.data.self ? m.workerId : null, memberId: m.memberId, fullName: p.data.fullName, company: p.data.company });
      return { ok: true };
    });
    revalidatePath("/m", "layout");
    revalidatePath("/app/projects", "layout");
    return result;
  } catch (error) {
    if (error instanceof SafetyError)
      return { ok: false, message: error.reason === "superseded" ? "This has been replaced by a newer version. Go back to the job and open the latest one." : error.reason === "already_signed" ? "You've already signed this one." : SITE_MESSAGES.not_found };
    throw error;
  }
}
