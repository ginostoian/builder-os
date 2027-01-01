"use client";

import { useState } from "react";
import Image from "next/image";
import { LOOKS } from "@/core/kitchen/finishes";
import { swatchStyle } from "@/components/kitchen/swatch-style";
import { cn } from "@/lib/utils";

/**
 * One kitchen in each ready-made look, to click through. The pictures are the planner's own 3D view, saved
 * once in public/kitchen/looks, so the page doesn't have to load the 3D code.
 */
export function KitchenLooks({ className }: { className?: string }) {
  const [look, setLook] = useState(LOOKS[0]);
  return (
    <div className={cn("overflow-hidden rounded-xl bg-card shadow-ring", className)}>
      <div className="bg-[#e9ecee]">
        <Image key={look.id} src={`/kitchen/looks/${look.id}.webp`} alt={`A kitchen with an island in the ${look.name} look, drawn in the Builder OS kitchen planner`} width={1600} height={766} sizes="(min-width: 1200px) 1150px, 100vw" className="h-auto w-full" />
      </div>
      <div role="group" aria-label="Try a look" className="grid grid-cols-2 gap-2 p-3 sm:grid-cols-3 lg:grid-cols-6">
        {LOOKS.map((l) => (
          <button
            key={l.id}
            type="button"
            aria-pressed={l.id === look.id}
            onClick={() => setLook(l)}
            className={cn("overflow-hidden rounded-lg text-left", l.id === look.id ? "shadow-[0_0_0_2px_var(--brand)]" : "shadow-ring hover:bg-hover")}
          >
            <span className="flex h-8" aria-hidden>
              <span className="flex-[3]" style={swatchStyle(l.fronts.base)} />
              <span className="flex-[2]" style={swatchStyle(l.fronts.wall ?? l.fronts.island ?? l.fronts.base)} />
              <span className="flex-1" style={swatchStyle(l.worktop)} />
              <span className="flex-1" style={swatchStyle(l.floor)} />
            </span>
            <span className="block px-2 py-2 text-[12.5px] leading-tight font-medium">{l.name}</span>
          </button>
        ))}
      </div>
    </div>
  );
}
