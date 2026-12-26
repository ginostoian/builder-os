import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { Panel } from "@/components/app/app-shell";
import { STAGES, STAGE_IDS, type Attention, type Stage } from "@/core/usage";
import { cn } from "@/lib/utils";
import { ShareBar } from "./charts";
import { dayMonth, num, pct } from "./format";

export const STAGE_STYLE: Record<Stage, string> = { new: "bg-info", stuck: "bg-faint", active: "bg-success", slipping: "bg-warning", quiet: "bg-danger" };

export function StageBadge({ stage }: { stage: Stage }) {
  return (
    <span className="flex items-center gap-1.5 whitespace-nowrap" title={STAGES[stage].hint}>
      <span className={cn("size-2 flex-none rounded-full", STAGE_STYLE[stage])} />
      {STAGES[stage].label}
    </span>
  );
}

export function StagesBar({ stages }: { stages: Record<Stage, number> }) {
  return <ShareBar parts={STAGE_IDS.map((s) => ({ label: STAGES[s].label, value: stages[s], className: STAGE_STYLE[s] }))} />;
}

export function AttentionList({ items, limit }: { items: Attention[]; limit?: number }) {
  if (!items.length) return <p className="text-ink-2">Nobody needs chasing right now.</p>;
  const shown = limit ? items.slice(0, limit) : items;
  return (
    <>
      <ul className="flex flex-col">
        {shown.map((a) => (
          <li key={a.companyId} className="border-t border-line first:border-0">
            <Link href={`/admin/companies/${a.companyId}`} className="group -mx-2 flex items-start gap-2.5 rounded-md px-2 py-2.5 hover:bg-hover">
              <span className={cn("mt-1.5 size-2 flex-none rounded-full", a.urgency === 1 ? "bg-danger" : a.urgency === 2 ? "bg-warning" : "bg-faint")} />
              <span className="min-w-0 flex-1">
                <span className="font-medium">{a.name}</span> <span className="text-ink-2">{a.reason}</span>
                <span className="block text-[12px] text-subtle">{a.action}</span>
              </span>
              <ArrowRight className="mt-0.5 size-3.5 flex-none text-faint group-hover:text-ink" />
            </Link>
          </li>
        ))}
      </ul>
      {items.length > shown.length && <p className="mt-2 text-[12px] text-subtle">And {items.length - shown.length} more, less urgent.</p>}
    </>
  );
}

export type Bar = { key: string; label: string; value: number; share: number | null; note?: string; mark?: boolean };

/** Rows with a bar for their share of a whole, and the count beside it. */
export function BarRows({ rows, empty = "Nothing yet." }: { rows: Bar[]; empty?: string }) {
  if (!rows.length) return <p className="text-ink-2">{empty}</p>;
  return (
    <ul className="flex flex-col gap-2.5 text-[12.5px]">
      {rows.map((r) => (
        <li key={r.key}>
          <div className="flex items-baseline gap-2">
            <span className={cn("min-w-0 flex-1 truncate", r.mark && "font-medium text-danger")}>{r.label}</span>
            {r.note && <span className="text-[11.5px] text-subtle">{r.note}</span>}
            <span className="font-medium tabular">{num(r.value)}</span>
            <span className="w-9 text-right text-subtle tabular">{pct(r.share, 0)}</span>
          </div>
          <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-line">
            <div className={cn("h-full rounded-full", r.mark ? "bg-danger" : "bg-brand/75")} style={{ width: `${Math.min(100, (r.share ?? 0) * 100)}%` }} />
          </div>
        </li>
      ))}
    </ul>
  );
}

export function Card({ title, note, children, className }: { title: string; note?: string; children: React.ReactNode; className?: string }) {
  return (
    <Panel className={cn("p-4", className)}>
      <h2 className="font-semibold">{title}</h2>
      {note && <p className="mt-0.5 text-[12.5px] text-subtle">{note}</p>}
      <div className="mt-3.5">{children}</div>
    </Panel>
  );
}

/** Shown where detailed usage would be, until it's switched on. */
export function DetailOff({ from, what }: { from: string | null; what: string }) {
  return (
    <div className="rounded-lg bg-surface-2 px-3.5 py-3 text-[12.5px] leading-[1.5] text-ink-2">
      {from ? (
        <p>
          {what} starts on {dayMonth(from)}.
        </p>
      ) : (
        <>
          <p className="font-medium text-ink">{what} is off</p>
          <p className="mt-0.5">
            Your privacy policy promises company Admins an email before a change like this.{" "}
            <Link href="/admin/people#turn-on" className="underline underline-offset-2 hover:text-ink">
              How to turn it on
            </Link>
          </p>
        </>
      )}
    </div>
  );
}

const DAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
/** Weekday by hour, darker when more people are using it. */
export function HourMap({ hours }: { hours: { weekday: number; hour: number; people: number }[] }) {
  if (!hours.length) return <p className="text-ink-2">Nothing yet.</p>;
  const max = Math.max(...hours.map((h) => h.people));
  const at = new Map(hours.map((h) => [`${h.weekday}:${h.hour}`, h.people]));
  return (
    <div className="overflow-x-auto">
      <table className="w-full min-w-[520px] table-fixed border-separate border-spacing-[2px] text-[10.5px] text-subtle">
        <thead>
          <tr>
            <th className="w-9" />
            {Array.from({ length: 24 }, (_, h) => (
              <th key={h} className="font-normal">
                {h % 3 === 0 ? h : ""}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {DAYS.map((d, i) => (
            <tr key={d}>
              <th className="pr-1 text-left font-normal">{d}</th>
              {Array.from({ length: 24 }, (_, h) => {
                const n = at.get(`${i + 1}:${h}`) ?? 0;
                return (
                  <td key={h} title={`${d} ${h}:00, ${n}`} className="relative h-5 overflow-hidden rounded-[3px] bg-line p-0">
                    <span className="absolute inset-0 bg-brand" style={{ opacity: n ? 0.15 + 0.85 * (n / max) : 0 }} />
                    <span className="sr-only">{n}</span>
                  </td>
                );
              })}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
