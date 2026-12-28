import type { Metadata } from "next";
import Link from "next/link";
import { ShieldCheck } from "lucide-react";
import { LiveAppShell } from "@/components/app/live-app-shell";
import { Button } from "@/components/ui/button";
import { requirePermission } from "@/auth/session";

export const metadata: Metadata = { title: "Not while helping" };

/** Where support lands when it tries something only the company may do. */
export default async function SupportBlockedPage() {
  await requirePermission("app.office");
  return (
    <LiveAppShell active="settings" crumbs={["Support", "Not allowed"]}>
      <div className="flex flex-1 flex-col items-center justify-center gap-3 bg-surface-2 px-6 py-16 text-center">
        <ShieldCheck className="size-7 text-subtle" strokeWidth={1.5} />
        <h1 className="text-[19px] font-semibold tracking-[-0.02em]">Only they can do that</h1>
        <p className="max-w-[440px] text-ink-2">While you&apos;re helping a company you can set things up, but not send, sign, take money, delete, or change their plan, bank details, logins or connections. Nothing was changed.</p>
        <Button asChild variant="secondary">
          <Link href="/app">Back to their dashboard</Link>
        </Button>
      </div>
    </LiveAppShell>
  );
}
