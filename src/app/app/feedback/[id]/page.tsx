import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { ScreenTitle } from "@/components/app/app-shell";
import { LiveAppShell } from "@/components/app/live-app-shell";
import { FeedbackReply } from "@/components/feedback/feedback-reply";
import { FeedbackThread } from "@/components/feedback/feedback-thread";
import { isOpen } from "@/core/feedback";
import { feedbackThread } from "@/server/feedback-pages";

export const metadata: Metadata = { title: "Bugs and requests" };

export default async function FeedbackDetailPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ sent?: string }> }) {
  const { id } = await params;
  const t = await feedbackThread(id);
  const { sent } = await searchParams;
  return (
    <LiveAppShell active="feedback" crumbs={["Bugs and requests", t.title]}>
      <div className="flex min-h-0 flex-1 flex-col gap-4 overflow-auto bg-surface-2 px-4 py-[18px] lg:px-6">
        <Link href="/app/feedback" className="flex w-fit items-center gap-1 text-ink-2 hover:text-ink">
          <ArrowLeft className="size-3.5" />
          Bugs and requests
        </Link>
        <div className="flex max-w-[720px] flex-col gap-4">
          <ScreenTitle title={t.title} />
          {sent && t.messages.length === 0 && <p role="status" className="rounded-xl bg-success-soft px-4 py-3 text-success">Thank you, we&apos;ve got it. We&apos;ll answer here and by email.</p>}
          <FeedbackThread t={t} />
          <FeedbackReply id={id} closed={!isOpen(t.status)} />
        </div>
      </div>
    </LiveAppShell>
  );
}
