"use client";

import { useMemo, useState } from "react";
import { Search } from "lucide-react";
import { GROUPS, searchUnits, UNITS, type GroupId } from "@/core/kitchen/catalogue";
import { newUnit } from "@/core/kitchen/place";
import { cn } from "@/lib/utils";
import { useKitchen, type KitchenEditor } from "./editor";
import { UnitThumb } from "./elevation-svg";

/** Every unit and appliance. Tap to add it beside the selected one, or drag it into the room. */
export function UnitPalette({ ed, onPick }: { ed: KitchenEditor; onPick?: () => void }) {
  useKitchen(ed);
  const [group, setGroup] = useState<GroupId>("base");
  const [query, setQuery] = useState("");
  const shown = useMemo(() => (query.trim() ? searchUnits(query) : UNITS.filter((u) => u.group === group)), [query, group]);
  const k = ed.kitchen;
  const pictures = useMemo(() => new Map(UNITS.map((t) => [t.id, newUnit({ ...k, units: [] }, t.id)])), [k]);

  const drag = (start: React.PointerEvent, type: string) => {
    if (start.pointerType !== "mouse" || start.button !== 0) return;
    let on = false;
    const move = (e: PointerEvent) => {
      if (!on && Math.hypot(e.clientX - start.clientX, e.clientY - start.clientY) < 6) return;
      on = true;
      const over = document.elementFromPoint(e.clientX, e.clientY)?.closest("[data-kitchen-view]");
      ed.dragNew(type, over ? (ed.pointer?.(e.clientX, e.clientY) ?? null) : null);
    };
    const stop = () => {
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", stop);
      window.removeEventListener("pointercancel", stop);
      if (on) {
        ed.drop();
        // The click that ends a drag isn't a second unit.
        window.addEventListener("click", (e) => e.stopPropagation(), { capture: true, once: true });
        window.setTimeout(() => window.dispatchEvent(new Event("click")), 0);
      }
    };
    window.addEventListener("pointermove", move);
    window.addEventListener("pointerup", stop);
    window.addEventListener("pointercancel", stop);
  };

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <div className="relative p-3 pb-2">
        <Search className="pointer-events-none absolute top-1/2 left-5.5 size-3.5 -translate-y-[calc(50%-2px)] text-subtle" />
        <input type="search" value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Find a unit or appliance" aria-label="Find a unit or appliance" className="h-8 w-full rounded-md bg-card pr-2.5 pl-8 text-[13px] shadow-ring-input outline-none placeholder:text-subtle focus-visible:shadow-[0_0_0_1.5px_var(--ink),0_0_0_4px_var(--halo)]" />
      </div>
      {!query.trim() && (
        <div className="flex flex-wrap gap-1 px-3 pb-2" role="group" aria-label="Kinds of unit">
          {GROUPS.map((g) => (
            <button key={g.id} type="button" aria-pressed={g.id === group} onClick={() => setGroup(g.id)} className={cn("rounded-full px-2.5 py-1 text-[12px] font-medium", g.id === group ? "bg-ink text-on-ink" : "text-ink-2 hover:bg-hover")}>
              {g.label}
            </button>
          ))}
        </div>
      )}
      <div className="min-h-0 flex-1 overflow-auto px-3 pt-0.5 pb-3">
        {shown.length === 0 && <p className="py-6 text-center text-subtle">Nothing called that. Try &ldquo;sink&rdquo; or &ldquo;larder&rdquo;.</p>}
        <div className="grid grid-cols-[repeat(auto-fill,minmax(104px,1fr))] gap-1.5">
          {shown.map((t) => (
            <button
              key={t.id}
              type="button"
              onPointerDown={(e) => drag(e, t.id)}
              onDragStart={(e) => e.preventDefault()}
              onClick={() => {
                ed.add(t.id);
                onPick?.();
              }}
              className="flex cursor-grab flex-col items-center gap-1.5 rounded-lg bg-card p-2 text-center select-none hover:shadow-ring active:cursor-grabbing"
            >
              <UnitThumb u={pictures.get(t.id)!} k={k} className="pointer-events-none size-[76px]" />
              <span className="text-[11.5px] leading-tight text-ink-2">{t.label}</span>
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}
