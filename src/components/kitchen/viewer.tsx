"use client";

import { useRef, useState } from "react";
import type { PlanDoc } from "@/core/floorplan/plan";
import { wallViews } from "@/core/kitchen/elevation";
import { kitchenOf } from "@/core/kitchen/place";
import { PlanSvg } from "@/components/floorplan/plan-svg";
import { cn } from "@/lib/utils";
import { WallSvg } from "./elevation-svg";
import { useSize } from "./use-size";
import { StageView } from "./stage-view";

/** For looking, not changing: 3D, from above, and each wall. */
export function KitchenViewer({ doc, className }: { doc: PlanDoc; className?: string }) {
  const [view, setView] = useState<"3d" | "plan" | "walls">("3d");
  const k = kitchenOf(doc);
  const ref = useRef<HTMLDivElement>(null);
  const size = useSize(ref);
  return (
    <div className={cn("flex flex-col overflow-hidden rounded-2xl bg-card shadow-ring", className)}>
      <div role="group" aria-label="View" className="flex flex-none gap-1 border-b border-line p-2">
        {(
          [
            ["3d", "3D"],
            ["plan", "From above"],
            ["walls", "Each wall"],
          ] as const
        ).map(([id, label]) => (
          <button
            key={id}
            type="button"
            aria-pressed={view === id}
            onClick={() => setView(id)}
            className={cn("h-9 rounded-lg px-3.5 text-[13.5px] font-medium", view === id ? "bg-ink text-on-ink" : "text-ink-2 hover:bg-hover")}
          >
            {label}
          </button>
        ))}
      </div>
      <div ref={ref} className="relative min-h-0 flex-1">
        {view === "3d" && <StageView doc={doc} hint="Drag to look round. Double-click a door to open it." />}
        {view === "plan" && (
          <div className="size-full bg-(--plan-paper) p-2">
            <PlanSvg doc={doc} width={Math.max(200, size.w - 16)} height={Math.max(200, size.h - 16)} detail title="The kitchen from above" className="size-full" />
          </div>
        )}
        {view === "walls" && (
          <div className="flex size-full flex-col gap-3 overflow-auto bg-(--plan-paper) p-3">
            {wallViews(doc, k).map((v) => (
              <WallSvg key={v.id} doc={doc} k={k} view={v} width={Math.max(260, size.w - 24)} className="block max-h-[420px] w-full flex-none" />
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
