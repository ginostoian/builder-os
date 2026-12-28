import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { Panel, ScreenTitle } from "@/components/app/app-shell";
import { LiveAppShell } from "@/components/app/live-app-shell";
import { FeedbackForm } from "@/components/feedback/feedback-form";
import { FeedbackList } from "@/components/feedback/feedback-list";
import { feedbackHome, type FeedbackParams } from "@/server/feedback-pages";

export const metadata: Metadata = { title: "Bugs and requests" };

export default async function FeedbackPage({ searchParams }: { searchParams: FeedbackParams }) {
  const { rows, everyone, kind, from, support } = await feedbackHome(searchParams);
  return (
    <LiveAppShell active="feedback" crumbs={["Help", "Bugs and requests"]}>
      <div className="flex min-h-0 flex-1 flex-col gap-4 overflow-auto bg-surface-2 px-4 py-[18px] lg:px-6">
        <ScreenTitle title="Report a bug or request a feature" subtitle="It comes straight to the people who build Builder OS. We'll answer here and by email." />
        <div className="grid items-start gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
          <Panel className="p-5">{support ? <p className="text-ink-2">You&apos;re helping this company, so you can&apos;t send feedback as them.</p> : <FeedbackForm key={kind} initialKind={kind} from={from} base="/app/feedback" />}</Panel>
          <div className="flex flex-col gap-4">
            <Panel className="overflow-hidden">
              <h2 className="px-4 pt-4 pb-3 font-semibold">{everyone ? "What your company has sent" : "What you've sent"}</h2>
              <FeedbackList rows={rows} base="/app/feedback" showPeople={everyone} />
            </Panel>
            <Link href="/app/roadmap" className="flex items-center gap-3 rounded-xl bg-card p-4 shadow-ring hover:bg-hover">
              <span className="flex-1">
                <span className="block font-medium">See what&apos;s coming</span>
                <span className="text-ink-2">Vote for what you&apos;d like next on the roadmap.</span>
              </span>
              <ArrowRight className="size-4 text-subtle" />
            </Link>
          </div>
        </div>
      </div>
    </LiveAppShell>
  );
}
