"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { cancelContractAction } from "@/app/portal/actions";
import { Button } from "@/components/ui/button";
import { canStillCancel, cancelBy, cancellationForm, cancellationNotice, refundBy } from "@/core/cancellation";
import { longDate, type QuoteSnapshot } from "@/core/quote-snapshot";
import { DeclineDialog, type CancelRights, type PortalCancelled } from "./portal-quote";

/** The homeowner's right to cancel, printed with the quote. */
export function CancellationNotice({ snapshot }: { snapshot: QuoteSnapshot }) {
  if (!snapshot.cancellation) return null;
  const company = snapshot.company.tradingName ?? snapshot.company.name;
  return (
    <section className="rounded-[14px] bg-card px-6 py-5 shadow-ring print:shadow-none">
      {cancellationNotice(company, snapshot.cancellation).map((n) => (
        <div key={n.heading} className="mb-4">
          <h2 className="mb-1.5 font-semibold">{n.heading}</h2>
          <p className="leading-[1.6] whitespace-pre-line text-ink-2">{n.body}</p>
        </div>
      ))}
      <details className="print:hidden">
        <summary className="cursor-pointer text-[12.5px] font-medium text-ink-2">Cancellation form</summary>
        <CancellationFormText company={company} snapshot={snapshot} />
      </details>
      <div className="hidden print:block print:break-inside-avoid">
        <h2 className="font-semibold">Cancellation form</h2>
        <CancellationFormText company={company} snapshot={snapshot} />
      </div>
    </section>
  );
}

const CancellationFormText = ({ company, snapshot }: { company: string; snapshot: QuoteSnapshot }) => (
  <>
    <p className="mt-1.5 text-[12.5px] text-subtle">Only fill this in if you want to cancel.</p>
    <p className="mt-2 rounded-lg bg-surface px-4 py-3 text-[12.5px] leading-[1.9] whitespace-pre-line text-ink-2">{cancellationForm(company, snapshot.cancellation!, snapshot.quote, snapshot.client.name)}</p>
  </>
);

/** Under the signature: how long they have to change their mind, and the button to do it. */
export function CancelContract({
  token,
  company,
  quoteNumber,
  rights,
  cancelled,
  hasNotice,
}: {
  token: string | null;
  company: string;
  quoteNumber: number;
  /** When their 14 days started, or null if they don't have them. */
  rights: CancelRights;
  cancelled: PortalCancelled;
  hasNotice: boolean;
}) {
  const router = useRouter();
  const [open, setOpen] = React.useState(false);
  if (cancelled) {
    return (
      <div className="mt-4 rounded-[10px] bg-surface px-3.5 py-3 text-ink-2">
        <div className="font-medium text-ink">Cancelled on {longDate(cancelled.createdAt)}</div>
        {hasNotice && (
          <p className="mt-1 text-[12.5px]">
            {cancelled.startEarly
              ? `You asked for work to start early, so you'll pay for what was done up to then. Anything you've paid beyond that comes back to you by ${longDate(refundBy(cancelled.createdAt))}.`
              : `If you've paid anything, ${company} has until ${longDate(refundBy(cancelled.createdAt))} to pay it back.`}
          </p>
        )}
      </div>
    );
  }
  if (!rights || !canStillCancel(rights.from)) return null;
  return (
    <div className="mt-3 text-[12.5px] text-ink-2">
      <p>
        Changed your mind? You can cancel until the end of {longDate(cancelBy(rights.from))}.
        {rights.startEarly ? " You asked for work to start before then, so you'd pay for what's been done." : ""}
      </p>
      <Button variant="ghost" className="mt-1.5 h-9 w-full rounded-[9px]" onClick={() => setOpen(true)} disabled={token === null}>
        Cancel this contract
      </Button>
      {token !== null && (
        <DeclineDialog
          open={open}
          onOpenChange={setOpen}
          company={company}
          title="Cancel this contract"
          submitLabel="Cancel the contract"
          onSubmit={async (fullName, note) => {
            const r = await cancelContractAction(token, quoteNumber, { fullName, note: note || undefined });
            if (r.ok) router.refresh();
            return r;
          }}
        />
      )}
    </div>
  );
}
