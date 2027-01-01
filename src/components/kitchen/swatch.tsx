"use client";

import { isTexture, TEXTURES } from "@/core/kitchen/finishes";
import type { Front, Surface } from "@/core/kitchen/model";
import { cn } from "@/lib/utils";

/** How a finish looks, small: its photo, or its colour with a hint of tiles or veins. */
export function swatchStyle(s: Pick<Front | Surface, "colour" | "tex">): React.CSSProperties {
  if (!isTexture(s.tex)) return { background: s.colour };
  if (!("drawn" in TEXTURES[s.tex])) return { background: `center / 130% url(/kitchen/${s.tex}.webp)` };
  const line = "rgba(120,118,112,0.45)";
  const on = `${s.colour}`;
  switch (s.tex) {
    case "marble":
      return { background: `linear-gradient(118deg, transparent 40%, rgba(110,108,104,0.45) 42%, transparent 46%, transparent 68%, rgba(110,108,104,0.3) 69%, transparent 72%), ${on}` };
    case "speckle":
      return { background: `radial-gradient(rgba(255,255,255,0.6) 0.6px, transparent 1px) 0 0 / 5px 4px, radial-gradient(rgba(0,0,0,0.35) 0.6px, transparent 1px) 2px 2px / 7px 6px, ${on}` };
    case "concrete":
      return { background: `radial-gradient(circle at 30% 30%, rgba(255,255,255,0.3), transparent 60%), radial-gradient(circle at 75% 70%, rgba(0,0,0,0.14), transparent 55%), ${on}` };
    case "tile-check":
      return { background: `conic-gradient(#3b3a38 25%, ${on} 0 50%, #3b3a38 0 75%, ${on} 0) 0 0 / 16px 16px` };
    default: {
      const [w, h] = { "tile-metro": [16, 7], "tile-stack": [6, 18], "tile-square": [9, 9], "tile-large": [22, 30] }[s.tex as "tile-metro"] ?? [12, 12];
      return { background: `linear-gradient(${line} 1px, transparent 1px) 0 0 / ${w}px ${h}px, linear-gradient(90deg, ${line} 1px, transparent 1px) 0 0 / ${w}px ${h}px, ${on}` };
    }
  }
}

export function Swatch({ look, name, active, onClick, size = "size-8", caption }: { look: React.CSSProperties; name: string; active: boolean; onClick: () => void; size?: string; caption?: string }) {
  return (
    <button type="button" aria-label={name} title={name} aria-pressed={active} onClick={onClick} className={cn("group flex flex-col items-center gap-1 rounded-lg text-center", caption && "w-full")}>
      <span style={look} className={cn("block rounded-lg shadow-[inset_0_0_0_1px_rgba(20,20,18,0.14)] outline-2 outline-offset-2 outline-transparent transition-[outline-color]", active && "outline-brand", size)} />
      {caption && <span className={cn("line-clamp-2 text-[11px] leading-tight", active ? "font-medium text-ink" : "text-ink-2")}>{caption}</span>}
    </button>
  );
}
