import { Scale } from "lucide-react";
import { LEGAL_NOTE } from "@/core/contracts/templates";
import { cn } from "@/lib/utils";

export function LegalNote({ className }: { className?: string }) {
  return (
    <p className={cn("flex gap-2 rounded-lg bg-surface px-3 py-2.5 text-[12px] leading-normal text-ink-2", className)}>
      <Scale className="mt-0.5 size-3.5 flex-none text-subtle" />
      <span>{LEGAL_NOTE}</span>
    </p>
  );
}
