"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { saveRangeAction } from "@/app/app/floor-plans/kitchen-actions";
import { formatGBP, parsePence, parsePercentToBps } from "@/core/money";
import { PART_GROUPS, totals, type PricedPart, type Pricing } from "@/core/kitchen/parts";
import type { KitchenRange } from "@/core/kitchen/share";
import { control } from "@/components/app/form-fields";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

const qty = (p: { qty: number; unit: string }) => (p.unit === "each" ? String(p.qty) : `${p.qty.toFixed(2)} ${p.unit}`);

/** Types a price and hands it over when you leave the box. Empty means no price. */
export function MoneyInput({ pence, label, onChange, className }: { pence: number | null; label: string; onChange: (pence: number | null) => void; className?: string }) {
  const shown = pence === null ? "" : (pence / 100).toFixed(2);
  const [text, setText] = useState<string | null>(null);
  const done = () => {
    if (text === null) return;
    const clean = text.replace(/[£,\s]/g, "");
    const next = clean ? parsePence(clean) : null;
    if (!clean || next !== null) if (next !== pence) onChange(next);
    setText(null);
  };
  return (
    <input
      aria-label={label}
      inputMode="decimal"
      placeholder="0.00"
      className={cn(control, "h-7 w-[92px] text-right tabular", className)}
      value={text ?? shown}
      onChange={(e) => setText(e.target.value)}
      onBlur={done}
      onKeyDown={(e) => e.key === "Enter" && e.currentTarget.blur()}
    />
  );
}

/** Everything in the kitchen, with what each thing costs you. */
export function PriceList({ parts, pricing, onChange, range, canPrice, showPrices, error }: { parts: PricedPart[]; pricing: Pricing; onChange: (p: Pricing) => void; range: KitchenRange | null; canPrice: boolean; showPrices: boolean; error: string }) {
  const router = useRouter();
  const [markup, setMarkup] = useState(pricing.markupBps ? String(pricing.markupBps / 100) : "");
  const [message, setMessage] = useState("");
  const [pending, start] = useTransition();
  const sum = totals(parts, pricing.markupBps);
  const own = Object.keys(pricing.prices).length;
  const price = (key: string, pence: number | null) => {
    const prices = { ...pricing.prices };
    if (pence === null) delete prices[key];
    else prices[key] = { ...prices[key], pence };
    onChange({ ...pricing, prices });
  };
  if (!parts.length) return <p className="flex size-full items-center justify-center px-8 text-center text-subtle">Add some units and the full list appears here.</p>;
  return (
    <div className="flex size-full flex-col bg-surface-2">
      <div className="min-h-0 flex-1 overflow-auto px-3 py-4 pb-4 sm:px-6">
        <div className="mx-auto flex max-w-[860px] flex-col gap-4">
          {showPrices && canPrice && (
            <p className="text-[12.5px] text-ink-2">
              Type what each thing costs you, before VAT. The same item on another line uses the same price. Leave it empty if it&apos;s included with something else, such as doors that come with the unit.
            </p>
          )}
          {PART_GROUPS.map((g) => {
            const mine = parts.filter((p) => p.group === g);
            if (!mine.length) return null;
            return (
              <section key={g} className="overflow-hidden rounded-xl bg-card shadow-ring">
                <h3 className="flex justify-between gap-3 border-b border-line px-4 py-2.5 text-[13px] font-semibold">
                  {g}
                  {showPrices && <span className="font-normal text-ink-2 tabular">{formatGBP(mine.reduce((n, p) => n + p.total, 0))}</span>}
                </h3>
                <ul>
                  {mine.map((p, i) => (
                    <li key={i} className="flex flex-wrap items-center gap-x-3 gap-y-1 border-b border-line px-4 py-2 text-[12.5px] last:border-0">
                      <span className="min-w-[180px] flex-1">
                        {p.name}
                        {(p.detail || p.code) && <span className="block text-[11.5px] text-subtle">{[p.detail, p.code && `Code ${p.code}`].filter(Boolean).join(" · ")}</span>}
                      </span>
                      <span className="w-[68px] text-right tabular text-ink-2">{qty(p)}</span>
                      {showPrices &&
                        (canPrice ? (
                          <span className="flex items-center gap-1 text-subtle">
                            £<MoneyInput pence={p.pence} label={`Cost of ${p.name}, ${p.unit}`} onChange={(v) => price(p.key, v)} />
                          </span>
                        ) : (
                          <span className="w-[92px] text-right tabular">{p.pence === null ? "-" : formatGBP(p.pence)}</span>
                        ))}
                      {showPrices && <span className="w-[84px] text-right tabular">{p.pence === null ? <span className="text-subtle">No price</span> : formatGBP(p.total)}</span>}
                    </li>
                  ))}
                </ul>
              </section>
            );
          })}
          {canPrice && showPrices && own > 0 && range && (
            <div className="flex flex-wrap items-center gap-3 text-[12.5px]">
              <Button
                variant="secondary"
                disabled={pending}
                onClick={() =>
                  start(async () => {
                    const { id, ...r } = range;
                    const res = await saveRangeAction(id, { ...r, prices: { ...r.prices, ...pricing.prices } });
                    setMessage(res.ok ? `Saved. Every kitchen using ${range.name} starts with these prices.` : res.message);
                    if (res.ok) router.refresh();
                  })
                }
              >
                Save these prices to {range.name}
              </Button>
              <span role="status" className="text-ink-2">{message}</span>
            </div>
          )}
          {canPrice && showPrices && !range && <p className="text-[12.5px] text-subtle">Prices here are for this kitchen only. Choose a range under Style to keep them for the next one.</p>}
        </div>
      </div>
      {showPrices && (
        <div className="flex flex-none flex-wrap items-center gap-x-6 gap-y-2 border-t border-hairline bg-surface px-4 py-3 text-[12.5px] sm:px-6">
          {error && <p role="alert" className="w-full text-danger">{error}</p>}
          <span className="text-ink-2">
            Cost <b className="font-semibold text-ink tabular">{formatGBP(sum.cost)}</b>
          </span>
          <label className="flex items-center gap-2 text-ink-2">
            Markup
            <input
              className={cn(control, "h-7 w-[64px] text-right tabular")}
              inputMode="decimal"
              placeholder="0"
              disabled={!canPrice}
              value={markup}
              onChange={(e) => {
                setMarkup(e.target.value);
                const bps = e.target.value.trim() ? parsePercentToBps(e.target.value, 100_000) : 0;
                if (bps !== null) onChange({ ...pricing, markupBps: bps });
              }}
            />
            %
          </label>
          <span className="ml-auto text-[14px]">
            Price before VAT <b className="font-semibold tabular">{formatGBP(sum.sell)}</b>
          </span>
        </div>
      )}
    </div>
  );
}
