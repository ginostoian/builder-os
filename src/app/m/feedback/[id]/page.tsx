import type { Metadata } from "next";
import { FeedbackReply } from "@/components/feedback/feedback-reply";
import { FeedbackThread } from "@/components/feedback/feedback-thread";
import { SiteFrame } from "@/components/site/site-frame";
import { isOpen } from "@/core/feedback";
import { requirePermission } from "@/auth/session";
import { feedbackThread } from "@/server/feedback-pages";

export const metadata: Metadata = { title: "Report a problem" };

export default async function SiteFeedbackDetailPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ sent?: string }> }) {
  await requirePermission("site.app");
  const { id } = await params;
  const t = await feedbackThread(id);
  const { sent } = await searchParams;
  return (
    <SiteFrame title={t.title} back="/m/feedback">
      {sent && t.messages.length === 0 && <p role="status" className="rounded-2xl bg-success-soft px-4 py-3 text-success">Thank you, we&apos;ve got it.</p>}
      <FeedbackThread t={t} />
      <FeedbackReply id={id} closed={!isOpen(t.status)} touch />
    </SiteFrame>
  );
}
