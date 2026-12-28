"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { CheckCircle2, RefreshCw } from "lucide-react";
import {
  connectQuickBooksAction,
  disconnectQuickBooksAction,
  retryQuickBooksAction,
  saveQuickBooksSettingsAction,
  sendPastToQuickBooksAction,
  type QuickBooksActionResult,
} from "@/app/app/settings/quickbooks-actions";
import { Panel } from "@/components/app/app-shell";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import type { QuickBooksSettings } from "@/core/quickbooks";
import { Field, control } from "../form-fields";
import { SentList, Warning, type BooksJobView } from "./books-panels";

export type QuickBooksChoicesView = {
  items: { id: string; name: string; account: string | null }[];
  bankAccounts: { id: string; name: string }[];
  vatOn: boolean;
  reverseChargeReady: boolean;
  keepsOurNumbers: boolean;
};

export type QuickBooksView =
  | { state: "unavailable" }
  | { state: "upgrade" }
  | { state: "disconnected"; other: boolean }
  | {
      state: "connected" | "reconnect";
      companyName: string;
      lastError: string | null;
      lastSyncedAt: string | null;
      settings: QuickBooksSettings | null;
      choices: QuickBooksChoicesView | null;
      choicesError: string | null;
      usesReverseCharge: boolean;
      chargesVat: boolean;
      takesOnlinePayments: boolean;
      activity: {
        recent: BooksJobView[];
        pending: number;
        failed: number;
        done: number;
      };
    };

const BENEFITS = [
  "Every invoice you raise appears in QuickBooks within seconds: the client, every line, the right VAT code (including the reverse charge) and the job it's for.",
  "Mark an invoice paid here, or get paid online, and the payment is recorded in QuickBooks, ready to match to your bank.",
  "Paid by bank transfer and matched in QuickBooks? It's marked paid here, and the reminders stop.",
  "See real profit per job and cash in the bank on your Reports page, from QuickBooks' own figures.",
];

