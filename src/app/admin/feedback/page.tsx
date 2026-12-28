import type { Metadata } from "next";
import Link from "next/link";
import { AdminShell } from "@/components/admin/admin-shell";
import { ago, num } from "@/components/admin/format";
import { Panel, ScreenTitle } from "@/components/app/app-shell";
import { FeedbackIcon } from "@/components/feedback/feedback-list";
import { Badge } from "@/components/ui/badge";
import { FEEDBACK_TONE, feedbackStatusLabel, isOpen } from "@/core/feedback";
import { cn } from "@/lib/utils";
import { requirePlatformAdmin } from "@/auth/platform-admin";
import { withPlatform } from "@/db";
import { platformFeedback, type FeedbackRow } from "@/db/feedback";

export const metadata: Metadata = { title: "Feedback" };

const VIEWS = {
  waiting: { label: "Needs a reply", keep: (f: FeedbackRow) => f.waiting },
  bug: { label: "Open bugs", keep: (f: FeedbackRow) => f.kind === "bug" && isOpen(f.status) },
  idea: { label: "Open requests", keep: (f: FeedbackRow) => f.kind === "idea" && isOpen(f.status) },
  closed: { label: "Closed", keep: (f: FeedbackRow) => !isOpen(f.status) },
  all: { label: "Everything", keep: () => true },
};
type View = keyof typeof VIEWS;

export default async function AdminFeedbackPage({ searchParams }: { searchParams: Promise<{ view?: string }> }) {
  const me = await requirePlatformAdmin();
  const { view: asked } = await searchParams;
  const view: View = asked && Object.hasOwn(VIEWS, asked) ? (asked as View) : "waiting";
  const all = await withPlatform(platformFeedback);
  const rows = all.filter(VIEWS[view].keep);
  const now = new Date();
  return (
    <AdminShell active="feedback" who={me.email}>
      <ScreenTitle title="Feedback" subtitle="Bugs and feature requests from inside the app. Your answers show there, and go out by email." />
      <nav aria-label="Show" className="flex flex-wrap gap-1">
        {(Object.keys(VIEWS) as View[]).map((v) => (
          <Link key={v} href={v === "waiting" ? "/admin/feedback" : `/admin/feedback?view=${v}`} aria-current={v === view ? "page" : undefined} className={cn("flex h-8 items-center gap-1.5 rounded-md px-2.5", v === view ? "bg-card font-medium shadow-ring" : "text-ink-2 hover:text-ink")}>
            {VIEWS[v].label}
            <span className="text-[11.5px] text-subtle tabular">{num(all.filter(VIEWS[v].keep).length)}</span>
          </Link>
        ))}
      </nav>
      <Panel className="overflow-hidden">
        {rows.length === 0 ? (
          <p className="px-4 py-8 text-center text-ink-2">{view === "waiting" ? "You're up to date." : "Nothing here."}</p>
        ) : (
          <ul className="divide-y divide-hairline">
            {rows.map((f) => (
              <li key={f.id}>
                <Link href={`/admin/feedback/${f.orgId}/${f.id}`} className="flex items-center gap-3 px-4 py-2.5 hover:bg-hover">
                  <FeedbackIcon kind={f.kind} className="size-4 flex-none text-subtle" />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate font-medium">{f.title}</span>
                    <span className="block truncate text-[12px] text-subtle">
                      {f.person}, {f.company} · {ago(f.lastAt, now)}
                    </span>
                  </span>
                  {f.roadmapItemId && <span className="text-[12px] text-subtle max-sm:hidden">On the roadmap</span>}
                  <Badge tone={FEEDBACK_TONE[f.status]}>{feedbackStatusLabel(f.kind, f.status)}</Badge>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </Panel>
    </AdminShell>
  );
}
