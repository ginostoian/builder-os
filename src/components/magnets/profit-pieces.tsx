import { LEAK_INFO, type Pricing, type ProfitCheckResult } from "@/core/magnets/profit-check";
import { formatGBP } from "@/core/money";
import { cn } from "@/lib/utils";

const whole = (pence: number) => formatGBP(pence, 0);
export const pct1 = (n: number) => `${(Math.round(n * 10) / 10).toLocaleString("en-GB")}%`;

/** Each leak with its sum, longest bar first. */
export function LeakBars({ result }: { result: ProfitCheckResult }) {
  const max = Math.max(1, ...result.leaks.map((l) => l.pence));
  const top = result.leaks[0];
  return (
    <ul className="flex flex-col gap-4">
      {result.leaks.map((l) => (
        <li key={l.id}>
          <div className="flex items-baseline justify-between gap-3 text-[15px]">
            <span className="font-medium text-ink">{LEAK_INFO[l.id].name}</span>
            <span className="font-semibold text-ink tabular-nums">{whole(l.pence)}</span>
          </div>
          <div className="mt-1.5 h-2.5 overflow-hidden rounded-full bg-line" aria-hidden>
            <div
              className={cn("h-full rounded-full print:[print-color-adjust:exact]", l === top && l.pence > 0 ? "bg-brand" : "bg-ink")}
              style={{ width: `${(l.pence / max) * 100}%` }}
            />
          </div>
          <div className="mt-1 text-[13px] text-subtle">{l.working}</div>
        </li>
      ))}
    </ul>
  );
}

/** What their markup leaves, against what they'd like. */
export function PricingCheck({ pricing: p }: { pricing: Pricing }) {
  const short = p.gapPence > 0;
  return (
    <div className={cn("rounded-xl p-4 text-[14.5px] leading-[1.55] text-ink", short ? "bg-warning-soft" : "bg-success-soft")}>
      <div className="font-semibold">
        {p.leftPence < 0 ? "Your prices don't cover your overheads" : short ? "Your prices don't reach your goal" : "Your prices reach your goal"}
      </div>
      <p className="mt-1">
        Your markup brings in {whole(p.grossPence)} a year. Overheads take {whole(p.overheadsPence)}.{" "}
        {p.leftPence < 0 ? (
          <>
            That&apos;s <strong className="font-semibold">{whole(-p.leftPence)} short</strong>, even if every job goes to plan.
          </>
        ) : (
          <>
            That leaves <strong className="font-semibold">{whole(p.leftPence)}</strong>, which is {pct1(p.leftPct)} of what you bill.
          </>
        )}{" "}
        {short && (
          <>
            For {pct1(p.goalPct)} profit on the same jobs, you&apos;d need to add <strong className="font-semibold">{pct1(p.neededMarkupPct)}</strong> to your costs.
          </>
        )}
      </p>
    </div>
  );
}
