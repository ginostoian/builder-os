"use client";

import * as React from "react";
import { ChevronUp } from "lucide-react";
import { voteAction } from "@/app/feedback-actions";
import { cn } from "@/lib/utils";

export function VoteButton({ itemId, title, count, mine, disabled }: { itemId: string; title: string; count: number; mine: boolean; disabled: boolean }) {
  const [on, setOn] = React.useOptimistic(mine);
  const [, start] = React.useTransition();
  const shown = count + (on === mine ? 0 : on ? 1 : -1);
  return (
    <button
      type="button"
      aria-pressed={on}
      aria-label={`Vote for ${title}. ${shown} ${shown === 1 ? "vote" : "votes"}`}
      disabled={disabled}
      onClick={() =>
        start(async () => {
          setOn(!on);
          await voteAction(itemId, !on);
        })
      }
      className={cn("flex h-14 w-11 flex-none flex-col items-center justify-center gap-0.5 self-start rounded-lg text-[13px] font-medium tabular disabled:opacity-60", on ? "bg-ink text-on-ink" : "text-ink-2 shadow-ring hover:bg-hover hover:text-ink")}
    >
      <ChevronUp className="size-4" />
      {shown}
    </button>
  );
}
