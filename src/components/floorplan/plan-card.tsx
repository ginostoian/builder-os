import Link from "next/link";
import { formatArea } from "@/core/floorplan/geometry";
import type { PlanDoc } from "@/core/floorplan/plan";
import { planTotals } from "@/core/floorplan/rooms";
import { PlanSvg } from "./plan-svg";

const day = new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "Europe/London" });

export function PlanCard({ plan }: { plan: { id: string; name: string; content: PlanDoc; updatedAt: Date; projectName: string | null; clientName: string | null } }) {
  const t = planTotals(plan.content);
  return (
    <Link href={`/app/floor-plans/${plan.id}`} className="flex flex-col overflow-hidden rounded-xl bg-card shadow-card-soft transition-shadow duration-[120ms] hover:shadow-pop focus-visible:shadow-[0_0_0_1.5px_var(--ink)] focus-visible:outline-none">
      <span className="flex h-[168px] items-center justify-center border-b border-hairline p-3">
        {plan.content.walls.length + plan.content.items.length > 0 ? <PlanSvg doc={plan.content} width={260} height={144} className="size-full" /> : <span className="text-subtle">Nothing drawn yet</span>}
      </span>
      <span className="flex flex-col gap-0.5 px-3.5 py-3">
        <span className="truncate font-semibold tracking-[-0.01em]">{plan.name}</span>
        <span className="truncate text-xs text-subtle">
          {[plan.projectName ?? plan.clientName, t.rooms > 0 && `${t.rooms} ${t.rooms === 1 ? "room" : "rooms"}, ${formatArea(t.floor)}`, day.format(plan.updatedAt)].filter(Boolean).join(" · ")}
        </span>
      </span>
    </Link>
  );
}
