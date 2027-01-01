"use client";

import * as React from "react";
import Image from "next/image";
import { Check, ChevronLeft, CircleCheck, FileSpreadsheet, Printer, Ruler, Share2 } from "lucide-react";
import { KitchenEditor } from "@/components/kitchen/editor";
import { StylePanel } from "@/components/kitchen/style-panel";
import { Button } from "@/components/ui/button";
import { emptyPlan } from "@/core/floorplan/plan";
import { cn } from "@/lib/utils";

/** The kitchen planner in product shots: its real style panel, and a picture saved from its 3D view. */
export function KitchenScreen() {
  const [ed] = React.useState(() => new KitchenEditor(emptyPlan()));
  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <header className="flex h-[52px] flex-none items-center gap-2 border-b border-hairline px-4">
        <ChevronLeft className="size-4 text-ink-2" />
        <div className="text-[14px] font-semibold tracking-[-0.01em]">Kitchen, option A</div>
        <span className="flex items-center gap-1 text-[12px] text-subtle">
          <Check className="size-3.5" />
          Saved
        </span>
        <span className="flex-1" />
        <Button variant="secondary">
          <Share2 />
          Share
        </Button>
        <Button variant="secondary">
          <Printer />
          Print or PDF
        </Button>
        <Button>
          <FileSpreadsheet />
          Add to a quote
        </Button>
      </header>
      <div className="flex min-h-0 flex-1">
        <div className="flex w-[264px] flex-none flex-col overflow-hidden border-r border-hairline bg-surface">
          <div className="grid grid-cols-2 gap-1 border-b border-line p-2">
            {["Units", "Style"].map((s) => (
              <span key={s} className={cn("flex h-8 items-center justify-center rounded-lg text-[12.5px] font-medium", s === "Style" ? "bg-ink text-on-ink" : "text-ink-2")}>
                {s}
              </span>
            ))}
          </div>
          <StylePanel ed={ed} ranges={[]} />
        </div>
        <div className="flex min-w-0 flex-1 flex-col">
          <div className="flex h-11 flex-none items-center gap-1 border-b border-line px-3">
            {["3D", "Plan", "Walls", "Prices"].map((v) => (
              <span key={v} className={cn("flex h-8 items-center rounded-lg px-3 text-[12.5px] font-medium", v === "3D" ? "bg-muted text-ink" : "text-ink-2")}>
                {v}
              </span>
            ))}
            <span className="ml-auto flex items-center gap-1.5 px-2.5 text-[12px] font-medium text-ink-2">
              <CircleCheck className="size-3.5 text-success" />
              Everything fits
            </span>
            <span className="flex items-center gap-1.5 px-2 text-[12.5px] text-ink-2">
              <Ruler className="size-3.5" />
              Edit the room
            </span>
          </div>
          <div className="relative flex flex-1 items-center bg-[#e9ecee]">
            <div className="absolute top-3 left-3 flex gap-0.5 rounded-xl bg-card p-1 shadow-pop">
              {["From the right", "From the left", "Standing in the room", "From above"].map((v, i) => (
                <span key={v} className={cn("flex h-8 items-center rounded-lg px-2.5 text-[12px] font-medium", i === 0 ? "bg-ink text-on-ink" : "text-ink-2")}>
                  {v}
                </span>
              ))}
            </div>
            <Image src="/kitchen/looks/sage.webp" alt="" width={1600} height={766} sizes="1150px" className="h-auto w-full" />
          </div>
        </div>
      </div>
    </div>
  );
}
