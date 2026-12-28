import Link from "next/link";
import { ArrowRight, Hammer, ListChecks, Lightbulb } from "lucide-react";
import { ROADMAP_COLUMNS, ROADMAP_LABEL, ROADMAP_NOTE } from "@/core/roadmap";
import type { RoadmapItem } from "@/db/roadmap";
import { cn } from "@/lib/utils";
import { VoteButton } from "./vote-button";

const ICON = { building: Hammer, planned: ListChecks, considering: Lightbulb };

/** What's coming, in three columns. `votes`: only in the app, where people can vote. */
export function RoadmapBoard({ items, votes }: { items: RoadmapItem[]; votes?: { counts: Map<string, number>; mine: string[]; canVote: boolean } }) {
  return (
    <div className="grid items-start gap-4 lg:grid-cols-3">
      {ROADMAP_COLUMNS.map((c) => {
        const Icon = ICON[c];
        const list = items.filter((i) => i.status === c).sort((a, b) => (votes?.counts.get(b.id) ?? 0) - (votes?.counts.get(a.id) ?? 0));
        return (
          <section key={c} aria-label={ROADMAP_LABEL[c]} className="rounded-2xl bg-surface p-3 shadow-ring">
            <div className="flex items-center gap-2 px-1.5 pt-1">
              <Icon className={cn("size-4", c === "building" ? "text-brand" : "text-subtle")} />
              <h2 className="text-[15px] font-semibold">{ROADMAP_LABEL[c]}</h2>
              <span className="text-subtle tabular">{list.length || ""}</span>
            </div>
            <p className="px-1.5 pt-0.5 pb-3 text-[13px] text-ink-2">{ROADMAP_NOTE[c]}</p>
            <ul className="flex flex-col gap-2">
              {list.map((i) => (
                <li key={i.id} className="flex gap-3 rounded-xl bg-card p-3.5 shadow-ring">
                  <div className="min-w-0 flex-1">
                    <div className="text-[12px] text-subtle">{i.area}</div>
                    <h3 className="text-[14.5px] leading-snug font-medium">{i.title}</h3>
                    {i.summary && <p className="mt-1 text-[13.5px] leading-[1.5] whitespace-pre-wrap text-ink-2">{i.summary}</p>}
                  </div>
                  {votes && <VoteButton itemId={i.id} title={i.title} count={votes.counts.get(i.id) ?? 0} mine={votes.mine.includes(i.id)} disabled={!votes.canVote} />}
                </li>
              ))}
              {list.length === 0 && <li className="rounded-xl border border-dashed border-line px-3.5 py-5 text-center text-[13.5px] text-subtle">Nothing here right now.</li>}
            </ul>
          </section>
        );
      })}
    </div>
  );
}

const month = (iso: string) => new Intl.DateTimeFormat("en-GB", { month: "long", year: "numeric", timeZone: "UTC" }).format(new Date(`${iso}T00:00:00Z`));
const day = (iso: string) => new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short", timeZone: "UTC" }).format(new Date(`${iso}T00:00:00Z`));

/** Finished things, newest first, by month. */
export function WhatsNew({ items }: { items: RoadmapItem[] }) {
  const done = items.filter((i) => i.status === "done" && i.shippedOn).sort((a, b) => b.shippedOn!.localeCompare(a.shippedOn!));
  const months = [...new Set(done.map((i) => i.shippedOn!.slice(0, 7)))];
  if (done.length === 0) return <p className="rounded-xl border border-dashed border-line px-4 py-8 text-center text-subtle">Our next update will show here.</p>;
  return (
    <div className="flex flex-col gap-8">
      {months.map((m) => (
        <section key={m} aria-label={month(`${m}-01`)}>
          <h3 className="mb-3 text-[13px] font-medium text-subtle">{month(`${m}-01`)}</h3>
          <ol className="flex flex-col gap-3">
            {done
              .filter((i) => i.shippedOn!.startsWith(m))
              .map((i) => (
                <li key={i.id} className="rounded-2xl bg-card p-4 shadow-ring">
                  <div className="text-[12.5px] text-subtle">
                    {day(i.shippedOn!)} · {i.area}
                  </div>
                  <h4 className="mt-0.5 text-[15.5px] font-semibold">{i.title}</h4>
                  {i.summary && <p className="mt-1 max-w-[680px] leading-[1.6] whitespace-pre-wrap text-ink-2">{i.summary}</p>}
                  {i.link && (
                    <Link href={i.link} className="mt-2 inline-flex items-center gap-1 font-medium text-ink underline-offset-2 hover:underline">
                      See how it works
                      <ArrowRight className="size-3.5" />
                    </Link>
                  )}
                </li>
              ))}
          </ol>
        </section>
      ))}
    </div>
  );
}
