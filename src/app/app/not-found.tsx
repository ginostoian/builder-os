import type { Metadata } from "next";
import Link from "next/link";
import { Sheet404 } from "@/components/plan-404";
import { Button } from "@/components/ui/button";

export const metadata: Metadata = { title: "Page not found" };

/** A record that's gone, or an address that never was, inside the app. */
export default function AppNotFound() {
  return (
    <main className="flex min-h-dvh flex-col items-center justify-center bg-surface-2 px-5 py-10 text-center">
      <Sheet404 className="w-full max-w-[640px]" />
      <h1 className="mt-7 text-[24px] font-semibold tracking-[-0.025em]">This page isn&apos;t on the plan</h1>
      <p className="mt-2 max-w-[440px] text-[14px] leading-[1.55] text-ink-2">It may have been deleted, or it may belong to another company you&apos;re in. If so, switch company and try the link again.</p>
      <div className="mt-5 flex flex-wrap justify-center gap-2">
        <Button asChild size="nav" className="hover:text-on-ink">
          <Link href="/app">Go to the dashboard</Link>
        </Button>
        <Button asChild size="nav" variant="outline">
          <Link href="/help">Help centre</Link>
        </Button>
      </div>
    </main>
  );
}
