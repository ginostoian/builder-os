import { ChevronRight } from "lucide-react";
import { cn } from "@/lib/utils";

/** Questions that open without JavaScript, with every answer in the page's HTML so search engines can read it. */
export function FaqDetails({ faqs, className }: { faqs: { q: string; a: string }[]; className?: string }) {
  return (
    <div className={cn("divide-y divide-hairline rounded-[18px] bg-card shadow-ring", className)}>
      {faqs.map((f) => (
        <details key={f.q} className="group px-6 py-1">
          <summary className="flex cursor-pointer list-none items-start justify-between gap-4 py-4 [&::-webkit-details-marker]:hidden">
            <h3 className="text-[16.5px] leading-[1.35] font-semibold text-ink">{f.q}</h3>
            <ChevronRight className="mt-0.5 size-4 flex-none text-subtle transition-transform group-open:rotate-90" aria-hidden />
          </summary>
          <p className="pb-5 text-[15.5px] leading-[1.65] text-ink-2">{f.a}</p>
        </details>
      ))}
    </div>
  );
}
