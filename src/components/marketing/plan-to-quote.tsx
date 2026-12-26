import { ArrowRight } from "lucide-react";
import { PlanSvg } from "@/components/floorplan/plan-svg";
import { MEASURES, measureRooms, type Measure } from "@/core/floorplan/quantities";
import { starter } from "@/core/floorplan/templates";
import { formatGBP } from "@/core/money";

const doc = starter("bathroom")!.build();
const room = measureRooms(doc)[0];
/** Example rates. The quantities are measured from the plan beside them. */
const WORK: { name: string; measure: Measure; pence: number }[] = [
  { name: "Porcelain floor tiles, laid", measure: "floor", pence: 7_800 },
  { name: "Wall tiles, full height", measure: "walls", pence: 7_200 },
  { name: "Moisture-resistant ceiling", measure: "ceiling", pence: 3_400 },
];

/** A drawn bathroom next to the quote lines it makes: the same drawing and sums as the app. */
export function PlanToQuote() {
  return (
    <div className="grid items-center gap-5 md:grid-cols-[minmax(0,1fr)_24px_minmax(0,1.15fr)]">
      <div className="flex justify-center rounded-xl bg-(--plan-paper) p-3 shadow-ring">
        <PlanSvg doc={doc} width={380} height={270} detail title="A bathroom floor plan drawn in Builder OS" className="h-[270px] w-full" />
      </div>
      <ArrowRight aria-hidden className="mx-auto size-5 text-subtle max-md:rotate-90" />
      <div className="overflow-hidden rounded-xl text-[13px] shadow-ring tabular">
        <div className="flex justify-between bg-surface px-3.5 py-2.5 font-semibold">
          <span>{room.name}</span>
          <span className="text-[11.5px] font-normal text-subtle">Example rates</span>
        </div>
        {WORK.map((w) => (
          <div key={w.name} className="grid grid-cols-[minmax(0,1fr)_auto_72px] items-baseline gap-3 border-t border-line px-3.5 py-2.5">
            <span>{w.name}</span>
            <span className="text-ink-2">
              {room.amounts[w.measure]} {MEASURES[w.measure].unit}
            </span>
            <span className="text-right font-medium">{formatGBP(Math.round(room.amounts[w.measure] * w.pence), 0)}</span>
          </div>
        ))}
      </div>
    </div>
  );
}
