import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { requirePermission, withSession } from "@/auth/session";
import { SafetyDocument } from "@/components/safety/safety-document";
import { SignSafety } from "@/components/safety/sign-safety";
import { SiteFrame, SiteHeading } from "@/components/site/site-frame";
import { SiteLocked } from "@/components/site/site-locked";
import { can } from "@/core/roles";
import { SAFETY_SHORT } from "@/core/safety";
import { id as uuid } from "@/core/schemas";
import { getSafetyIssue } from "@/db/safety";
import { isMyJob, workerForMember } from "@/db/site";
import { hasFeature } from "@/server/plan";

export const metadata: Metadata = { title: "Read and sign" };

/** A safety document on a phone: read it, sign it, and let others on site sign too. */
export default async function SiteSafetyPage({ params }: { params: Promise<{ issueId: string }> }) {
  const session = await requirePermission("site.app");
  if (!(await hasFeature("site_app"))) return <SiteLocked office={can(session.role, "app.office")} />;
  const { issueId } = await params;
  if (!uuid.safeParse(issueId).success) notFound();
  const data = await withSession(session, async (tx) => {
    const worker = await workerForMember(tx, session.orgId, session.memberId);
    const issue = worker && (await getSafetyIssue(tx, session.orgId, issueId));
    if (!issue || !(await isMyJob(tx, session.orgId, { workerId: worker.id, memberId: session.memberId }, issue.projectId))) return null;
    return { worker, issue };
  });
  if (!data) notFound();
  const { issue, worker } = data;
  return (
    <SiteFrame eyebrow={issue.snapshot.project.name} title={SAFETY_SHORT[issue.snapshot.kind]} back={`/m/jobs/${issue.projectId}`} office={can(session.role, "app.office")} sync={{ memberId: session.memberId }}>
      {!issue.latest && (
        <p className="rounded-2xl bg-warning-soft px-4 py-3 text-warning">
          This version has been replaced.{" "}
          <Link href={`/m/jobs/${issue.projectId}`} className="font-medium underline underline-offset-2">
            Open the latest from the job
          </Link>
          .
        </p>
      )}
      <div className="light rounded-2xl bg-card p-4 shadow-ring">
        <SafetyDocument snapshot={issue.snapshot} issuedAt={issue.issuedAt} />
      </div>
      {issue.latest && <SignSafety issueId={issue.id} myName={worker.name} signed={issue.signatures.some((s) => s.workerId === worker.id)} />}
      {issue.signatures.length > 0 && (
        <>
          <SiteHeading title="Signed by" />
          <p className="px-1 text-ink-2">{issue.signatures.map((s) => s.fullName).join(", ")}</p>
        </>
      )}
    </SiteFrame>
  );
}
