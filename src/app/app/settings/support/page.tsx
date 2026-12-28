import type { Metadata } from "next";
import Link from "next/link";
import { Check, X } from "lucide-react";
import { Panel } from "@/components/app/app-shell";
import { LiveAppShell } from "@/components/app/live-app-shell";
import { SettingsFrame } from "@/components/app/settings/settings-frame";
import { SupportAccessButtons } from "@/components/app/settings/support-access";
import { Badge } from "@/components/ui/badge";
import { can } from "@/core/roles";
import { supportState } from "@/core/support-access";
import { latestAccess, supportHistory } from "@/db/support";
import { requirePermission, withSession } from "@/auth/session";

export const metadata: Metadata = { title: "Help from Builder OS" };

const when = (d: Date) => new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit", timeZone: "Europe/London" }).format(d);

export default async function SupportSettingsPage() {
  const s = await requirePermission("settings.view");
  const [access, log] = await withSession(s, async (tx) => [await latestAccess(tx, s.orgId), await supportHistory(tx, s.orgId)] as const);
  const state = supportState(access);
  return (
    <LiveAppShell active="settings" crumbs={["Settings", "Help from Builder OS"]}>
      <SettingsFrame active="support" title="Help from Builder OS" subtitle="Let our support team into your company to set things up or look at a problem.">
        <Panel className="flex max-w-[760px] flex-col gap-4 p-5">
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="text-[13.5px] font-semibold">Access</h2>
            <Badge tone={state === "open" ? "green" : state === "asked" ? "amber" : "grey"}>{state === "open" ? "On" : state === "asked" ? "We've asked to help" : "Off"}</Badge>
            {state === "open" && <span className="text-subtle">until {when(access!.expiresAt!)}</span>}
          </div>
          {state === "asked" && access?.reason && <p className="rounded-lg bg-surface px-3.5 py-2.5">“{access.reason}”</p>}
          <div className="grid gap-4 sm:grid-cols-2">
            <Points
              title="We can"
              yes
              items={["See everything an Admin sees", "Add and change clients, your price list, products, draft quotes, floor plans and projects"]}
            />
            <Points title="We can't" items={["Send anything to your clients, or sign for you", "Take payments, or change your plan or bank details", "Delete things, export your data or change who can log in"]} />
          </div>
          <p className="text-ink-2">
            It turns itself off after 7 days, and you can stop it sooner. We&apos;ll never ask for your password.{" "}
            <Link href="/help/letting-builder-os-help" className="text-ink underline underline-offset-2">
              How this works
            </Link>
          </p>
          {can(s.role, "settings.manage") && !s.support ? <SupportAccessButtons state={state} /> : <p className="text-subtle">{s.support ? "Only they can change this." : "Only an Admin can change this."}</p>}
        </Panel>
        <Panel className="max-w-[760px] overflow-hidden">
          <h2 className="px-4 pt-4 pb-3 text-[13.5px] font-semibold">What we&apos;ve done</h2>
          {log.length === 0 ? (
            <p className="px-4 pb-4 text-ink-2">We haven&apos;t been in your company.</p>
          ) : (
            <ul className="divide-y divide-hairline border-t border-hairline">
              {log.map((l) => (
                <li key={l.id} className="flex gap-3 px-4 py-2.5">
                  <span className="flex-1">
                    {l.note}
                    {l.times > 1 && <span className="text-subtle"> ({l.times} times)</span>}
                  </span>
                  <span className="text-subtle tabular">{when(l.at)}</span>
                </li>
              ))}
            </ul>
          )}
        </Panel>
      </SettingsFrame>
    </LiveAppShell>
  );
}

function Points({ title, items, yes }: { title: string; items: string[]; yes?: boolean }) {
  const Icon = yes ? Check : X;
  return (
    <div>
      <h3 className="mb-1.5 font-medium">{title}</h3>
      <ul className="flex flex-col gap-1.5 text-ink-2">
        {items.map((i) => (
          <li key={i} className="flex gap-2">
            <Icon className={yes ? "mt-0.5 size-3.5 flex-none text-success" : "mt-0.5 size-3.5 flex-none text-subtle"} />
            {i}
          </li>
        ))}
      </ul>
    </div>
  );
}
