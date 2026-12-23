"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { Check, Mail } from "lucide-react";
import { emailStatement, recordLetterAction } from "@/app/app/payments/chasing/actions";
import { Button } from "@/components/ui/button";
import type { LetterTo } from "@/core/chasing";

export function EmailStatement({ clientId, to }: { clientId: string; to: string }) {
  const router = useRouter();
  const [done, setDone] = React.useState(false);
  const [error, setError] = React.useState<string>();
  const [pending, startTransition] = React.useTransition();
  return (
    <>
      {error && <span className="text-[12.5px] text-danger">{error}</span>}
      <Button
        className="h-9"
        disabled={pending || done}
        onClick={() =>
          startTransition(async () => {
            const r = await emailStatement(clientId);
            setError(r.ok ? undefined : r.message);
            setDone(r.ok);
            if (r.ok) router.refresh();
          })
        }
      >
        {done ? <Check /> : <Mail />}
        {done ? "Emailed" : pending ? "Sending…" : `Email to ${to}`}
      </Button>
    </>
  );
}

/** Keeps the letter, dated today, and shows the copy to print. */
export function SendLetter({ clientId, to }: { clientId: string; to: LetterTo }) {
  const [error, setError] = React.useState<string>();
  const [pending, startTransition] = React.useTransition();
  return (
    <>
      {error && <span className="text-[12.5px] text-danger">{error}</span>}
      <Button
        className="h-9"
        disabled={pending}
        onClick={() =>
          startTransition(async () => {
            const r = await recordLetterAction(clientId, to);
            if (r && !r.ok) setError(r.message);
          })
        }
      >
        {pending ? "Saving…" : "I'm posting this today"}
      </Button>
    </>
  );
}