/** Settings, QuickBooks: connect, choose where things go, and see what's been sent. */
export function QuickBooksSettingsPanel({ view, canEdit, notice }: { view: QuickBooksView; canEdit: boolean; notice: { ok: boolean; text: string } | null }) {
  const router = useRouter();
  const [message, setMessage] = React.useState<{
    ok: boolean;
    text: string;
  } | null>(notice);
  const [pending, startTransition] = React.useTransition();

  const run = (fn: () => Promise<QuickBooksActionResult>, confirm?: string) => {
    if (confirm && !window.confirm(confirm)) return;
    startTransition(async () => {
      const r = await fn();
      if (r.ok && r.url) {
        window.location.assign(r.url);
        return;
      }
      setMessage(r.ok ? (r.message ? { ok: true, text: r.message } : null) : { ok: false, text: r.message });
      router.refresh();
    });
  };

  const status = message && (
    <p role="status" className={message.ok ? "text-[12.5px] text-success" : "text-[12.5px] text-danger"}>
      {message.text}
    </p>
  );

  if (view.state === "unavailable")
    return (
      <Panel className="max-w-[720px] p-5">
        <h2 className="text-[13.5px] font-semibold">QuickBooks is coming soon</h2>
        <p className="mt-1 text-ink-2">
          It&apos;s built, and we&apos;re finishing the last checks with QuickBooks. You&apos;ll be able to connect here as soon as they&apos;re done.
        </p>
      </Panel>
    );

  if (view.state === "upgrade")
    return (
      <Panel className="max-w-[720px] p-5">
        <Intro />
        <p className="mt-3 text-ink-2">
          QuickBooks comes with invoicing, on the Essentials and Pro plans.{" "}
          <Link href="/app/settings/billing" className="underline underline-offset-2">
            See plans
          </Link>
        </p>
      </Panel>
    );

  if (view.state === "disconnected")
    return (
      <Panel className="flex max-w-[720px] flex-col gap-4 p-5">
        <Intro />
        {view.other ? (
          <p className="text-ink-2">
            You&apos;re connected to Xero. A company uses one or the other, so{" "}
            <Link href="/app/settings/xero" className="underline underline-offset-2">
              disconnect Xero
            </Link>{" "}
            first.
          </p>
        ) : canEdit ? (
          <div className="flex flex-wrap items-center gap-3">
            <Button onClick={() => run(connectQuickBooksAction)} disabled={pending}>
              {pending ? "Opening QuickBooks…" : "Connect to QuickBooks"}
            </Button>
            <span className="text-[12.5px] text-subtle">You&apos;ll sign in to QuickBooks and choose your company. Takes about a minute.</span>
          </div>
        ) : (
          <p className="text-[12.5px] text-subtle">Ask an Admin to connect your QuickBooks.</p>
        )}
        {status}
        {!view.other && (
          <p className="border-t border-muted pt-3 text-[12.5px] text-subtle">
            Use Xero instead?{" "}
            <Link href="/app/settings/xero" className="underline underline-offset-2">
              Go to Xero
            </Link>
          </p>
        )}
      </Panel>
    );

  const { activity } = view;
  return (
    <div className="flex max-w-[860px] flex-col gap-4">
      <Panel className="p-5">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <div className="flex items-center gap-2">
              <h2 className="text-[13.5px] font-semibold">{view.companyName}</h2>
              {view.state === "connected" ? <Badge tone="green">Connected</Badge> : <Badge tone="red">Needs connecting again</Badge>}
            </div>
            <p className="mt-1 text-[12.5px] text-ink-2">
              {view.lastSyncedAt ? `Last sent ${new Date(view.lastSyncedAt).toLocaleString("en-GB", { dateStyle: "medium", timeStyle: "short" })}.` : "Nothing sent yet."}{" "}
              {activity.done} sent, {activity.pending} waiting
              {activity.failed ? `, ${activity.failed} need attention` : ""}.
            </p>
          </div>
          {canEdit && (
            <div className="flex flex-wrap gap-2">
              {view.state === "reconnect" && (
                <Button onClick={() => run(connectQuickBooksAction)} disabled={pending}>
                  Connect again
                </Button>
              )}
              <Button
                variant="ghost"
                disabled={pending}
                onClick={() => run(disconnectQuickBooksAction, "Disconnect QuickBooks? Nothing in QuickBooks is deleted, but new invoices and payments stop going there.")}
              >
                Disconnect
              </Button>
            </div>
          )}
        </div>
        {view.state === "reconnect" && <Warning>{view.lastError ?? "QuickBooks needs you to connect again."}</Warning>}
        {view.choicesError && view.state === "connected" && <Warning>{view.choicesError}</Warning>}
        {view.choices && !view.choices.vatOn && view.chargesVat && (
          <Warning>
            You charge VAT here, but VAT isn&apos;t switched on in QuickBooks. In QuickBooks, go to Taxes, VAT, and set it up. Until then, invoices with VAT wait here.
          </Warning>
        )}
        {view.usesReverseCharge && view.choices?.vatOn && !view.choices.reverseChargeReady && (
          <Warning>
            You have reverse charge quotes, but we can&apos;t find QuickBooks&apos; 20% RC CIS code. In QuickBooks, go to Taxes, VAT, and check it&apos;s switched on. Until then,
            those invoices wait here.
          </Warning>
        )}
        {view.choices && !view.choices.keepsOurNumbers && (
          <Warning>
            QuickBooks may give your invoices its own numbers. To keep the numbers your clients see, open Account and settings in QuickBooks, choose Sales, and switch on Custom
            transaction numbers.
          </Warning>
        )}
        {status && <div className="mt-3">{status}</div>}
      </Panel>

      {view.settings && view.choices && (
        <SettingsForm
          key={JSON.stringify(view.settings)}
          settings={view.settings}
          choices={view.choices}
          canEdit={canEdit}
          takesOnlinePayments={view.takesOnlinePayments}
          onResult={setMessage}
        />
      )}

      <Panel className="p-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-[13.5px] font-semibold">What&apos;s been sent</h2>
          {canEdit && view.state === "connected" && (
            <div className="flex flex-wrap gap-2">
              <Button variant="secondary" disabled={pending} onClick={() => run(retryQuickBooksAction)}>
                <RefreshCw />
                {activity.failed ? "Retry" : "Send now"}
              </Button>
              <Button variant="secondary" disabled={pending} onClick={() => run(sendPastToQuickBooksAction)}>
                Send invoices from{" "}
                {view.settings?.syncFrom
                  ? new Date(`${view.settings.syncFrom}T12:00:00Z`).toLocaleDateString("en-GB", {
                      day: "numeric",
                      month: "short",
                      year: "numeric",
                    })
                  : "the start date"}
              </Button>
            </div>
          )}
        </div>
        <SentList system="QuickBooks" recent={activity.recent} />
      </Panel>
    </div>
  );
}

