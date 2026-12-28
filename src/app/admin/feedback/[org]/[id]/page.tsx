import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { AdminShell } from "@/components/admin/admin-shell";
import { AnswerFeedback, LinkToRoadmap } from "@/components/admin/feedback-tools";
import { Card } from "@/components/admin/usage-parts";
import { ScreenTitle } from "@/components/app/app-shell";
import { FeedbackThread } from "@/components/feedback/feedback-thread";
import { ROLE_LABELS } from "@/core/roles";
import { ROADMAP_LABEL } from "@/core/roadmap";
import { id as uuid } from "@/core/schemas";
import { requirePlatformAdmin } from "@/auth/platform-admin";
import { withPlatform, withTenant } from "@/db";
import { getFeedback, platformFeedback } from "@/db/feedback";
import { allItems } from "@/db/roadmap";
import { privateUrl } from "@/server/storage";

export const metadata: Metadata = { title: "Feedback" };

export default async function AdminFeedbackDetailPage({ params }: { params: Promise<{ org: string; id: string }> }) {
  const me = await requirePlatformAdmin();
  const { org, id } = await params;
  if (!uuid.safeParse(org).success || !uuid.safeParse(id).success) notFound();
  const f = await withTenant(org, (tx) => getFeedback(tx, org, id));
  if (!f) notFound();
  const [items, all] = await withPlatform(async (tx) => [await allItems(tx), await platformFeedback(tx)] as const);
  const company = all.find((x) => x.orgId === org)?.company ?? "Their company";
  return (
    <AdminShell active="feedback" who={me.email}>
      <Link href="/admin/feedback" className="flex items-center gap-1.5 self-start text-[12px] text-ink-2 hover:text-ink">
        <ArrowLeft className="size-3.5" />
        Feedback
      </Link>
      <ScreenTitle title={f.title} />
      <div className="grid items-start gap-4 lg:grid-cols-[minmax(0,1fr)_320px]">
        <div className="flex flex-col gap-4">
          <FeedbackThread t={{ ...f, files: f.files.map((x) => ({ url: privateUrl(x.key) })) }} ours />
          <AnswerFeedback orgId={org} id={id} kind={f.kind} status={f.status} />
        </div>
        <div className="flex flex-col gap-4">
          <Card title="From">
            <dl className="flex flex-col gap-2 text-[12.5px]">
              <Row label="Person" value={`${f.person} (${ROLE_LABELS[f.role]})`} />
              <div>
                <dt className="text-subtle">Company</dt>
                <dd>
                  <Link href={`/admin/companies/${org}`} className="underline underline-offset-2">
                    {company}
                  </Link>
                </dd>
              </div>
              <Row label="Page" value={f.page ?? "Not known"} />
              <Row label="Using" value={f.device ?? "Not known"} />
            </dl>
          </Card>
          <Card title="Roadmap" note="Linked reports follow the item's status, and they're told when it's done.">
            <LinkToRoadmap orgId={org} id={id} current={f.roadmapItemId} items={items.map((i) => ({ id: i.id, label: `${i.title} (${ROADMAP_LABEL[i.status]}${i.published ? "" : ", not published"})` }))} />
          </Card>
        </div>
      </div>
    </AdminShell>
  );
}

const Row = ({ label, value }: { label: string; value: string }) => (
  <div>
    <dt className="text-subtle">{label}</dt>
    <dd className="break-words">{value}</dd>
  </div>
);
