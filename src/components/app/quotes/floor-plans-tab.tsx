"use client";

import * as React from "react";
import Link from "next/link";
import { AlertTriangle, Pencil, Plus, Ruler, X } from "lucide-react";
import { floorPlansForQuote } from "@/app/app/quotes/actions";
import { detachPagesAction } from "@/app/app/takeoffs/actions";
import { MeasureFields, measureSummary, useMeasures } from "@/components/floorplan/measure-fields";
import { PlanSvg } from "@/components/floorplan/plan-svg";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { formatArea } from "@/core/floorplan/geometry";
import type { PlanDoc } from "@/core/floorplan/plan";
import type { PlanQuoteSection } from "@/core/floorplan/quantities";
import { planTotals } from "@/core/floorplan/rooms";
import type { LibraryPickOption } from "@/core/library-search";
import { MAX_PLANS_PER_QUOTE } from "@/core/limits";

/** Marked-up drawings from a takeoff that the client will see. */
export type QuoteTakeoff = { id: string; name: string; clientId: string | null; pages: { name: string; url: string; w: number; h: number }[] };
export type QuotePlan = { id: string; name: string; clientId: string | null; content: PlanDoc };

function Picture({ plan }: { plan: QuotePlan }) {
  const drawn = plan.content.walls.length + plan.content.items.length > 0;
  return <span className="flex h-[150px] items-center justify-center border-b border-hairline p-3">{drawn ? <PlanSvg doc={plan.content} width={260} height={126} className="size-full" /> : <span className="text-subtle">Nothing drawn yet</span>}</span>;
}
const sizes = (doc: PlanDoc) => {
  const t = planTotals(doc);
  return t.rooms ? `${t.rooms} ${t.rooms === 1 ? "room" : "rooms"}, ${formatArea(t.floor)}` : "No rooms yet";
};

/** Which floor plans go out with this quote, and a way to turn their sizes into lines. */
export function FloorPlansTab({
  quoteId,
  drawings,
  onDetached,
  floorPlansOn,
  attached,
  clientId,
  clientName,
  library,
  disabled,
  onChange,
  onAddSections,
}: {
  quoteId: string;
  drawings: QuoteTakeoff[];
  onDetached: (takeoffId: string) => void;
  floorPlansOn: boolean;
  attached: QuotePlan[];
  clientId: string;
  clientName: string;
  library: LibraryPickOption[];
  disabled: boolean;
  onChange: (plans: QuotePlan[]) => void;
  onAddSections: (sections: PlanQuoteSection[]) => void;
}) {
  const [found, setFound] = React.useState<{ clientId: string; plans: QuotePlan[]; error?: string } | null>(null);
  const [measuring, setMeasuring] = React.useState<QuotePlan | null>(null);
  React.useEffect(() => {
    let gone = false;
    floorPlansForQuote(clientId)
      .then((r) => !gone && setFound({ clientId, plans: r.ok ? r.plans : [], error: r.ok ? undefined : r.message }))
      .catch(() => !gone && setFound({ clientId, plans: [], error: "Couldn't load your floor plans. Check your connection." }));
    return () => {
      gone = true;
    };
  }, [clientId]);
  const ready = found?.clientId === clientId ? found : null;
  const others = ready?.plans.filter((p) => !attached.some((a) => a.id === p.id)) ?? [];
  const full = attached.length >= MAX_PLANS_PER_QUOTE;

  return (
    <fieldset disabled={disabled} className="min-h-0 flex-1 overflow-auto bg-surface-2 p-4 lg:p-6">
            <div className="flex max-w-[860px] flex-col gap-7">
        {drawings.length > 0 && <Drawings quoteId={quoteId} clientId={clientId} clientName={clientName} drawings={drawings} onDetached={onDetached} />}
        {(floorPlansOn || attached.length > 0) && (
        <section className="flex flex-col gap-3">
          <div>
            <h2 className="text-[13.5px] font-semibold">{drawings.length ? "Floor plans on this quote" : "On this quote"}</h2>
            <p className="text-subtle">{clientName} sees these with the prices, as they look when you send it.</p>
          </div>
          {attached.length === 0 && <p className="rounded-xl border border-dashed border-border px-4 py-6 text-center text-subtle">No floor plans attached.</p>}
          <div className="grid gap-3 sm:grid-cols-2">
            {attached.map((p) => (
              <div key={p.id} className="flex flex-col overflow-hidden rounded-xl bg-card shadow-card-soft">
                <Picture plan={p} />
                <div className="flex flex-col gap-2.5 p-3.5">
                  <div>
                    <div className="truncate font-semibold">{p.name}</div>
                    <div className="text-xs text-subtle">{sizes(p.content)}</div>
                  </div>
                  {p.clientId && p.clientId !== clientId && (
                    <p role="alert" className="flex gap-1.5 text-[12px] text-danger">
                      <AlertTriangle className="mt-px size-3.5 flex-none" />
                      This plan is another client&apos;s. Remove it before you send.
                    </p>
                  )}
                  <div className="flex flex-wrap gap-1.5">
                    <Button variant="secondary" onClick={() => setMeasuring(p)}>
                      <Ruler />
                      Add lines from it
                    </Button>
                    <Button variant="ghost" size="icon" asChild>
                      <Link href={`/app/floor-plans/${p.id}`} aria-label={`Edit ${p.name}`} title="Edit the plan">
                        <Pencil />
                      </Link>
                    </Button>
                    <Button variant="ghost" size="icon" aria-label={`Remove ${p.name} from the quote`} title="Remove from the quote" onClick={() => onChange(attached.filter((a) => a.id !== p.id))}>
                      <X />
                    </Button>
                  </div>
                </div>
              </div>
                        ))}
          </div>
        </section>
        )}

        {floorPlansOn && (
        <section className="flex flex-col gap-3">
          <div className="flex items-center justify-between gap-3">
            <div>
              <h2 className="text-[13.5px] font-semibold">Plans you can attach</h2>
              <p className="text-subtle">{clientName}&apos;s plans, and any that aren&apos;t for a client yet.</p>
            </div>
            <Button variant="secondary" asChild>
              <Link href={`/app/floor-plans?new=1&client=${clientId}`}>
                <Plus />
                New floor plan
              </Link>
            </Button>
          </div>
          {!ready ? <p role="status" className="text-subtle">Loading…</p> : ready.error ? <p role="alert" className="text-danger">{ready.error}</p> : others.length === 0 && <p className="text-subtle">{attached.length ? "No others." : "None yet."}</p>}
          {full && others.length > 0 && <p className="text-subtle">A quote can have up to {MAX_PLANS_PER_QUOTE} plans.</p>}
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {others.map((p) => (
              <div key={p.id} className="flex flex-col overflow-hidden rounded-xl bg-card shadow-ring">
                <Picture plan={p} />
                <div className="flex items-center gap-2 p-3">
                  <div className="min-w-0 flex-1">
                    <div className="truncate font-medium">{p.name}</div>
                    <div className="truncate text-xs text-subtle">{p.clientId ? sizes(p.content) : "Not for a client yet"}</div>
                  </div>
                  <Button variant="secondary" disabled={full} aria-label={`Attach ${p.name}`} onClick={() => onChange([...attached, { ...p, clientId }])}>
                    Attach
                  </Button>
                </div>
              </div>
                        ))}
          </div>
        </section>
        )}
      </div>
      <Dialog open={measuring !== null} onOpenChange={(o) => !o && setMeasuring(null)}>
        <DialogContent className="flex max-h-[calc(100dvh-32px)] max-w-[680px] flex-col p-0 text-[13px]">
          {measuring && (
            <Measure
              plan={measuring}
              library={library}
              onAdd={(s) => {
                setMeasuring(null);
                onAddSections(s);
              }}
            />
          )}
        </DialogContent>
      </Dialog>
    </fieldset>
  );
}

