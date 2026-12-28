import type { Metadata } from "next";
import { FeedbackForm } from "@/components/feedback/feedback-form";
import { FeedbackList } from "@/components/feedback/feedback-list";
import { SiteFrame, SiteHeading } from "@/components/site/site-frame";
import { requirePermission } from "@/auth/session";
import { feedbackHome, type FeedbackParams } from "@/server/feedback-pages";

export const metadata: Metadata = { title: "Report a problem" };

export default async function SiteFeedbackPage({ searchParams }: { searchParams: FeedbackParams }) {
  await requirePermission("site.app");
  const { rows, everyone, kind, from } = await feedbackHome(searchParams);
  return (
    <SiteFrame title="Tell Builder OS" eyebrow="About the app, not the job" back="/m">
      <FeedbackForm initialKind={kind} from={from} base="/m/feedback" touch />
      <SiteHeading title={everyone ? "What your company has sent" : "What you've sent"} />
      <div className="overflow-hidden rounded-2xl bg-card shadow-ring [&>p]:pt-4">
        <FeedbackList rows={rows} base="/m/feedback" showPeople={everyone} />
      </div>
    </SiteFrame>
  );
}
