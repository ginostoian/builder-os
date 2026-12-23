"use client";

import { vatLabel, type VatTreatment } from "@/core/vat";
import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { FileText } from "lucide-react";
import { createInvoice, setRetentionDate } from "@/app/app/payments/actions";
import { INVOICE_STATE, shortDate } from "@/components/app/invoices/status";
import { control } from "@/components/app/form-fields";
import { cn } from "@/lib/utils";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Dialog, DialogClose, DialogContent, DialogDescription, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { formatGBP } from "@/core/money";
import { addDays, invoiceRef, invoiceState, ukToday } from "@/core/payment-plan";
import type { SnapshotStage } from "@/core/quote-snapshot";

export type BillableVariation = { id: string; number: number; title: string; totalPence: number };
/** Something bought on the client's behalf, ready to bill back (`totalPence` includes VAT at the quote's rate). */
export type BillableRecharge = { id: string; description: string; supplier: string | null; totalPence: number };

/** Money held back from an earlier invoice, still to ask for. */
export type HeldRow = { id: string; invoiceNumber: number; totalPence: number; releaseOn: string };

export type ScheduleRow = SnapshotStage & { invoice: { id: string; number: number; status: string; dueDate: string; paidOn: string | null; heldPence: number } | null };

const dueText = (s: SnapshotStage) => (s.dueKind === "on_acceptance" ? "On acceptance" : s.dueKind === "date" && s.dueDate ? shortDate(s.dueDate) : "At a stage of work");

