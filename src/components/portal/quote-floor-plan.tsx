import { PlanKey } from "@/components/floorplan/plan-sheet";
import { PlanSvg } from "@/components/floorplan/plan-svg";
import { formatArea } from "@/core/floorplan/geometry";
import { isEmptyPlan, migratePlan } from "@/core/floorplan/plan";
import { findRooms } from "@/core/floorplan/rooms";
import { hasKitchen } from "@/core/kitchen/place";
import type { SnapshotPlan } from "@/core/quote-snapshot";
import { QuoteKitchen } from "./quote-kitchen";

/** A floor plan sent with a quote, as it was on the day. */
export function QuoteFloorPlan({ plan }: { plan: SnapshotPlan }) {
  const doc = migratePlan(plan.doc);
  if (isEmptyPlan(doc)) return null;
  const rooms = findRooms(doc);
  return (
    <section className="rounded-[14px] bg-card px-6 py-5 shadow-ring print:break-inside-avoid print:shadow-none">
      <h2 className="font-semibold">{hasKitchen(doc) ? "Kitchen" : "Floor plan"}: {plan.name}</h2>
      {hasKitchen(doc) && <QuoteKitchen doc={doc} />}
      <PlanSvg doc={doc} width={620} height={440} detail title={`Floor plan: ${plan.name}`} className="mx-auto my-4 block max-h-[460px] w-full" />
      <PlanKey doc={doc} />
      {rooms.length > 0 && (
        <ul className="grid gap-x-8 text-[12.5px] sm:grid-cols-2">
          {rooms.map((r, i) => (
            <li key={i} className="flex justify-between gap-3 border-t border-muted py-1.5">
              <span className="text-ink-2">{r.label?.text ?? `Room ${i + 1}`}</span>
              <span className="tabular">{formatArea(r.area)}</span>
            </li>
          ))}
        </ul>
      )}
      <p className="mt-3 text-[11.5px] text-subtle">For the layout only. Sizes are approximate and measured inside the walls.</p>
    </section>
  );
}
