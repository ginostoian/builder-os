import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { requirePermission, withSession } from "@/auth/session";
import { LiveAppShell } from "@/components/app/live-app-shell";
import { TemplateEditor } from "@/components/contracts/template-editor";
import { id as uuid } from "@/core/schemas";
import { getContractTemplate } from "@/db/contracts";
import { hasFeature } from "@/server/plan";

export const metadata: Metadata = { title: "Contract template" };

export default async function TemplatePage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<Record<"read" | "found" | "pictures", string | string[] | undefined>> }) {
  const session = await requirePermission("contracts.edit");
  if (!(await hasFeature("contracts"))) return <LiveAppShell active="contracts">{null}</LiveAppShell>;
  const { id } = await params;
  if (!uuid.safeParse(id).success) notFound();
  const t = await withSession(session, (tx) => getContractTemplate(tx, session.orgId, id));
  if (!t) notFound();
  const q = await searchParams;
  const how = q.read === "all" || q.read === "part" || q.read === "none" ? q.read : null;
  return (
    <LiveAppShell active="contracts" crumbs={["Contracts", t.name]}>
      <TemplateEditor key={t.id} template={{ id: t.id, name: t.name, kind: t.kind, doc: t.doc, revision: t.revision }} read={how ? { how, pictures: q.pictures === "1", found: Math.min(20, Number.parseInt(String(q.found), 10) || 0) } : undefined} />
    </LiveAppShell>
  );
}
