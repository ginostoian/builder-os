"use client";

import * as React from "react";
import { Eye, EyeOff } from "lucide-react";
import { setProductLiveAction } from "@/app/app/products/actions";
import { cn } from "@/lib/utils";

/** Show or hide a product without opening it. */
export function LiveToggle({ id, live, name }: { id: string; live: boolean; name: string }) {
  const [shown, setShown] = React.useOptimistic(live);
  const [failed, setFailed] = React.useState(false);
  const [, start] = React.useTransition();
  return (
    <button
      type="button"
      aria-pressed={shown}
      aria-label={shown ? `Hide ${name} from the catalogue` : `Show ${name} in the catalogue`}
      title={failed ? "That didn't save. Try again." : shown ? "In the catalogue. Click to hide it." : "Draft. Click to show it."}
      onClick={() =>
        start(async () => {
          setShown(!shown);
          const r = await setProductLiveAction(id, !shown).catch(() => ({ ok: false }));
          setFailed(!r.ok);
        })
      }
      className={cn("inline-flex h-7 items-center gap-1.5 rounded-full px-2.5 text-[12px] font-medium shadow-ring", failed ? "bg-danger-soft text-danger" : shown ? "bg-success-soft text-success" : "bg-card text-ink-2")}
    >
      {shown ? <Eye className="size-3.5" /> : <EyeOff className="size-3.5" />}
      {failed ? "Try again" : shown ? "Shown" : "Draft"}
    </button>
  );
}
