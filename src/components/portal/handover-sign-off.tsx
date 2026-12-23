"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { PenLine, Plus } from "lucide-react";
import { addClientSnagAction, signHandoverAction } from "@/app/portal/handover-actions";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { TEXT } from "@/core/limits";
import { AcceptDialog } from "./portal-quote";

/** Add something that isn't right, or sign the job off. */
export function HandoverSignOff({ token, handoverId, contentHash, statement, company, openCount }: { token: string; handoverId: string; contentHash: string; statement: string; company: string; openCount: number }) {
  const router = useRouter();
  const [title, setTitle] = React.useState("");
  const [location, setLocation] = React.useState("");
  const [error, setError] = React.useState<string>();
  const [signing, setSigning] = React.useState(false);
  const [pending, startTransition] = React.useTransition();
  return (
    <>
      <form
        className="flex flex-col gap-2.5 rounded-[14px] bg-white px-5 py-4 shadow-ring"
        onSubmit={(e) => {
          e.preventDefault();
          startTransition(async () => {
            const r = await addClientSnagAction(token, handoverId, { title: title.trim(), location: location.trim() || undefined });
            if (!r.ok) return setError(r.message);
            setError(undefined);
            setTitle("");
            router.refresh();
          });
        }}
      >
        <h2 className="font-semibold">Something not right?</h2>
        <Input value={title} onChange={(e) => setTitle(e.target.value)} maxLength={TEXT.line} placeholder="e.g. Paint missed behind the door" aria-label="What isn't right" />
        <div className="flex gap-2">
          <Input value={location} onChange={(e) => setLocation(e.target.value)} maxLength={TEXT.name} placeholder="Which room?" aria-label="Which room" />
          <Button type="submit" variant="secondary" className="h-[42px]" disabled={pending || !title.trim()}>
            <Plus />
            {pending ? "Adding…" : "Add it"}
          </Button>
        </div>
        {error && <p className="text-danger">{error}</p>}
      </form>
      <section className="rounded-[14px] bg-white px-5 py-4 shadow-ring">
        <h2 className="font-semibold">{openCount ? "Happy to sign with those still to do?" : "All good?"}</h2>
        <p className="mt-1 text-ink-2">{openCount ? `Your list is saved with your signature, so ${company} still has to put everything on it right. You can also wait until it's done.` : `Signing tells ${company} the work is finished.`} It doesn&apos;t take away any of your legal rights if a problem shows up later.</p>
        <Button className="mt-3 h-11 w-full rounded-[9px]" onClick={() => setSigning(true)}>
          <PenLine />
          Sign it off
        </Button>
      </section>
      <AcceptDialog
        open={signing}
        onOpenChange={setSigning}
        title="Sign off the job"
        description={<>&ldquo;{statement}&rdquo;</>}
        agreement="That's right. I understand that typing my name above is my electronic signature."
        submitLabel="Sign off"
        onSubmit={async (fullName, signature) => {
          const r = await signHandoverAction(token, handoverId, { fullName, signature, contentHash });
          if (r.ok) router.refresh();
          return r;
        }}
      />
    </>
  );
}
