"use client";

import { useMemo, useState } from "react";
import { Search } from "lucide-react";
import { CATALOGUE, CATEGORIES, searchCatalogue, type CatalogueEntry, type CategoryId } from "@/core/floorplan/catalogue";
import { grow } from "@/core/floorplan/geometry";
import { shapesBox } from "@/core/floorplan/shapes";
import { cn } from "@/lib/utils";
import { useEditor, type PlanEditor } from "./editor";
import { ShapesSvg } from "./plan-svg";

function symbol(e: CatalogueEntry) {
  const shapes = e.in === "wall" ? e.draw(e.w, 110) : e.draw(e.w, e.d);
  const b = shapesBox(shapes);
  const side = Math.max(b.w, b.h) * 1.08;
  return { shapes, box: grow({ x: b.x + b.w / 2, y: b.y + b.h / 2, w: 0, h: 0 }, side / 2) };
}
const SYMBOLS = new Map(CATALOGUE.map((e) => [e.id, symbol(e)]));

const onCanvas = (e: PointerEvent) => document.elementFromPoint(e.clientX, e.clientY)?.closest<HTMLElement>("[data-plan-canvas]") ?? null;

/** Everything you can put on a plan. Click one then click the plan, or drag it across with a mouse. */
export function Palette({ ed, onPick }: { ed: PlanEditor; onPick?: () => void }) {
  useEditor(ed);
  const [category, setCategory] = useState<CategoryId>("doors");
  const [query, setQuery] = useState("");
  const shown = useMemo(() => (query.trim() ? searchCatalogue(query) : CATALOGUE.filter((e) => e.category === category)), [query, category]);

  const pick = (id: string) => {
    ed.setTool("place", id);
    onPick?.();
  };
  /** Mouse drags: the canvas can't see the pointer while the button has it, so pass the moves on. */
  const drag = (start: React.PointerEvent, id: string) => {
    if (start.pointerType !== "mouse" || start.button !== 0) return;
    let dragging = false;
    const send = (e: PointerEvent, what: "move" | "up") => {
      const canvas = onCanvas(e);
      if (!canvas) return false;
      const r = canvas.getBoundingClientRect();
      const p = ed.toPlan({ x: e.clientX - r.left, y: e.clientY - r.top });
      ed.tool[what]?.({ p, shift: e.shiftKey, alt: e.altKey, touch: false });
      return true;
    };
    const move = (e: PointerEvent) => {
      if (!dragging && Math.hypot(e.clientX - start.clientX, e.clientY - start.clientY) > 5) {
        dragging = true;
        pick(id);
      }
      if (dragging) send(e, "move");
    };
    const up = (e: PointerEvent) => {
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", up);
      window.removeEventListener("pointercancel", up);
      if (dragging && !send(e, "up")) ed.setTool("select");
    };
    window.addEventListener("pointermove", move);
    window.addEventListener("pointerup", up);
    window.addEventListener("pointercancel", up);
  };

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <div className="relative p-3 pb-2">
        <Search className="pointer-events-none absolute top-1/2 left-5.5 size-3.5 -translate-y-[calc(50%-2px)] text-subtle" />
        <input type="search" value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Find an item" aria-label="Find an item" className="h-8 w-full rounded-md bg-card pr-2.5 pl-8 text-[13px] shadow-ring-input outline-none placeholder:text-subtle focus-visible:shadow-[0_0_0_1.5px_var(--ink),0_0_0_4px_var(--halo)]" />
      </div>
      {!query.trim() && (
        <div className="flex flex-wrap gap-1 px-3 pb-2" role="group" aria-label="Kinds of item">
          {CATEGORIES.map((c) => (
            <button key={c.id} type="button" aria-pressed={c.id === category} onClick={() => setCategory(c.id)} className={cn("rounded-full px-2.5 py-1 text-[12px] font-medium", c.id === category ? "bg-ink text-on-ink" : "text-ink-2 hover:bg-hover")}>
              {c.label}
            </button>
          ))}
        </div>
      )}
      <div className="min-h-0 flex-1 overflow-auto px-3 pt-0.5 pb-3">
        {shown.length === 0 && <p className="py-6 text-center text-subtle">Nothing called that. Try &ldquo;sink&rdquo; or &ldquo;sofa&rdquo;.</p>}
        <div className="grid grid-cols-[repeat(auto-fill,minmax(92px,1fr))] gap-1.5">
          {shown.map((e) => {
            const s = SYMBOLS.get(e.id)!;
            const active = ed.toolId === "place" && ed.placing === e.id;
            return (
              <button
                key={e.id}
                type="button"
                aria-pressed={active}
                onPointerDown={(ev) => drag(ev, e.id)}
                onClick={() => pick(e.id)}
                className={cn("flex cursor-grab flex-col items-center gap-1.5 rounded-lg bg-card p-2 text-center select-none hover:shadow-ring active:cursor-grabbing", active && "shadow-[0_0_0_1.5px_var(--brand)]! ")}
              >
                <ShapesSvg shapes={s.shapes} box={s.box} scale={s.box.w / 52} className="pointer-events-none size-[52px]" />
                <span className="text-[11.5px] leading-tight text-ink-2">{e.label}</span>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}
