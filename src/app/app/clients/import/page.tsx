import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { LiveAppShell } from "@/components/app/live-app-shell";
import { ScreenTitle } from "@/components/app/app-shell";
import { ClientImport } from "@/components/app/clients/client-import";
import { requirePermission } from "@/auth/session";

export const metadata: Metadata = { title: "Import clients" };

export default async function ImportPage() {
  await requirePermission("clients.manage");
  return (
    <LiveAppShell active="crm" crumbs={["Clients", "Import"]}>
      <div className="flex min-h-0 flex-1 flex-col gap-4 overflow-auto bg-surface-2 px-4 py-[18px] lg:px-6">
        <div className="flex flex-col gap-2">
          <Link href="/app/clients" className="flex w-fit items-center gap-1 text-ink-2 hover:text-ink">
            <ArrowLeft className="size-3.5" />
            Clients
          </Link>
          <ScreenTitle title="Import clients" subtitle="Bring in your client list from a spreadsheet." />
        </div>
        <div className="max-w-[860px]">
          <ClientImport />
        </div>
      </div>
    </LiveAppShell>
  );
}
