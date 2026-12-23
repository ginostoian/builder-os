"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { CalendarClock, CircleX } from "lucide-react";
import { recordCancellation } from "@/app/app/quotes/actions";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { canStillCancel, cancelBy, refundBy, startFrom } from "@/core/cancellation";
import { TEXT } from "@/core/limits";
import { formatGBP } from "@/core/money";
import { longDate } from "@/core/quote-snapshot";
import { cn } from "@/lib/utils";
import { control } from "../form-fields";

export type Cancelled = { fullName: string; note: string | null; memberId: string | null; createdAt: Date; startEarly: boolean | null; paid: number; unpaid: number };

/** On an accepted quote: whether the client can still cancel, and what that means for starting. */
export function CoolingOff({ acceptedAt, startEarly }: { acceptedAt: Date; startEarly: boolean }) {
  if (!canStillCancel(acceptedAt)) return null;
  return (
    <div className={cn("rounded-[10px] px-3.5 py-3", startEarly ? "bg-surface" : "bg-warning-soft")}>
      <div className={cn("flex items-center gap-2 font-medium", !startEarly && "text-warning")}>
        <CalendarClock className="size-4 flex-none" />
        {startEarly ? "You can start now" : `Don't start before ${longDate(startFrom(acceptedAt))}`}
      </div>
      <p className="mt-1 text-[12.5px] text-ink-2">
        {startEarly
          ? `They asked for an early start when they signed. They can still cancel until the end of ${longDate(cancelBy(acceptedAt))}, but they'd pay for the work done. Keep a dated record of it.`
          : `They can cancel until the end of ${longDate(cancelBy(acceptedAt))} and didn't ask for an early start. If they cancel, you can't charge for work done before then, and any deposit goes back.`}
      </p>
    </div>
  );
}

/** On a cancelled quote: what happened, and what's left to put right. */
export function CancelledPanel({ cancelled, clientName, hasNotice }: { cancelled: Cancelled; clientName: string; hasNotice: boolean }) {
  return (
    <div className="rounded-[10px] bg-danger-soft px-3.5 py-3">
      <div className="flex items-center gap-2 font-medium text-danger">
        <CircleX className="size-4" />
        Cancelled {longDate(cancelled.createdAt)}
      </div>
      <p className="mt-1 text-[12.5px] text-ink-2">
        {cancelled.memberId ? `Recorded by your team. ${cancelled.fullName} told you.` : `${cancelled.fullName} cancelled in their portal.`}
      </p>
      {cancelled.note && <p className="mt-1.5 text-[12.5px] whitespace-pre-line text-ink-2">&ldquo;{cancelled.note}&rdquo;</p>}
      <ul className="mt-2 flex list-disc flex-col gap-1 pl-4 text-[12.5px] text-ink-2">
        {cancelled.paid > 0 && (
          <li>
            {clientName} has paid {formatGBP(cancelled.paid)}.{" "}
            {cancelled.startEarly ? `Keep what covers the work done and refund the rest${hasNotice ? ` by ${longDate(refundBy(cancelled.createdAt))}` : ""}.` : hasNotice ? `Refund it by ${longDate(refundBy(cancelled.createdAt))}.` : "Agree with them what goes back."}
          </li>
        )}
        {cancelled.unpaid > 0 && <li>{formatGBP(cancelled.unpaid)} is still invoiced. They asked for an early start, so charge only for the work done and cancel the rest.</li>}
        <li>Stop any orders and tell your trades. If you started a project for it, put that on hold.</li>
      </ul>
    </div>
  );
}

/** The client cancelled by letter, email or phone, or you both agreed to call it off. */
export function RecordCancellation({ quoteId, clientName, startEarly }: { quoteId: string; clientName: string; startEarly: boolean }) {
  const router = useRouter();
  const [open, setOpen] = React.useState(false);
  const [fullName, setFullName] = React.useState(clientName);
  const [note, setNote] = React.useState("");
  const [error, setError] = React.useState<string>();
  const [pending, startTransition] = React.useTransition();
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <button type="button" className="self-start text-[12.5px] text-subtle underline underline-offset-2 hover:text-ink">
          Client cancelled?
        </button>
      </DialogTrigger>
      <DialogContent>
        <DialogTitle>Record a cancellation</DialogTitle>
        <DialogDescription>
          For when {clientName} cancels by letter, email or phone, or you both agree to call it off. This can&apos;t be undone.{" "}
          {startEarly ? "Unpaid invoices stay, because they asked for an early start: check which are owed." : "Unpaid invoices on this quote are cancelled too."}
        </DialogDescription>
        <form
          className="mt-5 flex flex-col gap-3.5"
          onSubmit={(e) => {
            e.preventDefault();
            startTransition(async () => {
              const r = await recordCancellation(quoteId, { fullName: fullName.trim(), note: note.trim() || undefined });
              if (r.ok) {
                setOpen(false);
                router.refresh();
              } else setError(r.message);
            });
          }}
        >
          <label className="flex flex-col gap-1.5 text-[12.5px] font-medium">
            Who told you
            <input value={fullName} onChange={(e) => setFullName(e.target.value)} maxLength={TEXT.name} required className={control} />
          </label>
          <label className="flex flex-col gap-1.5 text-[12.5px] font-medium">
            How and why (optional)
            <textarea value={note} onChange={(e) => setNote(e.target.value)} maxLength={TEXT.note} rows={3} placeholder="Emailed on Tuesday. Buying a different house." className={cn(control, "h-auto resize-y py-2 font-normal leading-normal")} />
          </label>
          {error && <p className="text-[12.5px] text-danger">{error}</p>}
          <Button type="submit" variant="destructive" size="md" disabled={pending || !fullName.trim()}>
            {pending ? "Saving…" : "Mark as cancelled"}
          </Button>
        </form>
      </DialogContent>
    </Dialog>
  );
}
