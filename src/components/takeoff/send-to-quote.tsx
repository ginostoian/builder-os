"use client";

import { useEffect, useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { AlertTriangle } from "lucide-react";
import { takeoffQuoteOptionsAction, takeoffToQuoteAction, uploadMarkupAction, type TakeoffQuoteOptions } from "@/app/app/takeoffs/actions";
import { Field, control } from "@/components/app/form-fields";
import { Button } from "@/components/ui/button";
import { DialogDescription, DialogTitle } from "@/components/ui/dialog";
import type { LibraryPickOption } from "@/core/library-search";
import { quoteRef } from "@/core/quote";
import type { TakeoffDoc } from "@/core/takeoff/doc";
import { checkScale, fmtQty, measureItem } from "@/core/takeoff/measure";
import { MAX_MARKUP_PAGES, quoteSections, type MarkupPage } from "@/core/takeoff/quote";
import { clientPage, measuredSheets } from "./markup";

type Named = { id: string; name: string; clientId: string | null };

/** Things worth looking at before these quantities are priced. */
export function warnings(doc: TakeoffDoc): string[] {
  const out: string[] = [];
  const all = doc.items.map((i) => ({ i, m: measureItem(doc, i) }));
  const list = (xs: typeof all) =>
    xs
      .slice(0, 3)
      .map((x) => x.i.name)
      .join(", ") + (xs.length > 3 ? ` and ${xs.length - 3} more` : "");
  const unscaled = all.filter((x) => x.m.unscaled);
  const crossed = all.filter((x) => x.m.crossed);
  const waiting = all.filter((x) => x.m.toCheck);
  const wrong = doc.sheets.filter((s) => s.check && !checkScale(s.check).ok);
  if (unscaled.length) out.push(`Left out, because the drawing has no scale: ${list(unscaled)}.`);
  if (crossed.length) out.push(`An outline crosses itself, so the area is wrong: ${list(crossed)}.`);
  if (wrong.length) out.push(`The scale check didn't match on ${wrong.map((s) => s.name).join(", ")}.`);
  if (waiting.length) out.push(`Carried over from an old drawing and not checked yet: ${list(waiting)}.`);
  return out;
}

export function SendToQuote({ takeoff, doc, library, beforeSend }: { takeoff: Named; doc: TakeoffDoc; library: LibraryPickOption[]; beforeSend: () => Promise<boolean> }) {
  const [options, setOptions] = useState<TakeoffQuoteOptions | null>(null);
  const [failed, setFailed] = useState("");
  useEffect(() => {
    let gone = false;
    takeoffQuoteOptionsAction(takeoff.id)
      .then((r) => !gone && (r.ok ? setOptions(r.options) : setFailed(r.message)))
      .catch(() => !gone && setFailed("Couldn't load your quotes. Check your connection and try again."));
    return () => {
      gone = true;
    };
  }, [takeoff.id]);
  return (
    <>
      <div className="px-6 pt-6 pr-12">
        <DialogTitle>Send to a quote</DialogTitle>
        <DialogDescription>Work with a rate from your library is priced for you. Anything without one goes in at £0 for you to price.</DialogDescription>
      </div>
      {options ? (
        <SendForm takeoff={takeoff} doc={doc} library={library} options={options} beforeSend={beforeSend} />
      ) : (
        <p role={failed ? "alert" : "status"} className={failed ? "p-6 text-danger" : "p-6 text-subtle"}>
          {failed || "Loading your quotes…"}
        </p>
      )}
    </>
  );
}

function SendForm({
  takeoff,
  doc,
  library,
  options,
  beforeSend,
}: {
  takeoff: Named;
  doc: TakeoffDoc;
  library: LibraryPickOption[];
  options: TakeoffQuoteOptions;
  beforeSend: () => Promise<boolean>;
}) {
  const router = useRouter();
  const [quoteId, setQuoteId] = useState((options.drafts.find((q) => q.sent > 0) ?? (options.clientId ? options.drafts[0] : undefined))?.id ?? "");
  const [clientId, setClientId] = useState(options.clientId ?? "");
  const [title, setTitle] = useState(takeoff.name);
  const [off, setOff] = useState<Set<string>>(() => new Set());
  const [update, setUpdate] = useState(true);
  const [attach, setAttach] = useState(false);
  const sheets = useMemo(() => measuredSheets(doc), [doc]);
  const [show, setShow] = useState<Set<string>>(() => new Set(sheets.slice(0, MAX_MARKUP_PAGES).map((s) => s.id)));
  const [error, setError] = useState("");
  const [step, setStep] = useState("");
  const [pending, start] = useTransition();

  const known = useMemo(() => new Set(library.filter((l) => l.kind === "service").map((l) => l.id)), [library]);
  // A service since deleted from the library can't price anything: send its line without a rate.
  const all = useMemo(
    () => quoteSections(doc).map((s) => ({ ...s, lines: s.lines.map(({ serviceId, ...l }) => (serviceId && known.has(serviceId) ? { ...l, serviceId } : l)) })),
    [doc, known],
  );
  const sections = all.map((s) => ({ ...s, lines: s.lines.filter((l) => !off.has(l.key)) })).filter((s) => s.lines.length > 0);
  const lines = sections.flatMap((s) => s.lines);
  const unpriced = lines.filter((l) => !("serviceId" in l) || !l.serviceId).length;
  const quote = options.drafts.find((q) => q.id === quoteId);
  const notes = warnings(doc);
  const chosen = sheets.filter((s) => show.has(s.id)).slice(0, MAX_MARKUP_PAGES);
  const toggle = (set: Set<string>, id: string) => {
    const next = new Set(set);
    if (!next.delete(id)) next.add(id);
    return next;
  };

  const submit = () => {
    setError("");
    if (!quoteId && !clientId) return setError("Choose who the quote is for.");
    if (!quoteId && !title.trim()) return setError("Give the quote a title.");
    start(async () => {
      try {
        if (!(await beforeSend())) return setError("The takeoff hasn't saved yet. Check your connection and try again.");
        let pages: MarkupPage[] | null = null;
        if (attach) {
          pages = [];
          for (const [i, s] of chosen.entries()) {
            setStep(`Preparing drawing ${i + 1} of ${chosen.length}…`);
            const { blob, w, h } = await clientPage(doc, s);
            const form = new FormData();
            form.set("file", new File([blob], "page.jpg", { type: "image/jpeg" }));
            const up = await uploadMarkupAction(form);
            if (!up.ok) return setError(up.message);
            pages.push({ key: up.key, name: s.name, w, h });
          }
          setStep("");
        }
        const r = await takeoffToQuoteAction({
          takeoffId: takeoff.id,
          target: quoteId ? { quoteId } : { clientId, title: title.trim() },
          sections,
          update: Boolean(quote?.sent) && update,
          pages,
        });
        if (!r.ok) return setError(r.message);
        router.push(`/app/quotes/${r.quoteId}`);
      } catch {
        setError("That didn't work. Check your connection and try again.");
      } finally {
        setStep("");
      }
    });
  };

  return (
    <form
      className="flex min-h-0 flex-1 flex-col"
      onSubmit={(e) => {
        e.preventDefault();
        submit();
      }}
    >
      <div className="flex min-h-0 flex-1 flex-col gap-5 overflow-auto px-6 py-4">
        {notes.length > 0 && (
          <ul className="flex flex-col gap-1 rounded-lg bg-warning-soft px-3 py-2.5 text-warning">
            {notes.map((n) => (
              <li key={n} className="flex gap-2">
                <AlertTriangle className="mt-0.5 size-3.5 flex-none" />
                {n}
              </li>
            ))}
          </ul>
        )}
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
                <select className={control} value={clientId} disabled={Boolean(options.clientId)} onChange={(e) => setClientId(e.target.value)}>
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

        {quote && quote.sent > 0 && (
          <fieldset className="flex flex-col gap-2">
            <legend className="mb-1.5 font-medium">This takeoff is already on that quote</legend>
            {[
              [true, "Update the quantities", "Prices and names you've changed on the quote stay as they are. New work is added."],
              [false, "Add everything again", "For example, for a second plot the same as the first."],
            ].map(([v, label, hint]) => (
              <label key={String(v)} className="flex cursor-pointer items-start gap-2.5">
                <input type="radio" name="update" className="mt-0.5 size-4 accent-(--brand)" checked={update === v} onChange={() => setUpdate(v as boolean)} />
                <span>
                  {label}
                  <span className="block text-[12px] text-subtle">{hint}</span>
                </span>
              </label>
            ))}
          </fieldset>
        )}

        <div>
          <h3 className="mb-1.5 font-medium">Lines to send</h3>
          {all.length === 0 ? (
            <p className="text-subtle">Nothing measured yet, so there are no lines to add.</p>
          ) : (
            <div className="overflow-hidden rounded-lg shadow-ring">
              {all.map((s) => (
                <div key={s.name}>
                  <div className="bg-surface-2 px-3 py-1.5 text-[12px] font-medium text-ink-2">{s.name}</div>
                  {s.lines.map((l) => (
                    <label key={l.key} className="flex cursor-pointer items-center gap-2.5 border-t border-hairline px-3 py-2">
                      <input type="checkbox" className="size-4 flex-none accent-(--brand)" checked={!off.has(l.key)} onChange={() => setOff(toggle(off, l.key))} />
                      <span className="min-w-0 flex-1 truncate">{l.name}</span>
                      {!("serviceId" in l && l.serviceId) && <span className="flex-none text-[12px] text-warning">no rate</span>}
                      <span className="flex-none tabular">
                        {fmtQty(l.qty)} {l.unit}
                      </span>
                    </label>
                  ))}
                </div>
              ))}
            </div>
          )}
        </div>

        {sheets.length > 0 && (
          <div>
            <label className="flex cursor-pointer items-start gap-2.5">
              <input type="checkbox" className="mt-0.5 size-4 accent-(--brand)" checked={attach} onChange={(e) => setAttach(e.target.checked)} />
              <span>
                Let the client see the marked-up drawing
                <span className="block text-[12px] text-subtle">
                  They see the drawing with your coloured measurements and their names and sizes. Never your rates or costs.
                  {quote && quote.pages > 0 && " This replaces the one attached now."}
                </span>
              </span>
            </label>
            {attach && sheets.length > 1 && (
              <div className="mt-2 ml-6.5 flex flex-col gap-1.5">
                {sheets.map((s) => (
                  <label key={s.id} className="flex cursor-pointer items-center gap-2.5">
                    <input
                      type="checkbox"
                      className="size-4 accent-(--brand)"
                      checked={show.has(s.id)}
                      disabled={!show.has(s.id) && show.size >= MAX_MARKUP_PAGES}
                      onChange={() => setShow(toggle(show, s.id))}
                    />
                    <span className="truncate">{s.name}</span>
                  </label>
                ))}
              </div>
            )}
          </div>
        )}
      </div>
      <div className="flex flex-none items-center gap-3 border-t border-hairline px-6 py-3.5">
        <p role={error ? "alert" : "status"} className={error ? "flex-1 text-danger" : "flex-1 text-[12.5px] text-subtle"}>
          {error || step || (lines.length > 0 && `${lines.length} ${lines.length === 1 ? "line" : "lines"}${unpriced ? `, ${unpriced} without a rate` : ""}`)}
        </p>
        <Button type="submit" disabled={pending || (lines.length === 0 && !(attach && chosen.length))}>
          {pending ? "Sending…" : !quoteId ? "Create the quote" : quote?.sent && update ? "Update the quote" : "Add to the quote"}
        </Button>
      </div>
    </form>
  );
}
