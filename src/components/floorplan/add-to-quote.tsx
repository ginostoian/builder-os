"use client";

import { useEffect, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { planQuoteOptionsAction, planToQuoteAction, type PlanQuoteOptions } from "@/app/app/floor-plans/actions";
import { Field, control } from "@/components/app/form-fields";
import { Button } from "@/components/ui/button";
import { DialogDescription, DialogTitle } from "@/components/ui/dialog";
import type { PlanDoc } from "@/core/floorplan/plan";
import { quoteRef } from "@/core/quote";
import { MeasureFields, measureSummary, useMeasures } from "./measure-fields";

type Plan = { id: string; name: string; clientId: string | null };

/** In the plan editor: put this plan on a quote, with its measurements as lines. */
export function AddToQuote({ plan, doc, beforeSend }: { plan: Plan; doc: PlanDoc; beforeSend: () => Promise<boolean> }) {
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
    <>
      <div className="px-6 pt-6">
        <DialogTitle>Add to a quote</DialogTitle>
        <DialogDescription>Each room becomes a section, with its sizes already filled in.</DialogDescription>
      </div>
      {options ? <AddToQuoteForm plan={plan} doc={doc} options={options} beforeSend={beforeSend} /> : <p role={failed ? "alert" : "status"} className={failed ? "p-6 text-danger" : "p-6 text-subtle"}>{failed || "Loading your quotes and library…"}</p>}
    </>
  );
}

/** Separate from the loading, so its fields can start from what was loaded. */
export function AddToQuoteForm({ plan, doc, options, beforeSend }: { plan: Plan; doc: PlanDoc; options: PlanQuoteOptions; beforeSend: () => Promise<boolean> }) {
  const router = useRouter();
  const m = useMeasures(doc);
  const [quoteId, setQuoteId] = useState(options.drafts[0]?.id ?? "");
  const [clientId, setClientId] = useState(plan.clientId ?? "");
  const [title, setTitle] = useState(plan.name);
  const [measure, setMeasure] = useState(true);
  const [attach, setAttach] = useState(true);
  const [error, setError] = useState("");
  const [pending, start] = useTransition();
  const sections = measure ? m.sections : [];
  const nothing = !attach && sections.length === 0;

  return (
    <form
      className="flex min-h-0 flex-1 flex-col"
      onSubmit={(e) => {
        e.preventDefault();
        setError("");
        if (!quoteId && !clientId) return setError("Choose who the quote is for.");
        if (!quoteId && !title.trim()) return setError("Give the quote a title.");
        start(async () => {
          try {
            if (!(await beforeSend())) return setError("The plan hasn't saved yet. Check your connection and try again.");
            const r = await planToQuoteAction({ planId: plan.id, target: quoteId ? { quoteId } : { clientId, title: title.trim() }, sections, attach });
            if (!r.ok) return setError(r.message);
            router.push(`/app/quotes/${r.quoteId}`);
          } catch {
            setError("That didn't work. Check your connection and try again.");
          }
        });
      }}
    >
      <div className="flex min-h-0 flex-1 flex-col gap-5 overflow-auto px-6 py-4">
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="Quote" className="sm:col-span-2">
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
            <>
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
            </>
          )}
        </div>
        <label className="flex cursor-pointer items-start gap-2.5">
          <input type="checkbox" className="mt-0.5 size-4 accent-(--brand)" checked={attach} onChange={(e) => setAttach(e.target.checked)} />
          <span>
            Attach the plan
            <span className="block text-[12px] text-subtle">Your client sees it with the quote, as it looks when you send it.</span>
          </span>
        </label>
        <label className="flex cursor-pointer items-center gap-2.5">
          <input type="checkbox" className="size-4 accent-(--brand)" checked={measure} onChange={(e) => setMeasure(e.target.checked)} />
          Add lines from the measurements
        </label>
        {measure && <MeasureFields m={m} library={options.library} />}
      </div>
      <div className="flex flex-none items-center gap-3 border-t border-hairline px-6 py-3.5">
        <p role={error ? "alert" : undefined} className={error ? "flex-1 text-danger" : "flex-1 text-[12.5px] text-subtle"}>{error || (measure && sections.length > 0 && measureSummary(m))}</p>
        <Button type="submit" disabled={pending || nothing}>
          {pending ? "Adding…" : quoteId ? "Add to the quote" : "Create the quote"}
        </Button>
      </div>
    </form>
  );
}
