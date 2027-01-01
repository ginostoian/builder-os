"use client";

import { cn } from "@/lib/utils";

export function Swatch({ look, name, active, onClick, size = "size-8", caption }: { look: React.CSSProperties; name: string; active: boolean; onClick: () => void; size?: string; caption?: string }) {
  return (
    <button type="button" aria-label={name} title={name} aria-pressed={active} onClick={onClick} className={cn("group flex flex-col items-center gap-1 rounded-lg text-center", caption && "w-full")}>
      <span style={look} className={cn("block rounded-lg shadow-[inset_0_0_0_1px_rgba(20,20,18,0.14)] outline-2 outline-offset-2 outline-transparent transition-[outline-color]", active && "outline-brand", size)} />
      {caption && <span className={cn("line-clamp-2 text-[11px] leading-tight", active ? "font-medium text-ink" : "text-ink-2")}>{caption}</span>}
    </button>
  );
}
