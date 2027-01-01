"use client";

import { useEffect, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { planQuoteOptionsAction, type PlanQuoteOptions } from "@/app/app/floor-plans/actions";
import { kitchenToQuoteAction } from "@/app/app/floor-plans/kitchen-actions";
import { quoteRef } from "@/core/quote";
import { formatGBP } from "@/core/money";
import { QUOTE_DETAIL, totals, type PricedPart, type QuoteDetail } from "@/core/kitchen/parts";
import { Field, control } from "@/components/app/form-fields";
import type { Check } from "@/core/kitchen/checks";
import { CheckedFirst } from "./problems";
import { Button } from "@/components/ui/button";
import { DialogDescription, DialogTitle } from "@/components/ui/dialog";

type Plan = { id: string; name: string; clientId: string | null };

export function KitchenToQuote({ plan, parts, markupBps, problems, onShow, beforeSend }: { plan: Plan; parts: PricedPart[]; markupBps: number; problems: Check[]; onShow: () => void; beforeSend: () => Promise<boolean> }) {
  const [options, setOptions] = useState<PlanQuoteOptions | null>(null);
  const [failed, setFailed] = useState("");
  useEffect(() => {
    let gone = false;
    planQuoteOptionsAction(plan.id)
      .then((r) => !gone && (r.ok ? setOptions(r.options) : setFailed(r.message)))
      .catch(() => !gone && setFailed("Couldn't load your quotes. Check your connection and try again."));
    return () => {
      gone = true;
    };
  }, [plan.id]);
  return (
    <div className="flex flex-col gap-4 text-[13px]">
      <div>
        <DialogTitle>Add the kitchen to a quote</DialogTitle>
        <DialogDescription>Uses the prices from your list, with your markup on top.</DialogDescription>
      </div>
      {options ? <Form plan={plan} parts={parts} markupBps={markupBps} problems={problems} onShow={onShow} options={options} beforeSend={beforeSend} /> : <p role={failed ? "alert" : "status"} className={failed ? "text-danger" : "text-subtle"}>{failed || "Loading your quotes…"}</p>}
    </div>
  );
}

function Form({ plan, parts, markupBps, problems, onShow, options, beforeSend }: { plan: Plan; parts: PricedPart[]; markupBps: number; problems: Check[]; onShow: () => void; options: PlanQuoteOptions; beforeSend: () => Promise<boolean> }) {
  const router = useRouter();
  const sum = totals(parts, markupBps);
  const unpriced = sum.unpriced === parts.length;
  const [quoteId, setQuoteId] = useState(options.drafts[0]?.id ?? "");
  const [clientId, setClientId] = useState(plan.clientId ?? "");
  const [title, setTitle] = useState(plan.name);
  const [detail, setDetail] = useState<QuoteDetail>(unpriced ? "items" : "groups");
  const [attach, setAttach] = useState(true);
  const [checked, setChecked] = useState(false);
  const [error, setError] = useState("");
  const [pending, start] = useTransition();
  return (
    <form
      className="flex flex-col gap-4"
      onSubmit={(e) => {
        e.preventDefault();
        setError("");
        if (!quoteId && !clientId) return setError("Choose who the quote is for.");
        if (!quoteId && !title.trim()) return setError("Give the quote a title.");
        start(async () => {
          try {
            if (!(await beforeSend())) return setError("The kitchen hasn't saved yet. Check your connection and try again.");
            const r = await kitchenToQuoteAction({ planId: plan.id, target: quoteId ? { quoteId } : { clientId, title: title.trim() }, detail, attach });
            if (!r.ok) return setError(r.message);
            router.push(`/app/quotes/${r.quoteId}`);
          } catch {
            setError("That didn't work. Check your connection and try again.");
          }
        });
      }}
    >
      <CheckedFirst problems={problems} ok={checked} onOk={setChecked} onShow={onShow} />
      <Field label="Quote">
        <select className={control} value={quoteId} onChange={(e) => setQuoteId(e.target.value)}>
          <option value="">A new quote</option>
          {options.drafts.map((q) => (
            <option key={q.id} value={q.id}>
              {quoteRef(q.number)} · {q.title} ({q.clientName})
            </option>
          ))}
        </select>
      </Field>
      {!quoteId && (
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="Client">
            <select className={control} value={clientId} disabled={Boolean(plan.clientId)} onChange={(e) => setClientId(e.target.value)}>
              <option value="">Choose a client…</option>
              {options.clients.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
          </Field>
          <Field label="Title">
            <input className={control} value={title} maxLength={200} onChange={(e) => setTitle(e.target.value)} />
          </Field>
        </div>
      )}
      <fieldset className="flex flex-col gap-2">
        <legend className="mb-1.5 text-[12.5px] font-medium">What the client sees</legend>
        {(Object.keys(QUOTE_DETAIL) as QuoteDetail[]).map((d) => (
          <label key={d} className="flex cursor-pointer items-center gap-2.5 has-disabled:opacity-50">
            <input type="radio" name="detail" className="size-4 accent-(--brand)" checked={detail === d} disabled={unpriced && d !== "items"} onChange={() => setDetail(d)} />
            {QUOTE_DETAIL[d]}
          </label>
        ))}
      </fieldset>
      <label className="flex cursor-pointer items-start gap-2.5">
        <input type="checkbox" className="mt-0.5 size-4 accent-(--brand)" checked={attach} onChange={(e) => setAttach(e.target.checked)} />
        <span>
          Attach the kitchen
          <span className="block text-[12px] text-subtle">Your client can see the plan and walk round it in 3D from the quote, as it looks when you send it.</span>
        </span>
      </label>
      <p className="rounded-lg bg-surface-2 px-3 py-2.5 text-[12.5px] text-ink-2">
        {unpriced ? "Nothing has a price yet, so each item goes on at £0.00 for you to price on the quote." : `${formatGBP(sum.sell)} before VAT.${sum.unpriced ? ` ${sum.unpriced} ${sum.unpriced === 1 ? "item has" : "items have"} no price, so ${sum.unpriced === 1 ? "it's" : "they're"} left out.` : ""}`}
      </p>
      <div className="flex items-center gap-3">
        {error && <p role="alert" className="flex-1 text-danger">{error}</p>}
        <Button type="submit" disabled={pending || (problems.length > 0 && !checked)} className="ml-auto">
          {pending ? "Adding…" : quoteId ? "Add to the quote" : "Create the quote"}
        </Button>
      </div>
    </form>
  );
}
