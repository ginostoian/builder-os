import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ChevronLeft } from "lucide-react";
import { requirePermission, withSession } from "@/auth/session";
import { PrintButton } from "@/components/portal/print-button";
import { SafetyDocument, SafetySignatures } from "@/components/safety/safety-document";
import { id as uuid } from "@/core/schemas";
import { getSafetyIssue } from "@/db/safety";
import { hasFeature } from "@/server/plan";

export const metadata: Metadata = { title: "Safety document" };

/** An issued version with its signatures, ready to print, save as a PDF or show an inspector. */
export default async function SafetyIssuePage({ params }: { params: Promise<{ issueId: string }> }) {
  const session = await requirePermission("app.office");
  const { issueId } = await params;
  if (!uuid.safeParse(issueId).success || !(await hasFeature("projects"))) notFound();
  const issue = await withSession(session, (tx) => getSafetyIssue(tx, session.orgId, issueId));
  if (!issue) notFound();
  return (
    <div className="min-h-screen bg-muted dark:bg-background text-[13.5px] print:bg-white">
      <header className="flex h-[60px] items-center gap-3 border-b border-hairline bg-card px-4 sm:px-10 print:hidden">
        <Link href={`/app/projects/${issue.projectId}?view=safety`} className="flex items-center gap-1 text-ink-2 hover:text-ink">
          <ChevronLeft className="size-4" />
          {issue.snapshot.project.name}
        </Link>
        <span className="flex-1" />
        <PrintButton />
      </header>
      <main className="mx-auto max-w-[800px] px-4 py-6 sm:py-8 print:max-w-none print:p-0">
        {!issue.latest && <p className="mb-3 rounded-[10px] bg-warning-soft px-4 py-2.5 text-warning">This version has been replaced by a newer one.</p>}
        <div className="light rounded-[14px] bg-card px-6 py-6 shadow-ring sm:px-9 sm:py-8 print:rounded-none print:p-0 print:shadow-none">
          <SafetyDocument snapshot={issue.snapshot} issuedAt={issue.issuedAt} />
          <section className="mt-7 break-inside-avoid border-t border-hairline pt-5">
            <h2 className="mb-1 font-semibold">Read and signed by</h2>
            <SafetySignatures signatures={issue.signatures} />
            <p className="mt-3 font-mono text-[10.5px] break-all text-subtle">Ref {issue.contentHash.slice(0, 16)}</p>
          </section>
        </div>
      </main>
    </div>
  );
}
