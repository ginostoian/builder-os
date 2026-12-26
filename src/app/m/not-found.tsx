import type { Metadata } from "next";
import Link from "next/link";
import { Sheet404 } from "@/components/plan-404";
import { Button } from "@/components/ui/button";

export const metadata: Metadata = { title: "Page not found" };

export default function SiteAppNotFound() {
  return (
    <main className="flex min-h-dvh flex-col items-center justify-center bg-surface-2 px-5 py-10 text-center">
      <Sheet404 className="w-full max-w-[460px]" />
      <h1 className="mt-7 text-[24px] font-semibold tracking-[-0.025em]">This page isn&apos;t on the plan</h1>
      <p className="mt-2 max-w-[340px] text-[15px] leading-[1.5] text-ink-2">The job may have finished, or you may not be on it any more. Ask the office if you&apos;re not sure.</p>
      <Button asChild size="md" className="mt-5 hover:text-on-ink">
        <Link href="/m">Back to my jobs</Link>
      </Button>
    </main>
  );
}
