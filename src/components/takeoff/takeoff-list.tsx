import Link from "next/link";
import { ChevronRight, DraftingCompass } from "lucide-react";
import type { TakeoffSummary } from "@/db/takeoffs";

const day = new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "Europe/London" });
const plural = (n: number, one: string) => `${n} ${one}${n === 1 ? "" : "s"}`;

export function TakeoffList({ takeoffs }: { takeoffs: TakeoffSummary[] }) {
  return (
    <ul className="overflow-hidden rounded-[14px] bg-card shadow-card-soft">
      {takeoffs.map((t) => (
        <li key={t.id} className="border-t border-hairline first:border-0">
          <Link href={`/app/takeoffs/${t.id}`} className="flex items-center gap-3.5 px-4 py-3 hover:bg-hover focus-visible:bg-hover focus-visible:outline-none">
            <span className="flex size-9 flex-none items-center justify-center rounded-lg bg-surface-2 text-ink-2">
              <DraftingCompass className="size-4" />
            </span>
            <span className="min-w-0 flex-1">
              <span className="block truncate font-semibold tracking-[-0.01em]">{t.name}</span>
              <span className="block truncate text-xs text-subtle">
                {[t.projectName, t.clientName, plural(t.drawings, "drawing"), plural(t.items, "measurement")].filter(Boolean).join(" · ")}
              </span>
            </span>
            <span className="flex-none text-xs text-subtle max-sm:hidden">{day.format(t.updatedAt)}</span>
            <ChevronRight className="size-4 flex-none text-subtle" />
          </Link>
        </li>
      ))}
    </ul>
  );
}
