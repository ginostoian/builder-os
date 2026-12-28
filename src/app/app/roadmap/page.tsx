import type { Metadata } from "next";
import Link from "next/link";
import { Lightbulb } from "lucide-react";
import { ScreenTitle } from "@/components/app/app-shell";
import { LiveAppShell } from "@/components/app/live-app-shell";
import { RoadmapBoard, WhatsNew } from "@/components/roadmap/roadmap-board";
import { SawNews } from "@/components/roadmap/saw-news";
import { Button } from "@/components/ui/button";
import { myVotes, publishedItems, voteCounts } from "@/db/roadmap";
import { requirePermission, withSession } from "@/auth/session";

export const metadata: Metadata = { title: "What's new and what's next" };

export default async function AppRoadmapPage() {
  const s = await requirePermission("app.office");
  const [items, counts, mine] = await withSession(s, async (tx) => [await publishedItems(tx), await voteCounts(tx), await myVotes(tx, s.orgId, s.memberId)] as const);
  return (
    <LiveAppShell active="roadmap" crumbs={["Help", "What's new and what's next"]}>
      {!s.support && <SawNews />}
      <div className="flex min-h-0 flex-1 flex-col gap-6 overflow-auto bg-surface-2 px-4 py-[18px] lg:px-6">
        <ScreenTitle title="What's next" subtitle="What we're working on. Vote for the ones you'd use, and we'll tell you when they're done.">
          <Button asChild variant="secondary">
            <Link href="/app/feedback?kind=idea">
              <Lightbulb />
              Request a feature
            </Link>
          </Button>
        </ScreenTitle>
        <RoadmapBoard items={items} votes={{ counts, mine, canVote: !s.support }} />
        <section id="new" className="flex max-w-[760px] flex-col gap-4 scroll-mt-6">
          <h2 className="text-[19px] font-semibold tracking-[-0.02em]">What&apos;s new</h2>
          <WhatsNew items={items} />
        </section>
      </div>
    </LiveAppShell>
  );
}
