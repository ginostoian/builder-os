import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { requirePermission, withSession } from "@/auth/session";
import { LiveAppShell } from "@/components/app/live-app-shell";
import { SafetyEditor } from "@/components/app/projects/safety-editor";
import { can } from "@/core/roles";
import { id as uuid } from "@/core/schemas";
import { getSafetyDocument } from "@/db/safety";

export const metadata: Metadata = { title: "Safety document" };

export default async function SafetyDocumentPage({ params }: { params: Promise<{ id: string; documentId: string }> }) {
  const session = await requirePermission("app.office");
  const { id, documentId } = await params;
  if (!uuid.safeParse(id).success || !uuid.safeParse(documentId).success) notFound();
  const doc = await withSession(session, (tx) => getSafetyDocument(tx, session.orgId, documentId));
  if (!doc || doc.projectId !== id) notFound();
  const latest = doc.issues.at(0);
  return (
    <LiveAppShell active="board" crumbs={[doc.projectName, doc.title]}>
      <SafetyEditor
        projectId={id}
        documentId={doc.id}
        kind={doc.kind}
        title={doc.title}
        content={doc.content}
        issued={latest ? { id: latest.id, version: latest.version } : null}
        canEdit={can(session.role, "projects.edit")}
      />
    </LiveAppShell>
  );
}
