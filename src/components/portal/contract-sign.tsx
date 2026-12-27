"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { MessageSquare, PenLine } from "lucide-react";
import { askForChangeAction, signContractAction } from "@/app/portal/contract-actions";
import { Button } from "@/components/ui/button";
import { START_EARLY } from "@/core/cancellation";
import { TEXT } from "@/core/limits";
import { AcceptDialog } from "./portal-quote";

/** Sign the contract, or ask for something to be changed first. */
export function ContractSign({ token, contractId, contentHash, company, canCancel, note }: { token: string; contractId: string; contentHash: string; company: string; canCancel: boolean; note: string | null }) {
  const router = useRouter();
  const [signing, setSigning] = React.useState(false);
  const [asking, setAsking] = React.useState(false);
  const [text, setText] = React.useState("");
  const [error, setError] = React.useState<string>();
  const [pending, start] = React.useTransition();
  return (
    <section className="rounded-[14px] bg-card px-5 py-4 shadow-ring print:hidden">
      <h2 className="font-semibold">Happy with it?</h2>
      <p className="mt-1 text-ink-2">Take your time and read all of it first. If anything isn&apos;t clear or isn&apos;t what you agreed, ask {company} to change it before you sign.</p>
      {note && (
        <div className="mt-3 rounded-[10px] bg-surface px-3.5 py-3">
          <div className="font-medium">You asked for a change</div>
          <p className="mt-1 whitespace-pre-line text-ink-2">&ldquo;{note}&rdquo;</p>
          <p className="mt-1.5 text-[12.5px] text-subtle">{company} has been told. If they send a new version, you&apos;ll find it here.</p>
        </div>
      )}
      <div className="mt-3 flex flex-col gap-2 sm:flex-row">
        <Button className="h-11 flex-1 rounded-[9px]" onClick={() => setSigning(true)}>
          <PenLine />
          Sign the contract
        </Button>
        <Button variant="secondary" className="h-11 flex-1 rounded-[9px]" aria-expanded={asking} onClick={() => setAsking((a) => !a)}>
          <MessageSquare />
          Ask for a change
        </Button>
      </div>
      {asking && (
        <form
          className="mt-3 flex flex-col gap-2"
          onSubmit={(e) => {
            e.preventDefault();
            start(async () => {
              const r = await askForChangeAction(token, contractId, { note: text.trim() });
              if (!r.ok) return setError(r.message);
              setError(undefined);
              setText("");
              setAsking(false);
              router.refresh();
            });
          }}
        >
          <textarea value={text} onChange={(e) => setText(e.target.value)} maxLength={TEXT.note} rows={4} required autoFocus aria-label="What you'd like changed" placeholder="What would you like changed?" className="w-full resize-y rounded-lg bg-card px-3 py-2 text-[14px] leading-normal shadow-ring-input outline-none placeholder:text-subtle focus-visible:shadow-[0_0_0_1.5px_var(--ink),0_0_0_4px_var(--halo)]" />
          {error && <p role="alert" className="text-danger">{error}</p>}
          <Button type="submit" className="h-10 self-start" disabled={pending || !text.trim()}>
            {pending ? "Sending…" : `Send to ${company}`}
          </Button>
        </form>
      )}
      <AcceptDialog
        open={signing}
        onOpenChange={setSigning}
        title="Sign the contract"
        description={`This makes a contract between you and ${company}.`}
        agreement="I've read the contract and I agree to it. I understand that typing my name above is my electronic signature."
        submitLabel="Sign the contract"
        request={canCancel ? { intro: "You have 14 days to change your mind after you sign, so work normally starts after that. Tick this only if you want it to start sooner.", label: START_EARLY } : undefined}
        onSubmit={async (fullName, signature, startEarly) => {
          const r = await signContractAction(token, contractId, { fullName, signature, contentHash, startEarly });
          if (r.ok) router.refresh();
          return r;
        }}
      />
    </section>
  );
}
