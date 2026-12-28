import Link from "next/link";
import { Bug, ChevronRight, Lightbulb } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { FEEDBACK_KIND_LABEL, FEEDBACK_TONE, feedbackStatusLabel, type FeedbackKind, type FeedbackStatus } from "@/core/feedback";

export type FeedbackListRow = { id: string; kind: FeedbackKind; title: string; status: FeedbackStatus; createdAt: Date; person: string; replies: number };
export const feedbackDay = (d: Date) => new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "Europe/London" }).format(d);

export const FeedbackIcon = ({ kind, className }: { kind: FeedbackKind; className?: string }) => (kind === "bug" ? <Bug aria-label={FEEDBACK_KIND_LABEL.bug} className={className} /> : <Lightbulb aria-label={FEEDBACK_KIND_LABEL.idea} className={className} />);

export function FeedbackList({ rows, base, showPeople }: { rows: FeedbackListRow[]; base: string; showPeople?: boolean }) {
  if (rows.length === 0) return <p className="px-4 pb-4 text-ink-2">Nothing yet. What you send us shows here, with our answers.</p>;
  return (
    <ul className="divide-y divide-hairline border-t border-hairline">
      {rows.map((r) => (
        <li key={r.id}>
          <Link href={`${base}/${r.id}`} className="flex min-h-12 items-center gap-3 px-4 py-2.5 hover:bg-hover">
            <FeedbackIcon kind={r.kind} className="size-4 flex-none text-subtle" />
            <span className="min-w-0 flex-1">
              <span className="block truncate font-medium">{r.title}</span>
              <span className="block text-[12px] text-subtle">
                {feedbackDay(r.createdAt)}
                {showPeople && ` · ${r.person}`}
                {r.replies > 0 && ` · ${r.replies} ${r.replies === 1 ? "reply" : "replies"}`}
              </span>
            </span>
            <Badge tone={FEEDBACK_TONE[r.status]}>{feedbackStatusLabel(r.kind, r.status)}</Badge>
            <ChevronRight className="size-4 flex-none text-faint-2" />
          </Link>
        </li>
      ))}
    </ul>
  );
}
