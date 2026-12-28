import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { AdminShell } from "@/components/admin/admin-shell";
import { RoadmapForm } from "@/components/admin/roadmap-form";
import { Panel, ScreenTitle } from "@/components/app/app-shell";
import { ukToday } from "@/core/payment-plan";
import { id as uuid } from "@/core/schemas";
import { requirePlatformAdmin } from "@/auth/platform-admin";
import { withPlatform, withTenant } from "@/db";
import { getFeedback } from "@/db/feedback";
import { getItem } from "@/db/roadmap";

export const metadata: Metadata = { title: "Roadmap item" };

export default async function AdminRoadmapItemPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ org?: string; feedback?: string }> }) {
  const me = await requirePlatformAdmin();
  const { id } = await params;
  const { org, feedback } = await searchParams;
  const from = id === "new" && org && feedback && uuid.safeParse(org).success && uuid.safeParse(feedback).success ? { orgId: org, feedbackId: feedback } : undefined;
  const item = id === "new" ? null : uuid.safeParse(id).success ? await withPlatform((tx) => getItem(tx, id)) : undefined;
  if (item === undefined) notFound();
  const source = from ? await withTenant(from.orgId, (tx) => getFeedback(tx, from.orgId, from.feedbackId)) : null;
  return (
    <AdminShell active="roadmap" who={me.email}>
      <Link href="/admin/roadmap" className="flex items-center gap-1.5 self-start text-[12px] text-ink-2 hover:text-ink">
        <ArrowLeft className="size-3.5" />
        Roadmap
      </Link>
      <ScreenTitle title={item ? item.title : "Add to the roadmap"} subtitle={source ? `From ${source.person}'s request. Write it for everyone: leave out names and anything private.` : undefined} />
      <Panel className="max-w-[720px] p-5">
        <RoadmapForm
          id={item?.id ?? null}
          from={source ? from : undefined}
          today={ukToday()}
          initial={item ? { title: item.title, summary: item.summary, area: item.area, status: item.status, published: item.published, shippedOn: item.shippedOn ?? "", link: item.link ?? "" } : { title: source?.title ?? "", summary: "", area: "Everything else", status: "considering", published: false, shippedOn: "", link: "" }}
        />
      </Panel>
    </AdminShell>
  );
}
