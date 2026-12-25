import Link from "next/link";
import { ChevronLeft } from "lucide-react";

/** A page made to be printed: a bar with the way back and the actions, then a sheet of paper. */
export function PrintFrame({ back, backLabel, actions, notice, children }: { back: string; backLabel: string; actions: React.ReactNode; notice?: React.ReactNode; children: React.ReactNode }) {
  return (
    <div className="min-h-screen bg-muted dark:bg-background text-[13.5px] leading-[1.55] print:bg-white">
      <header className="flex min-h-[60px] flex-wrap items-center gap-3 border-b border-hairline bg-card px-4 py-2 sm:px-10 print:hidden">
        <Link href={back} className="flex items-center gap-1 text-ink-2 hover:text-ink">
          <ChevronLeft className="size-4" />
          {backLabel}
        </Link>
        <span className="flex-1" />
        {actions}
      </header>
      <main className="mx-auto max-w-[800px] px-4 py-6 sm:py-8 print:max-w-none print:p-0">
        {notice && <div className="mb-4 print:hidden">{notice}</div>}
        <div className="light rounded-[14px] bg-card px-6 py-6 shadow-ring sm:px-9 sm:py-8 print:rounded-none print:p-0 print:shadow-none">{children}</div>
      </main>
    </div>
  );
}
