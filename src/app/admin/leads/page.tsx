import type { Metadata } from "next";
import Link from "next/link";
import { requirePlatformAdmin } from "@/auth/platform-admin";
import { AdminShell } from "@/components/admin/admin-shell";
import { ago, num } from "@/components/admin/format";
import { DeleteLead } from "@/components/admin/delete-lead";
import { Panel, ScreenTitle } from "@/components/app/app-shell";
import { Badge } from "@/components/ui/badge";
import { MAGNET_INFO, MAGNETS, SERIES, isMagnet } from "@/core/magnets/magnets";
import { summarise } from "@/core/magnets/stats";
import { addDays, ukToday } from "@/core/payment-plan";
import { withPlatform } from "@/db";
import { allLeads, viewTotals } from "@/db/magnets";
import { companyStats, people } from "@/db/platform";
import { cn } from "@/lib/utils";

export const metadata: Metadata = { title: "Leads" };

const RANGES = { "30": "30 days", "90": "90 days", all: "All time" } as const;
const pct = (a: number, b: number) => (b ? `${Math.round((a / b) * 100)}%` : "–");

export default async function AdminLeadsPage({ searchParams }: { searchParams: Promise<{ days?: string }> }) {
  const me = await requirePlatformAdmin();
  const q = (await searchParams).days ?? "";
  const range = q in RANGES ? (q as keyof typeof RANGES) : "30";
  const now = new Date();
  const today = ukToday(now);
  const from = range === "all" ? "2026-01-01" : addDays(today, 1 - Number(range));
  const [leads, views, logins, companies] = await withPlatform(
    async (tx) => [await allLeads(tx), await viewTotals(tx, from), await people(tx, today), await companyStats(tx, today)] as const,
  );
  const paying = new Set(companies.filter((c) => c.mrrPence > 0).map((c) => c.id));
  // Someone who joined after they first asked for a download.
  const joined = new Map<string, { at: Date; paying: boolean }>();
  for (const p of logins) {
    const email = p.email?.toLowerCase();
    if (!email) continue;
    const was = joined.get(email);
    joined.set(email, { at: was && was.at < p.joinedAt ? was.at : p.joinedAt, paying: Boolean(was?.paying) || paying.has(p.orgId) });
  }
  const { byMagnet, bySource } = summarise(leads, views, joined, from);
  const recent = leads.filter((l) => range === "all" || l.requests.some((r) => ukToday(r.at) >= from));
  const th = "px-3 py-2 font-medium first:pl-4 last:pr-4";
  const td = "px-3 py-2.5 first:pl-4 last:pr-4";
  const cols = ["Views", "Asked for it", "Opened it", "Wants tips", "Signed up", "Paying"];
  const table = (rows: typeof byMagnet, first: string, name: (k: string) => string) => (
    <div className="overflow-x-auto">
      <table className="w-full text-[12.5px]">
        <thead className="bg-surface text-left text-[11.5px] text-subtle">
          <tr>
            <th className={th}>{first}</th>
            {cols.map((c) => (
              <th key={c} className={cn(th, "text-right")}>
                {c}
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="tabular">
          {rows.map((r) => (
            <tr key={r.key} className="border-t border-line">
              <td className={cn(td, "font-medium")}>{name(r.key)}</td>
              <td className={cn(td, "text-right")}>{num(r.views)}</td>
              <td className={cn(td, "text-right")}>
                {num(r.asked)} <span className="text-subtle">{pct(r.asked, r.views)}</span>
              </td>
              <td className={cn(td, "text-right")}>
                {num(r.opened)} <span className="text-subtle">{pct(r.opened, r.asked)}</span>
              </td>
              <td className={cn(td, "text-right")}>{num(r.tips)}</td>
              <td className={cn(td, "text-right")}>{num(r.joined)}</td>
              <td className={cn(td, "text-right")}>{num(r.paying)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
  return (
    <AdminShell active="leads" who={me.email}>
      <ScreenTitle title="Leads" subtitle="Who's asked for a free guide, report or the newsletter, which pages they came from, and who went on to join.">
        <div className="flex gap-1 rounded-lg bg-muted p-1">
          {Object.entries(RANGES).map(([k, label]) => (
            <Link
              key={k}
              href={`/admin/leads?days=${k}`}
              aria-current={k === range ? "page" : undefined}
              className={cn("rounded-md px-2.5 py-1.5", k === range ? "bg-card font-medium shadow-ring" : "text-ink-2")}
            >
              {label}
            </Link>
          ))}
        </div>
      </ScreenTitle>
      <Panel className="overflow-hidden">
        <h2 className="px-4 pt-3.5 pb-3 font-semibold">What works</h2>
        {table(byMagnet, "Download", (k) => (isMagnet(k) ? (k === "newsletter" ? "Newsletter" : MAGNET_INFO[k].name) : k))}
        <p className="border-t border-line px-4 py-3 text-[12px] text-subtle">
          Views count page visits, so one person can be several. Everything else counts people. “Signed up” means an Admin joined Builder OS with the same email after asking.
        </p>
      </Panel>
      <Panel className="overflow-hidden">
        <h2 className="px-4 pt-3.5 pb-3 font-semibold">Where they came from</h2>
        {bySource.length ? table(bySource, "Page", (k) => (k ? `/${k}` : "Google, a direct link or elsewhere")) : <p className="px-4 pb-4 text-ink-2">Nothing yet.</p>}
      </Panel>
      <Panel className="overflow-hidden">
        <h2 className="px-4 pt-3.5 pb-3 font-semibold">
          People <span className="font-normal text-subtle tabular">{num(recent.length)}</span>
        </h2>
        {recent.length === 0 ? (
          <p className="px-4 pb-4 text-ink-2">Nobody yet.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-[12.5px]">
              <thead className="bg-surface text-left text-[11.5px] text-subtle">
                <tr>
                  {["Person", "Asked for", "Came from", "Last asked", "Emails", ""].map((h, i) => (
                    <th key={i} className={th}>
                      {h}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {recent.slice(0, 500).map((l) => {
                  const j = joined.get(l.email);
                  const last = l.requests[l.requests.length - 1];
                  const series = isMagnet(l.series) ? SERIES[l.series].length : 0;
                  return (
                    <tr key={l.id} className="border-t border-line align-top">
                      <td className={td}>
                        <div className="font-medium">{l.firstName ?? l.email.split("@")[0]}</div>
                        <div className="text-[11.5px] text-subtle">{l.email}</div>
                        {j && <Badge tone="green">{j.paying ? "Paying customer" : "Has an account"}</Badge>}
                      </td>
                      <td className={cn(td, "text-ink-2")}>
                        {MAGNETS.filter((m) => l.requests.some((r) => r.magnet === m))
                          .map((m) => (m === "newsletter" ? "Newsletter" : MAGNET_INFO[m].name))
                          .join(", ")}
                      </td>
                      <td className={cn(td, "text-ink-2")}>{l.requests.find((r) => r.source)?.source ?? "–"}</td>
                      <td className={cn(td, "whitespace-nowrap text-ink-2")}>{ago(last?.at ?? l.createdAt, now)}</td>
                      <td className={td}>
                        {l.unsubscribedAt ? (
                          <Badge tone="grey">Unsubscribed</Badge>
                        ) : l.optedInAt ? (
                          <Badge tone="green">{l.nextEmailAt ? `Tips, ${l.step} of ${series} sent` : "On the list"}</Badge>
                        ) : l.confirmedAt ? (
                          <Badge tone="grey">Download only</Badge>
                        ) : (
                          <Badge tone="amber">Not opened yet</Badge>
                        )}
                      </td>
                      <td className={cn(td, "text-right")}>
                        <DeleteLead id={l.id} email={l.email} />
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
        <p className="border-t border-line px-4 py-3 text-[12px] text-subtle">
          Only email marketing to people marked “Tips” or “On the list”. Everyone else asked for one download, not for emails.
        </p>
      </Panel>
    </AdminShell>
  );
}
