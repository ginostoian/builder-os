import type { CSSProperties } from "react";
import { isTexture, TEXTURES } from "@/core/kitchen/finishes";
import type { Front, Surface } from "@/core/kitchen/model";

/** How a finish looks, small: its photo, or its colour with a hint of tiles or veins. */
export function swatchStyle(s: Pick<Front | Surface, "colour" | "tex">): CSSProperties {
  if (!isTexture(s.tex)) return { background: s.colour };
  if (!("drawn" in TEXTURES[s.tex])) return { background: `center / 130% url(/kitchen/${s.tex}.webp)` };
  const line = "rgba(120,118,112,0.45)";
  const on = `${s.colour}`;
  switch (s.tex) {
    case "marble":
      return { background: `linear-gradient(118deg, transparent 30%, rgba(110,108,104,0.26) 41%, rgba(110,108,104,0.05) 43%, transparent 58%, rgba(110,108,104,0.16) 70%, transparent 71%), ${on}` };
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