/** An accepted quote's payments: each one's invoice and where it stands, or a button to raise it. */
export function PaymentSchedule({
  quoteId,
  rows,
  billable,
  recharges = [],
  held = [],
  canInvoice,
  bankReady,
  emailEnabled,
  clientName,
  clientEmail,
  vatTreatment,
}: {
  quoteId: string;
  rows: ScheduleRow[];
  billable: BillableVariation[];
  recharges?: BillableRecharge[];
  held?: HeldRow[];
  canInvoice: boolean;
  bankReady: boolean;
  emailEnabled: boolean;
  clientName: string;
  clientEmail: string | null;
  vatTreatment?: VatTreatment;
}) {
  const today = ukToday();
  const paid = rows.reduce((a, r) => a + (r.invoice?.status === "paid" ? r.amount - r.invoice.heldPence : 0), 0);
  const total = rows.reduce((a, r) => a + r.amount, 0);
  return (
    <div>
      <div className="mb-2 flex items-baseline justify-between">
        <span className="text-xs font-medium text-subtle">Payment schedule</span>
        <span className="text-[12px] text-subtle tabular">
          {formatGBP(paid)} of {formatGBP(total)} paid
        </span>
      </div>
      <div className="mb-2 h-1.5 overflow-hidden rounded-full bg-muted" aria-hidden>
        <div className="h-full bg-success" style={{ width: `${total ? (paid / total) * 100 : 0}%` }} />
      </div>
      {canInvoice && !bankReady && (
        <p className="mb-2 rounded-lg bg-warning-soft px-3 py-2 text-[12px] text-warning">
          Add your bank details in{" "}
          <Link href="/app/settings/payments" className="underline underline-offset-2">
            Settings
          </Link>{" "}
          before raising invoices.
        </p>
      )}
      <ol className="flex flex-col divide-y divide-hairline rounded-[10px] shadow-ring">
        {rows.map((r) => {
          const state = r.invoice ? INVOICE_STATE[invoiceState(r.invoice.status, r.invoice.dueDate, today)] : null;
          return (
            <li key={r.id} className="flex flex-col gap-1.5 px-3 py-2.5">
              <div className="flex items-baseline justify-between gap-2">
                <span className="min-w-0 truncate font-medium">{r.label}</span>
                <span className="font-medium tabular">{formatGBP(r.amount)}</span>
              </div>
              <div className="flex items-center justify-between gap-2 text-[12px] text-subtle">
                {r.invoice ? (
                  <>
                    <Link href={`/app/invoices/${r.invoice.id}`} className="font-mono text-ink-2 underline-offset-2 hover:underline">
                      {invoiceRef(r.invoice.number)}
                    </Link>
                    <span className="flex items-center gap-2">
                      {r.invoice.heldPence > 0 && `${formatGBP(r.invoice.heldPence)} held · `}
                      {r.invoice.paidOn ? `Paid ${shortDate(r.invoice.paidOn)}` : `Due ${shortDate(r.invoice.dueDate)}`}
                      {state && <Badge tone={state.tone}>{state.label}</Badge>}
                    </span>
                  </>
                ) : (
                  <>
                    <span>{dueText(r)}</span>
                    {canInvoice && <CreateInvoiceButton quoteId={quoteId} row={r} billable={billable} recharges={recharges} disabled={!bankReady} emailEnabled={emailEnabled} clientName={clientName} clientEmail={clientEmail} vatTreatment={vatTreatment} />}
                  </>
                )}
              </div>
            </li>
          );
        })}
      </ol>
      {held.length > 0 && (
        <div className="mt-2 rounded-[10px] px-3 py-2.5 text-[12.5px] shadow-ring">
          <div className="flex items-center justify-between gap-2">
            <span>
              <span className="font-medium">{formatGBP(held.reduce((a, h) => a + h.totalPence, 0))} retention</span>
              <span className="text-ink-2"> still held by {clientName}</span>
            </span>
            {canInvoice && <CreateInvoiceButton quoteId={quoteId} billable={billable} recharges={recharges} held={held} disabled={!bankReady} emailEnabled={emailEnabled} clientName={clientName} clientEmail={clientEmail} vatTreatment={vatTreatment} />}
          </div>
          <ul className="mt-1.5 flex flex-col gap-1 text-[12px] text-subtle">
            {held.map((h) => (
              <li key={h.id} className="flex flex-wrap items-center justify-between gap-x-2 gap-y-1">
                <span className="flex items-center gap-1.5">
                  {formatGBP(h.totalPence)}
                  {h.releaseOn <= today && <Badge tone="amber">Due now</Badge>}
                </span>
                {canInvoice ? <ReleaseDate quoteId={quoteId} row={h} /> : <span>Due {shortDate(h.releaseOn)}</span>}
              </li>
            ))}
          </ul>
        </div>
      )}
      {canInvoice && recharges.length > 0 && (
        <div className="mt-2 flex items-center justify-between gap-2 rounded-[10px] bg-warning-soft/50 px-3 py-2.5 text-[12.5px]">
          <span>
            <span className="font-medium">{recharges.length} purchase{recharges.length > 1 ? "s" : ""} made for the client</span>
            <span className="text-ink-2"> to bill back, {formatGBP(recharges.reduce((a, r) => a + r.totalPence, 0))} {vatLabel(vatTreatment)}</span>
          </span>
          <CreateInvoiceButton quoteId={quoteId} billable={billable} recharges={recharges} disabled={!bankReady} emailEnabled={emailEnabled} clientName={clientName} clientEmail={clientEmail} vatTreatment={vatTreatment} />
        </div>
      )}
    </div>
  );
}

/** When some held money falls due. Saved as soon as it's changed. */
function ReleaseDate({ quoteId, row }: { quoteId: string; row: HeldRow }) {
  const router = useRouter();
  const [error, setError] = React.useState(false);
  const [pending, startTransition] = React.useTransition();
  return (
    <label className="ml-auto flex items-center gap-1.5">
      Due
      <input
        type="date"
        defaultValue={row.releaseOn}
        disabled={pending}
        aria-invalid={error}
        onBlur={(e) => {
          const value = e.target.value;
          if (!value || value === row.releaseOn) return;
          startTransition(async () => {
            const r = await setRetentionDate({ quoteId, retentionId: row.id, releaseOn: value });
            setError(!r.ok);
            router.refresh();
          });
        }}
        className={cn(control, "h-7 w-[128px] px-1.5 text-[12px]", error && "text-danger")}
      />
    </label>
  );
}

