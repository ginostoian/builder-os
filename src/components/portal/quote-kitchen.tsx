"use client";

import dynamic from "next/dynamic";
import { useState } from "react";
import { Box } from "lucide-react";
import type { PlanDoc } from "@/core/floorplan/plan";

const KitchenViewer = dynamic(() => import("@/components/kitchen/viewer").then((m) => m.KitchenViewer), { ssr: false });

/** 3D for a kitchen sent with a quote. Loaded only if they ask for it. */
export function QuoteKitchen({ doc }: { doc: PlanDoc }) {
  const [open, setOpen] = useState(false);
  return (
    <div className="my-3 print:hidden">
      {open ? (
        <KitchenViewer doc={doc} className="h-[min(70dvh,560px)]" />
      ) : (
        <button type="button" onClick={() => setOpen(true)} className="flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-ink text-[14px] font-semibold text-on-ink hover:opacity-90">
          <Box className="size-4" />
          Walk round the kitchen in 3D
        </button>
      )}
    </div>
  );
}
