"use client";

import * as React from "react";
import { ChevronLeft, Check, FileSpreadsheet, Printer, Redo2, Undo2 } from "lucide-react";
import { PlanEditor } from "@/components/floorplan/editor";
import { Inspector } from "@/components/floorplan/inspector";
import { Palette } from "@/components/floorplan/palette";
import { PlanSvg } from "@/components/floorplan/plan-svg";
import { TOOLBAR, TOOLS } from "@/components/floorplan/tools";
import { Button } from "@/components/ui/button";
import { starter } from "@/core/floorplan/templates";
import { cn } from "@/lib/utils";

/** The floor plan editor in product shots: the real panels and drawing, without the live canvas and its shortcuts. */
export function FloorPlanScreen() {
  const [ed] = React.useState(() => new PlanEditor(starter("flat")!.build(), TOOLS));
  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <header className="flex h-[52px] flex-none items-center gap-2 border-b border-hairline px-4">
        <ChevronLeft className="size-4 text-ink-2" />
        <div className="text-[14px] font-semibold tracking-[-0.01em]">First floor, option B</div>
        <span className="px-1.5 text-[12.5px] text-subtle">14 Elm Road · Sarah Okafor</span>
        <span className="flex items-center gap-1 text-[12px] text-subtle">
          <Check className="size-3.5" />
          Saved
        </span>
        <span className="flex-1" />
        <Button>
          <FileSpreadsheet />
          Add to a quote
        </Button>
        <Button variant="secondary">
          <Printer />
          Print or PDF
        </Button>
      </header>
      <div className="flex min-h-0 flex-1">
        <div className="flex w-[232px] flex-none flex-col border-r border-hairline bg-surface">
          <Palette ed={ed} />
        </div>
        <div className="relative flex min-w-0 flex-1 items-center justify-center overflow-hidden bg-(--plan-paper) p-4 pt-16">
          <div className="absolute inset-x-0 top-3 flex justify-center">
            <div className="flex items-center gap-0.5 rounded-xl bg-card p-1 shadow-pop">
              {[...TOOLBAR, { id: "undo", icon: Undo2 }, { id: "redo", icon: Redo2 }].map((t) => (
                <span key={t.id} className={cn("flex size-9 items-center justify-center rounded-lg", t.id === "select" ? "bg-ink text-on-ink" : "text-ink-2")}>
                  <t.icon className="size-4" />
                </span>
              ))}
            </div>
          </div>
          <PlanSvg doc={ed.doc} width={540} height={620} detail className="size-full" />
        </div>
        <div className="w-[264px] flex-none overflow-hidden border-l border-hairline bg-surface">
          <Inspector ed={ed} />
        </div>
      </div>
    </div>
  );
}