function CreateInvoiceButton({
  quoteId,
  row,
  billable,
  recharges,
  held,
  disabled,
  emailEnabled,
  clientName,
  clientEmail,
  vatTreatment,
}: {
  quoteId: string;
  vatTreatment?: VatTreatment;
  /** The payment to invoice; without one, it's an invoice for purchases (and variations) on their own. */
  row?: ScheduleRow;
  billable: BillableVariation[];
  recharges: BillableRecharge[];
  /** Asking for retention: these are what can be released. */
  held?: HeldRow[];
  disabled: boolean;
  emailEnabled: boolean;
  clientName: string;
  clientEmail: string | null;
}) {
  const [picked, setPicked] = React.useState<Set<string>>(() => new Set());
  const [pickedRecharges, setPickedRecharges] = React.useState<Set<string>>(() => new Set(row || held ? [] : recharges.map((r) => r.id)));
  const [pickedHeld, setPickedHeld] = React.useState<Set<string>>(() => new Set((held ?? []).filter((h) => h.releaseOn <= ukToday()).map((h) => h.id)));
  const [hold, setHold] = React.useState(false);
  const [holdPct, setHoldPct] = React.useState("5");
  const [holdDates, setHoldDates] = React.useState<string[]>(() => [addDays(ukToday(), 182)]);
  const work = (row?.amount ?? 0) + billable.filter((v) => picked.has(v.id)).reduce((a, v) => a + v.totalPence, 0);
  const rateBps = Math.round(Number(holdPct) * 100);
  const holdValid = Number.isFinite(rateBps) && rateBps >= 1 && rateBps <= 5_000 && holdDates.every((d) => d > ukToday());
  const holdBack = hold && !held ? { rateBps, releaseOn: holdDates } : undefined;
  const heldBack = holdBack && holdValid ? Math.round((work * rateBps) / 10_000) : 0;
  const total =
    work - heldBack + (held ?? []).filter((h) => pickedHeld.has(h.id)).reduce((a, h) => a + h.totalPence, 0) + recharges.filter((r) => pickedRecharges.has(r.id)).reduce((a, r) => a + r.totalPence, 0);
  const toggle = (set: React.Dispatch<React.SetStateAction<Set<string>>>, id: string, on: boolean) =>
    set((prev) => {
      const next = new Set(prev);
      if (on) next.add(id);
      else next.delete(id);
      return next;
    });
  const router = useRouter();
  const canEmail = emailEnabled && Boolean(clientEmail);
  const [open, setOpen] = React.useState(false);
  const [email, setEmail] = React.useState(canEmail);
  const [error, setError] = React.useState<string>();
  const [pending, startTransition] = React.useTransition();
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button variant="secondary" disabled={disabled}>
          <FileText className="text-ink-2" />
          {row ? "Create invoice" : held ? "Ask for it" : "Bill to client"}
        </Button>
      </DialogTrigger>
      <DialogContent>
        <DialogTitle>{row ? `Invoice ${row.label.toLowerCase()}?` : held ? "Invoice the retention" : "Bill purchases back to the client"}</DialogTitle>
        <DialogDescription>
          {row ? (
            <>
              {formatGBP(row.amount)} {vatLabel(vatTreatment)}, payable by bank transfer. {row.dueKind === "date" && row.dueDate ? `Due ${shortDate(row.dueDate)} (or after your payment terms if that's passed).` : "Due after your payment terms."} It also appears in {clientName}&apos;s portal.
            </>
          ) : held ? (
            <>The money held back from earlier invoices. Due after your payment terms, and it appears in {clientName}&apos;s portal.</>
          ) : (
            <>Things you bought on {clientName}&apos;s behalf, on an invoice of their own. Due after your payment terms, and it appears in their portal.</>
          )}
        </DialogDescription>
        {held && (
          <fieldset className="mt-4 flex min-w-0 flex-col gap-1.5">
            <legend className="mb-1.5 text-[12.5px] font-medium">Retention to release</legend>
            {held.map((h) => (
              <label key={h.id} className="flex items-center gap-2">
                <input type="checkbox" checked={pickedHeld.has(h.id)} onChange={(e) => toggle(setPickedHeld, h.id, e.target.checked)} />
                <span className="min-w-0 flex-1 truncate">
                  {invoiceRef(h.invoiceNumber)}
                  <span className="text-subtle"> · due {shortDate(h.releaseOn)}</span>
                </span>
                <span className="tabular">{formatGBP(h.totalPence)}</span>
              </label>
            ))}
          </fieldset>
        )}
        {recharges.length > 0 && (
          <fieldset className="mt-4 flex min-w-0 flex-col gap-1.5">
            <legend className="mb-1.5 text-[12.5px] font-medium">{row ? "Add purchases made for the client" : "Purchases made for the client"}</legend>
            {recharges.map((r) => (
              <label key={r.id} className="flex items-center gap-2">
                <input type="checkbox" checked={pickedRecharges.has(r.id)} onChange={(e) => toggle(setPickedRecharges, r.id, e.target.checked)} />
                <span className="min-w-0 flex-1 truncate">
                  {r.description}
                  {r.supplier && <span className="text-subtle"> · {r.supplier}</span>}
                </span>
                <span className="tabular">{formatGBP(r.totalPence)}</span>
              </label>
            ))}
          </fieldset>
        )}
        {billable.length > 0 && (
          <fieldset className="mt-4 flex min-w-0 flex-col gap-1.5">
            <legend className="mb-1.5 text-[12.5px] font-medium">Add approved variations</legend>
            {billable.map((v) => (
              <label key={v.id} className="flex items-center gap-2">
                <input type="checkbox" checked={picked.has(v.id)} onChange={(e) => toggle(setPicked, v.id, e.target.checked)} />
                <span className="min-w-0 flex-1 truncate">
                  V{v.number} {v.title}
                </span>
                <span className="tabular">{formatGBP(v.totalPence)}</span>
              </label>
            ))}
          </fieldset>
        )}
        {row && (
          <div className="mt-4 flex flex-col gap-2">
            <label className="flex items-center gap-2">
              <input type="checkbox" checked={hold} onChange={(e) => setHold(e.target.checked)} />
              <span>The client is holding back retention</span>
            </label>
            {hold && (
              <div className="flex flex-col gap-2 rounded-[10px] bg-surface p-3 text-[12.5px]">
                <label className="flex items-center gap-2">
                  <input value={holdPct} onChange={(e) => setHoldPct(e.target.value)} inputMode="decimal" className={cn(control, "h-7 w-14 text-right")} aria-label="Retention percentage" />% of the work, {holdDates.length === 2 ? "half due on each date" : "due on"}
                </label>
                <div className="flex flex-wrap items-center gap-2">
                  {holdDates.map((d, i) => (
                    <input key={i} type="date" value={d} min={addDays(ukToday(), 1)} aria-label={i ? "Second release date" : "Release date"} onChange={(e) => setHoldDates((x) => x.map((v, j) => (j === i ? e.target.value : v)))} className={cn(control, "h-7 w-[132px] px-1.5")} />
                  ))}
                  <button type="button" className="text-ink-2 underline underline-offset-2" onClick={() => setHoldDates((x) => (x.length === 2 ? [x[1]] : [addDays(ukToday(), 14), x[0]]))}>
                    {holdDates.length === 2 ? "All on one date" : "Release it in two halves"}
                  </button>
                </div>
                <p className="text-subtle">We&apos;ll remind you to ask for it on the day.</p>
              </div>
            )}
          </div>
        )}
        {(picked.size > 0 || pickedRecharges.size > 0 || pickedHeld.size > 0 || heldBack > 0) && (
          <div className="mt-2 flex justify-between border-t border-hairline pt-1.5 font-medium tabular">
            <span>Invoice total</span>
            <span>{formatGBP(total)}</span>
          </div>
        )}
        <label className="mt-4 flex items-center gap-2">
          <input type="checkbox" checked={email} disabled={!canEmail} onChange={(e) => setEmail(e.target.checked)} />
          <span className={canEmail ? undefined : "text-subtle"}>{canEmail ? `Email it to ${clientEmail}` : clientEmail ? "Email isn't set up yet" : `${clientName} has no email address`}</span>
        </label>
        {error && <p className="mt-3 text-danger">{error}</p>}
        <div className="mt-5 flex justify-end gap-2">
          <DialogClose asChild>
            <Button variant="ghost">Cancel</Button>
          </DialogClose>
          <Button
            disabled={pending || total <= 0 || Boolean(holdBack && !holdValid)}
            onClick={() =>
              startTransition(async () => {
                const r = await createInvoice({ quoteId, stageId: row?.id, variationIds: [...picked], expenseIds: [...pickedRecharges], retentionIds: [...pickedHeld], holdBack, email: email && canEmail });
                if (!r.ok) return setError(r.message);
                if (r.emailError) setError(`Invoice created, but: ${r.emailError}`);
                else setOpen(false);
                router.refresh();
              })
            }
          >
            {pending ? "Creating…" : email && canEmail ? "Create and email" : "Create invoice"}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
