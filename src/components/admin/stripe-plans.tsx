"use client";

import * as React from "react";
import { setUpPlansAction } from "@/app/admin/actions";
import { Button } from "@/components/ui/button";

/** Create or check the plans' prices in Stripe. */
export function StripePlans({ ready }: { ready: boolean }) {
  const [result, setResult] = React.useState<{ ok: boolean; lines: string[] } | null>(null);
  const [pending, start] = React.useTransition();
  return (
    <div className="flex flex-col items-start gap-3">
      <p className="text-ink-2">
        {ready || result?.ok ? "Monthly and yearly prices are in Stripe, so companies can choose either." : "Yearly prices aren't in Stripe yet, so companies can only pay monthly in the app. Press the button once to add them."} Nobody is charged, and
        existing subscriptions don&apos;t change.
      </p>
      <Button
        variant={ready ? "secondary" : "primary"}
        disabled={pending}
        onClick={() => start(async () => setResult(await setUpPlansAction().catch(() => ({ ok: false, lines: ["That didn't work. Check your connection and try again."] }))))}
      >
        {pending ? "Talking to Stripe…" : ready ? "Check the prices in Stripe" : "Add yearly prices to Stripe"}
      </Button>
      {result && (
        <ul role={result.ok ? "status" : "alert"} className={result.ok ? "text-ink-2" : "text-danger"}>
          {result.lines.map((l) => (
            <li key={l}>{l}</li>
          ))}
        </ul>
      )}
    </div>
  );
}
