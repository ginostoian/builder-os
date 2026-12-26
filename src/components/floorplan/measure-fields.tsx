"use client";

import { useMemo, useState } from "react";
import { Plus, X } from "lucide-react";
import { control } from "@/components/app/form-fields";
import { Button } from "@/components/ui/button";
import { formatArea, formatLength } from "@/core/floorplan/geometry";
import type { PlanDoc } from "@/core/floorplan/plan";
import { MEASURES, MEASURE_IDS, countFittings, measureRooms, measuredIn, sectionsFromPlan, type Measure, type PlanWork } from "@/core/floorplan/quantities";
import type { LibraryPickOption } from "@/core/library-search";
import { cn } from "@/lib/utils";

type Row = PlanWork & { key: number };
const NAMES: Record<Measure, string> = { floor: "Flooring", walls: "Wall finishes", ceiling: "Ceiling finishes", around: "Skirting" };

/** What to take off a plan: which rooms, and which work to price in each. */
export function useMeasures(doc: PlanDoc) {
  const rooms = useMemo(() => measureRooms(doc), [doc]);
  const fittingsFound = useMemo(() => countFittings(doc).length, [doc]);
  const [off, setOff] = useState<Set<number>>(() => new Set());
  const [work, setWork] = useState<Row[]>(() => (["floor", "walls", "around"] as const).map((measure, key) => ({ key, measure, name: NAMES[measure] })));
  const [fittings, setFittings] = useState(false);
  const sections = useMemo(() => sectionsFromPlan(doc, { rooms: rooms.map((_, i) => i).filter((i) => !off.has(i)), work, fittings }), [doc, rooms, off, work, fittings]);
  const lines = sections.flatMap((s) => s.lines);
  return { rooms, fittingsFound, off, setOff, work, setWork, fittings, setFittings, sections, lineCount: lines.length, unpriced: lines.filter((l) => !l.serviceId).length };
}

export function MeasureFields({ m, library }: { m: ReturnType<typeof useMeasures>; library: LibraryPickOption[] }) {
  const change = (key: number, to: Partial<Row>) => m.setWork((w) => w.map((r) => (r.key === key ? { ...r, ...to } : r)));
  const match = (measure: Measure) => library.filter((s) => s.kind === "service" && measuredIn(measure, s.unit));
  return (
    <div className="flex flex-col gap-5">
      {m.rooms.length > 0 ? (
        <>
          <fieldset>
            <legend className="mb-1.5 font-medium">Rooms</legend>
            <div className="flex max-h-[190px] flex-col overflow-auto rounded-lg shadow-ring">
              {m.rooms.map((r, i) => (
                <label key={i} className="flex cursor-pointer items-center gap-2.5 border-b border-line px-3 py-2 last:border-0 hover:bg-hover">
                  <input
                    type="checkbox"
                    className="size-4 accent-(--brand)"
                    checked={!m.off.has(i)}
                    onChange={() =>
                      m.setOff((prev) => {
                        const next = new Set(prev);
                        if (!next.delete(i)) next.add(i);
                        return next;
                      })
                    }
                  />
                  <span className="flex min-w-0 flex-1 justify-between gap-x-3 max-sm:flex-col">
                  <span className="min-w-0 truncate">{r.name}</span>
                  <span className="flex-none text-[12px] text-subtle tabular">
                    {formatArea(r.amounts.floor * 1e6)} floor, {formatArea(r.amounts.walls * 1e6)} walls, {formatLength(r.amounts.around * 1e3)} round
                  </span>
                  </span>
                </label>
              ))}
            </div>
          </fieldset>
          <fieldset>
            <legend className="font-medium">Work in each room</legend>
            <p className="mb-2 text-[12px] text-subtle">Pick a service from your library to bring its rate with it, or leave it unpriced and add the rate on the quote.</p>
            <div className="flex flex-col gap-2">
              {m.work.map((w) => (
                <div key={w.key} className="grid grid-cols-[1fr_32px] gap-2 rounded-lg bg-surface-2 p-2 sm:grid-cols-[150px_minmax(0,1fr)_minmax(0,1fr)_32px]">
                  <select
                    aria-label="Measure"
                    className={control}
                    value={w.measure}
                    onChange={(e) => {
                      const measure = e.target.value as Measure;
                      change(w.key, { measure, name: w.serviceId || w.name === NAMES[w.measure] ? NAMES[measure] : w.name, serviceId: undefined, unit: undefined });
                    }}
                  >
                    {MEASURE_IDS.map((id) => (
                      <option key={id} value={id}>
                        {MEASURES[id].label}
                      </option>
                    ))}
                  </select>
                  <button type="button" aria-label={`Remove ${w.name || "this work"}`} onClick={() => m.setWork((all) => all.filter((r) => r.key !== w.key))} className="flex size-8 items-center justify-center self-center rounded-md text-subtle hover:bg-hover hover:text-ink sm:order-last">
                    <X className="size-4" />
                  </button>
                  <select
                    aria-label="Service from your library"
                    className={cn(control, "max-sm:col-span-2")}
                    value={w.serviceId ?? ""}
                    onChange={(e) => {
                      const s = library.find((l) => l.id === e.target.value);
                      change(w.key, s ? { serviceId: s.id, name: s.name, unit: s.unit } : { serviceId: undefined, unit: undefined });
                    }}
                  >
                    <option value="">No rate yet</option>
                    {match(w.measure).map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.name}
                      </option>
                    ))}
                  </select>
                  <input aria-label="Name on the quote" className={cn(control, "max-sm:col-span-2")} value={w.name} maxLength={300} placeholder="What it's called on the quote" onChange={(e) => change(w.key, { name: e.target.value })} />
                </div>
              ))}
              <Button type="button" variant="ghost" className="self-start" onClick={() => m.setWork((w) => [...w, { key: Math.max(-1, ...w.map((r) => r.key)) + 1, measure: "ceiling", name: NAMES.ceiling }])}>
                <Plus />
                Add more work
              </Button>
            </div>
          </fieldset>
        </>
      ) : (
        <p className="rounded-lg bg-surface-2 px-3 py-2.5 text-ink-2">There are no rooms to measure yet. A room needs walls all the way round.</p>
      )}
      {m.fittingsFound > 0 && (
        <label className="flex cursor-pointer items-start gap-2.5">
          <input type="checkbox" className="mt-0.5 size-4 accent-(--brand)" checked={m.fittings} onChange={(e) => m.setFittings(e.target.checked)} />
          <span>
            List the doors, windows, bathroom and kitchen items too
            <span className="block text-[12px] text-subtle">Counted across the whole plan, in a section of their own, for you to price.</span>
          </span>
        </label>
      )}
      <p className="text-[12px] text-subtle">Sizes come from the plan. Wall areas don&apos;t take off doors and windows, and nothing is added for waste. Check them on site.</p>
    </div>
  );
}

/** "9 lines in 3 sections, 6 to price" */
export const measureSummary = ({ sections, lineCount, unpriced }: Pick<ReturnType<typeof useMeasures>, "sections" | "lineCount" | "unpriced">) =>
  `${lineCount} ${lineCount === 1 ? "line" : "lines"} in ${sections.length} ${sections.length === 1 ? "section" : "sections"}${unpriced ? `, ${unpriced} to price` : ""}`;
