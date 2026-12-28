"use client";

import type { BillingInterval } from "@/core/plans";
import { cn } from "@/lib/utils";

/** Monthly or yearly. */
export function IntervalSwitch({ value, onChange, className }: { value: BillingInterval; onChange: (v: BillingInterval) => void; className?: string }) {
  return (
    <fieldset className={cn("inline-flex rounded-full bg-surface p-1 shadow-ring", className)}>
      <legend className="sr-only">Pay monthly or yearly</legend>
      {(["month", "year"] as const).map((i) => (
        <label key={i} className={cn("flex min-h-9 cursor-pointer items-center gap-2 rounded-full px-4 text-[14px] font-medium has-focus-visible:shadow-[0_0_0_2px_var(--ink)]", value === i ? "bg-ink text-on-ink" : "text-ink-2 hover:text-ink")}>
          <input type="radio" name="billing-interval" className="sr-only" checked={value === i} onChange={() => onChange(i)} />
          {i === "month" ? "Monthly" : "Yearly"}
          {i === "year" && <span className={cn("text-[12.5px] font-normal", value === i ? "opacity-80" : "text-subtle")}>2 months free</span>}
        </label>
      ))}
    </fieldset>
  );
}
