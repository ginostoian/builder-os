"use client";

import * as React from "react";
import Link from "next/link";
import { Check } from "lucide-react";
import { IntervalSwitch } from "@/components/billing-interval";
import { priceFor } from "@/lib/plan-price";
import type { BillingInterval } from "@/core/plans";
import { plans } from "@/lib/content/pricing";
import { cn } from "@/lib/utils";
import { siteLinks } from "./links";
import { Container } from "./pieces";

/** The pricing page's plan cards, priced monthly or yearly. */
export function PlanCards() {
  const [interval, setInterval] = React.useState<BillingInterval>("month");
  return (
    <>
      <div className="flex justify-center pb-8">
        <IntervalSwitch value={interval} onChange={setInterval} />
      </div>
      <Container className="grid grid-cols-[repeat(auto-fit,minmax(min(100%,320px),1fr))] items-stretch gap-4">
        {plans.map((p) => {
          const dark = p.featured;
          const price = priceFor(p.id, interval);
          return (
            <div
              key={p.id}
              className={cn(
                "flex flex-col gap-[22px] rounded-[20px] p-8",
                dark ? "bg-slab text-white shadow-[0_24px_48px_-24px_rgb(16_16_15/0.5)]" : "bg-card text-ink shadow-ring",
              )}
            >
              <div className="flex items-center justify-between">
                <h2 className="text-[17px] font-semibold">{p.name}</h2>
                <span className={cn("rounded-full px-[9px] py-[3px] text-xs font-medium", dark ? "bg-white/[0.09] text-night-ink" : "bg-line text-ink-2")}>{p.tag}</span>
              </div>
              <div>
                <div className="flex items-baseline gap-1.5">
                  <span className="text-[52px] leading-none font-semibold tracking-[-0.045em]">{price.price}</span>
                  <span className={cn("text-[14.5px]", dark ? "text-night-text" : "text-ink-2")}>{price.per}</span>
                </div>
                <div className={cn("mt-2 text-[13px]", dark ? "text-night-text" : "text-ink-2")}>{p.vat}</div>
                {price.note && <div className={cn("mt-1 text-[13px]", dark ? "text-night-text" : "text-ink-2")}>{price.note}</div>}
                {p.launch && <div className="mt-1 text-[13px] font-medium">{interval === "year" ? p.launchYearly : p.launch}</div>}
              </div>
              <div className={cn("text-[15px] leading-[1.55]", dark ? "text-night-text" : "text-ink-2")}>{p.desc}</div>
              <Link
                href={siteLinks.startFree}
                className={cn(
                  "flex h-11 items-center justify-center rounded-xl text-[15px] font-medium",
                  dark ? "bg-white text-night hover:text-night" : "bg-ink text-on-ink hover:text-on-ink",
                )}
              >
                {p.cta}
              </Link>
              <div className={cn("h-px", dark ? "bg-white/[0.09]" : "bg-hairline")} />
              <div className="flex flex-col gap-[11px]">
                <div className={cn("text-[13px] font-medium", dark ? "text-night-text" : "text-ink-2")}>{p.includesLabel}</div>
                {p.includes.map((i) => (
                  <div key={i} className="flex gap-2.5 text-[14.5px] leading-[1.4]">
                    <Check className="mt-px size-[15px] flex-none" />
                    {i}
                  </div>
                ))}
              </div>
            </div>
          );
        })}
      </Container>
    </>
  );
}