function Intro() {
  return (
    <div>
      <h2 className="text-[15px] font-semibold">Stop typing invoices into QuickBooks twice</h2>
      <p className="mt-1 text-ink-2">Connect QuickBooks once and your books keep themselves up to date while you get on with the job.</p>
      <ul className="mt-3 flex flex-col gap-2">
        {BENEFITS.map((b) => (
          <li key={b} className="flex items-start gap-2 text-ink-2">
            <CheckCircle2 className="mt-0.5 size-4 flex-none text-success" />
            {b}
          </li>
        ))}
      </ul>
    </div>
  );
}

function SettingsForm({
  settings,
  choices,
  canEdit,
  takesOnlinePayments,
  onResult,
}: {
  settings: QuickBooksSettings;
  choices: QuickBooksChoicesView;
  canEdit: boolean;
  takesOnlinePayments: boolean;
  onResult: (m: { ok: boolean; text: string } | null) => void;
}) {
  const router = useRouter();
  const [s, setS] = React.useState<QuickBooksSettings>(settings);
  const [pending, startTransition] = React.useTransition();
  const set = <K extends keyof QuickBooksSettings>(k: K, v: QuickBooksSettings[K]) => setS((x) => ({ ...x, [k]: v }));

  return (
    <Panel className="p-5">
      <form
        className="flex flex-col gap-4"
        onSubmit={(e) => {
          e.preventDefault();
          startTransition(async () => {
            const r = await saveQuickBooksSettingsAction(s);
            onResult(r.ok ? { ok: true, text: "Saved." } : { ok: false, text: r.message });
            router.refresh();
          });
        }}
      >
        <h2 className="text-[13.5px] font-semibold">Where things go in QuickBooks</h2>
        <fieldset disabled={!canEdit || pending} className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
          <Field label="Product or service" hint="Goes on every invoice line, and decides which income account your sales go to.">
            <select value={s.itemId} onChange={(e) => set("itemId", e.target.value)} className={control}>
              {!choices.items.some((i) => i.id === s.itemId) && <option value={s.itemId}>Choose one</option>}
              {choices.items.map((i) => (
                <option key={i.id} value={i.id}>
                  {i.name}
                  {i.account ? ` (${i.account})` : ""}
                </option>
              ))}
            </select>
          </Field>
          <Field label="Bank account for payments" hint="Payments you mark as received here are recorded against it.">
            <select value={s.bankAccountId ?? ""} onChange={(e) => set("bankAccountId", e.target.value || undefined)} className={control}>
              <option value="">Don&apos;t record payments in QuickBooks</option>
              {choices.bankAccounts.map((a) => (
                <option key={a.id} value={a.id}>
                  {a.name}
                </option>
              ))}
            </select>
          </Field>
          {takesOnlinePayments && (
            <Field label="Online payments (Stripe)" hint="Use a Stripe account in QuickBooks, so the Stripe payout to your bank isn't counted twice.">
              <select value={s.stripeAccountId ?? ""} onChange={(e) => set("stripeAccountId", e.target.value || undefined)} className={control}>
                <option value="">Same as the bank account</option>
                {choices.bankAccounts.map((a) => (
                  <option key={a.id} value={a.id}>
                    {a.name}
                  </option>
                ))}
              </select>
            </Field>
          )}
          <Field label="Profit per job" hint="Each job sits under its client in QuickBooks, so you can put costs against it too.">
            <select value={s.trackJobs ? "yes" : ""} onChange={(e) => set("trackJobs", e.target.value === "yes")} className={control}>
              <option value="yes">Add each job under its client</option>
              <option value="">Put invoices on the client only</option>
            </select>
          </Field>
          <Field label="Send invoices issued from" hint="Earlier ones stay out of QuickBooks unless you send them.">
            <input type="date" value={s.syncFrom} onChange={(e) => set("syncFrom", e.target.value)} className={control} />
          </Field>
          <Field
            label="Invoice number prefix in QuickBooks"
            hint={s.numberPrefix ? `INV-0001 shows as ${s.numberPrefix}INV-0001 in QuickBooks.` : "Add one (like BOS-) if QuickBooks already has its own INV-0001."}
          >
            <input value={s.numberPrefix} maxLength={10} onChange={(e) => set("numberPrefix", e.target.value.toUpperCase())} placeholder="None" className={control} />
          </Field>
          <label className="flex items-start gap-2 self-end pb-1">
            <input type="checkbox" checked={s.pullPayments} onChange={(e) => set("pullPayments", e.target.checked)} className="mt-0.5" />
            <span>Mark invoices paid here when they&apos;re paid in QuickBooks</span>
          </label>
        </fieldset>
        {canEdit && (
          <div>
            <Button type="submit" disabled={pending}>
              {pending ? "Saving…" : "Save"}
            </Button>
          </div>
        )}
      </form>
    </Panel>
  );
}