/** Drawings put here from a takeoff. Changed there, and taken off here. */
function Drawings({ quoteId, clientId, clientName, drawings, onDetached }: { quoteId: string; clientId: string; clientName: string; drawings: QuoteTakeoff[]; onDetached: (takeoffId: string) => void }) {
  const [error, setError] = React.useState("");
  const [pending, start] = React.useTransition();
  return (
    <section className="flex flex-col gap-3">
      <div>
        <h2 className="text-[13.5px] font-semibold">Marked-up drawings</h2>
        <p className="text-subtle">{clientName} sees these with the prices. To change one, send it again from the takeoff.</p>
      </div>
      {error && <p role="alert" className="text-danger">{error}</p>}
      {drawings.map((d) => (
        <div key={d.id} className="overflow-hidden rounded-xl bg-card shadow-card-soft">
          <div className="flex gap-3 overflow-x-auto border-b border-hairline p-3">
            {d.pages.map((p) => (
              <a key={p.url} href={p.url} target="_blank" rel="noreferrer" title={p.name} className="flex-none overflow-hidden rounded-lg bg-white shadow-ring">
                {/* eslint-disable-next-line @next/next/no-img-element -- a signed link to a private file */}
                <img src={p.url} alt={p.name} width={p.w} height={p.h} loading="lazy" className="block h-[150px] w-auto" />
              </a>
            ))}
          </div>
          <div className="flex items-center gap-2 p-3">
            <div className="min-w-0 flex-1">
              <div className="truncate font-semibold">{d.name}</div>
              <div className="text-xs text-subtle">
                {d.pages.length} {d.pages.length === 1 ? "page" : "pages"}
              </div>
              {d.clientId && d.clientId !== clientId && <p role="alert" className="mt-1 text-[12px] text-danger">This takeoff is another client&apos;s. Remove it before you send.</p>}
            </div>
            <Button variant="secondary" asChild>
              <Link href={`/app/takeoffs/${d.id}`}>Open the takeoff</Link>
            </Button>
            <Button
              variant="ghost"
              size="icon"
              disabled={pending}
              aria-label={`Remove ${d.name} from the quote`}
              title="Remove from the quote"
              onClick={() =>
                start(async () => {
                  const r = await detachPagesAction(quoteId, d.id).catch(() => ({ ok: false as const, message: "Couldn't remove it. Check your connection and try again." }));
                  setError(r.ok ? "" : r.message);
                  if (r.ok) onDetached(d.id);
                })
              }
            >
              <X />
            </Button>
          </div>
        </div>
      ))}
    </section>
  );
}

function Measure({ plan, library, onAdd }: { plan: QuotePlan; library: LibraryPickOption[]; onAdd: (s: PlanQuoteSection[]) => void }) {
  const m = useMeasures(plan.content);
  return (
    <>
      <div className="px-6 pt-6">
        <DialogTitle>Add lines from {plan.name}</DialogTitle>
        <DialogDescription>Each room becomes a section, with its sizes already filled in.</DialogDescription>
      </div>
      <div className="min-h-0 flex-1 overflow-auto px-6 py-4">
        <MeasureFields m={m} library={library} />
      </div>
      <div className="flex flex-none items-center gap-3 border-t border-hairline px-6 py-3.5">
        <p className="flex-1 text-[12.5px] text-subtle">{m.lineCount > 0 && measureSummary(m)}</p>
        <Button disabled={m.lineCount === 0} onClick={() => onAdd(m.sections)}>
          Add to the quote
        </Button>
      </div>
    </>
  );
}
