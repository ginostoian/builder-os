"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { logChaseAction } from "@/app/app/payments/chasing/actions";
import { Button } from "@/components/ui/button";
import { CHASE_LABEL, LOGGED_KINDS } from "@/core/chase-kinds";
import { TEXT } from "@/core/limits";
import { cn } from "@/lib/utils";
import { control } from "../form-fields";

type Kind = (typeof LOGGED_KINDS)[number];

export function LogChase({ clientId }: { clientId: string }) {
  const router = useRouter();
  const [kind, setKind] = React.useState<Kind>("call");
  const [body, setBody] = React.useState("");
  const [promisedOn, setPromisedOn] = React.useState("");
  const [error, setError] = React.useState<string>();
  const [pending, startTransition] = React.useTransition();
  return (
    <form
      className="flex flex-col gap-2.5"
      onSubmit={(e) => {
        e.preventDefault();
        startTransition(async () => {
          const r = await logChaseAction({ clientId, kind, body: body.trim() || undefined, promisedOn: kind === "promise" ? promisedOn : undefined });
          if (r.ok) {
            setBody("");
            setPromisedOn("");
            setError(undefined);
            router.refresh();
          } else setError(r.message);
        });
      }}
    >
      <label className="flex flex-col gap-1.5 text-[12.5px] font-medium">
        What happened
        <select value={kind} onChange={(e) => setKind(e.target.value as Kind)} className={control}>
          {LOGGED_KINDS.map((k) => (
            <option key={k} value={k}>
              {CHASE_LABEL[k]}
            </option>
          ))}
        </select>
      </label>
      {kind === "promise" && (
        <label className="flex flex-col gap-1.5 text-[12.5px] font-medium">
          When they said they&apos;d pay
          <input type="date" value={promisedOn} onChange={(e) => setPromisedOn(e.target.value)} required className={control} />
        </label>
      )}
      <label className="flex flex-col gap-1.5 text-[12.5px] font-medium">
        Notes (optional)
        <textarea value={body} onChange={(e) => setBody(e.target.value)} maxLength={TEXT.note} rows={2} placeholder="Waiting for their mortgage money" className={cn(control, "h-auto resize-y py-2 font-normal leading-normal")} />
      </label>
      {error && <p className="text-[12.5px] text-danger">{error}</p>}
      <Button type="submit" variant="secondary" disabled={pending || (kind === "promise" && !promisedOn)}>
        {pending ? "Saving…" : "Add to the record"}
      </Button>
    </form>
  );
}
