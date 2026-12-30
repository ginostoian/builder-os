import type { Metadata } from "next";
import Link from "next/link";
import { ChevronRight, ExternalLink, Plus } from "lucide-react";
import { AdminShell } from "@/components/admin/admin-shell";
import { num } from "@/components/admin/format";
import { RoadmapSuggestions } from "@/components/admin/roadmap-suggestions";
import { Panel, ScreenTitle } from "@/components/app/app-shell";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { ROADMAP_COLUMNS, ROADMAP_LABEL } from "@/core/roadmap";
import { starterLeft } from "@/core/roadmap-starter";
import { requirePlatformAdmin } from "@/auth/platform-admin";
import { withPlatform } from "@/db";
import { platformFeedback } from "@/db/feedback";
import { allItems, voteCounts } from "@/db/roadmap";

export const metadata: Metadata = { title: "Roadmap" };

export default async function AdminRoadmapPage() {
  const me = await requirePlatformAdmin();
  const [items, votes, feedback] = await withPlatform(async (tx) => [await allItems(tx), await voteCounts(tx), await platformFeedback(tx)] as const);
  return (
    <AdminShell active="roadmap" who={me.email}>
      <ScreenTitle title="Roadmap" subtitle="What you publish shows on the website and in the app. Finished items become What's new.">
        <Button asChild variant="secondary">
          <Link href="/roadmap" target="_blank">
            <ExternalLink />
            See the public page
          </Link>
        </Button>
        <Button asChild>
          <Link href="/admin/roadmap/new">
            <Plus />
            Add an item
          </Link>
        </Button>
      </ScreenTitle>
      <RoadmapSuggestions items={starterLeft(items.map((i) => i.title))} open={items.length === 0} />
      {[...ROADMAP_COLUMNS, "done" as const].map((c) => {
        const list = items.filter((i) => i.status === c).sort((a, b) => (c === "done" ? 0 : (votes.get(b.id) ?? 0) - (votes.get(a.id) ?? 0)));
        return (
          <Panel key={c} className="overflow-hidden">
            <h2 className="px-4 pt-3.5 pb-3 font-semibold">
              {ROADMAP_LABEL[c]} <span className="font-normal text-subtle tabular">{list.length || ""}</span>
            </h2>
            {list.length === 0 ? (
              <p className="px-4 pb-4 text-ink-2">Nothing here yet.</p>
            ) : (
              <ul className="divide-y divide-hairline border-t border-hairline">
                {list.map((i) => {
                  const asked = feedback.filter((f) => f.roadmapItemId === i.id).length;
                  return (
                    <li key={i.id}>
                      <Link href={`/admin/roadmap/${i.id}`} className="flex items-center gap-3 px-4 py-2.5 hover:bg-hover">
                        <span className="min-w-0 flex-1">
                          <span className="block truncate font-medium">{i.title}</span>
                          <span className="block text-[12px] text-subtle">
                            {i.area} · {num(votes.get(i.id) ?? 0)} {votes.get(i.id) === 1 ? "vote" : "votes"} · {num(asked)} linked {asked === 1 ? "report" : "reports"}
                          </span>
                        </span>
                        <Badge tone={i.published ? "green" : "grey"}>{i.published ? "Published" : "Hidden"}</Badge>
                        <ChevronRight className="size-4 text-faint-2" />
                      </Link>
                    </li>
                  );
                })}
              </ul>
            )}
          </Panel>
        );
      })}
    </AdminShell>
  );
}
