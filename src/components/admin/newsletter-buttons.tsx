"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { cancelNewsletterAction, sendNewsletterAction, settleNewsletterAction } from "@/app/admin/newsletter/actions";
import { Button } from "@/components/ui/button";

function Act({ label, busy, run }: { label: string; busy: string; run: () => Promise<{ ok: boolean; message?: string }> }) {
  const router = useRouter();
  const [error, setError] = React.useState("");
  const [pending, start] = React.useTransition();
  return (
    <div className="flex flex-col items-end gap-1.5">
      <Button
        variant="secondary"
        disabled={pending}
        onClick={() =>
          start(async () => {
            setError("");
            const r = await run().catch(() => ({ ok: false, message: "No connection. Try again." }));
            if (!r.ok) setError(r.message ?? "");
            router.refresh();
          })
        }
      >
        {pending ? busy : label}
      </Button>
      {error && (
        <p role="alert" className="max-w-[40ch] text-right text-danger">
          {error}
        </p>
      )}
    </div>
  );
}

export const CancelNewsletter = ({ id, label = "Call it off" }: { id: string; label?: string }) => <Act label={label} busy="Checking…" run={() => cancelNewsletterAction(id)} />;
/** For one that got stuck: asks Resend whether it went. It never sends anything. */
export const SettleNewsletter = ({ id }: { id: string }) => <Act label="Check what happened" busy="Checking…" run={() => settleNewsletterAction(id)} />;

/** Big lists take a few calls to copy across; `onLeft` hears how many people are still to go. */
export async function sendAll(id: string, revision: number, at: { day: string; time: string } | null, onLeft?: (left: number) => void) {
  for (;;) {
    const r = await sendNewsletterAction(id, revision, at);
    if (!r.ok || r.more === undefined) return r;
    onLeft?.(r.more);
  }
}
