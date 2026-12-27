import { Check, CloudOff, Loader2 } from "lucide-react";
import { cn } from "@/lib/utils";
import type { SaveState } from "./use-autosave";

export function SaveStatus({ state }: { state: SaveState }) {
  const text = { saved: "Saved", waiting: "Saving…", saving: "Saving…", failed: "Not saved", conflict: "Not saved" }[state.status];
  return (
    <span role="status" className={cn("flex items-center gap-1 text-[12px]", state.status === "failed" || state.status === "conflict" ? "text-danger" : "text-subtle")}>
      {state.status === "saved" ? <Check className="size-3.5" /> : state.status === "failed" || state.status === "conflict" ? <CloudOff className="size-3.5" /> : <Loader2 className="size-3.5 animate-spin" />}
      <span className="max-sm:sr-only">{text}</span>
    </span>
  );
}
