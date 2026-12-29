import { Check, Receipt } from "lucide-react";
import { Placeholder } from "@/components/brand";
import { Badge } from "@/components/ui/badge";

/** What the client sees when a variation needs their approval, and what happens next. */
export function VariationCard() {
  return (
    <div
      className="flex w-full max-w-[460px] flex-col gap-3 justify-self-center"
      role="img"
      aria-label="A variation waiting for the client to approve: move the island socket, £102 added to the contract, with Approve and Discuss buttons"
    >
      <div className="rounded-[18px] bg-card p-[22px] text-ink shadow-[0_30px_60px_-30px_rgb(0_0_0/0.7)]">
        <div className="flex items-center justify-between">
          <span className="font-mono text-xs text-subtle">V-03 · 14 Elm Road</span>
          <Badge tone="amber" className="px-[9px] py-[3px] text-xs">
            Awaiting you
          </Badge>
        </div>
        <div className="mt-2.5 mb-1.5 text-[19px] font-semibold tracking-[-0.015em]">Move island socket 600mm left</div>
        <div className="text-[14.5px] leading-[1.55] text-ink-2">
          To line up with the new hob position you chose on Friday. Re-route under the slab before the screed goes down.
        </div>
        <div className="my-4 grid grid-cols-2 gap-2">
          <Placeholder label="site photo" variant="xs" className="aspect-[4/3] rounded-[10px] text-[11px]" />
          <Placeholder label="marked-up plan" variant="xs" className="aspect-[4/3] rounded-[10px] text-[11px]" />
        </div>
        <div className="flex items-baseline justify-between border-t border-hairline py-3">
          <span className="text-sm text-ink-2">Change to contract</span>
          <span className="text-[22px] font-semibold tracking-[-0.02em]">+£102.00</span>
        </div>
        <div className="flex gap-2">
          <span className="flex h-11 flex-1 items-center justify-center gap-2 rounded-[11px] bg-ink font-medium text-on-ink">
            <Check className="size-4" />
            Approve
          </span>
          <span className="flex h-11 flex-1 items-center justify-center rounded-[11px] font-medium shadow-ring-input">Discuss</span>
        </div>
      </div>
      <div className="flex items-center gap-2.5 rounded-[14px] bg-[#1A1A18] px-4 py-3 text-sm text-night-text shadow-[inset_0_0_0_1px_#2A2A27]">
        <Receipt className="size-[15px] text-night-ink" />
        Signed, then added to your next invoice
      </div>
    </div>
  );
}
