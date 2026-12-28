"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { supportAccessAction } from "@/app/app/settings/support-actions";
import { Button } from "@/components/ui/button";
import type { SupportState } from "@/core/support-access";

export function SupportAccessButtons({ state }: { state: SupportState }) {
  const router = useRouter();
  const [error, setError] = React.useState<string>();
  const [pending, start] = React.useTransition();
  const set = (on: boolean) =>
    start(async () => {
      const r = await supportAccessAction(on);
      setError(r.ok ? undefined : r.message);
      router.refresh();
    });
  return (
    <div className="flex flex-col gap-2">
      <div className="flex flex-wrap gap-2">
        {state !== "open" && (
          <Button onClick={() => set(true)} disabled={pending}>
            Let Builder OS help for 7 days
          </Button>
        )}
        {state !== "none" && (
          <Button variant="secondary" onClick={() => set(false)} disabled={pending}>
            {state === "open" ? "Stop now" : "No thanks"}
          </Button>
        )}
      </div>
      {error && (
        <p role="alert" className="text-danger">
          {error}
        </p>
      )}
    </div>
  );
}
