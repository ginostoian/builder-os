import type { Metadata } from "next";
import Link from "next/link";
import { AdminShell } from "@/components/admin/admin-shell";
import { num, pct } from "@/components/admin/format";
import { BarRows, Card, DetailOff, HourMap } from "@/components/admin/usage-parts";
import { Panel, ScreenTitle } from "@/components/app/app-shell";
import { addDays } from "@/core/payment-plan";
import { AREAS, AREA_IDS, USES, USE_IDS } from "@/core/usage";
import { cn } from "@/lib/utils";
import { requirePlatformAdmin } from "@/auth/platform-admin";
import { withPlatform } from "@/db";
import { activeHours, areaUse } from "@/db/platform";
import { loadPlatformUsage } from "@/server/platform-usage";
import { usageDetailFrom, usageDetailOn } from "@/server/usage-detail";

export const metadata: Metadata = { title: "Usage" };

/** What people use: features by the records they make, and (once it's on) areas, screens and times. */
export default async function AdminUsagePage({ searchParams }: { searchParams: Promise<{ days?: string }> }) {
  const me = await requirePlatformAdmin();
  const asked = (await searchParams).days;
  const days = asked === "7" || asked === "90" ? Number(asked) : 30;
  const u = await loadPlatformUsage();
  const on = usageDetailOn(u.dashboard.today);
  const from = addDays(u.dashboard.today, 1 - days);
  const live = new Set(u.companies.map((c) => c.id));
  const [allAreas, hours] = on ? await withPlatform(async (tx) => [await areaUse(tx, from), await activeHours(tx, from)] as const) : [[], []];
  const areas = allAreas.filter((a) => live.has(a.orgId));
  const total = u.companies.length;
  const features = USE_IDS.map((id) => {
    const rows = u.companies.flatMap((c) => u.uses.get(c.id)?.get(id) ?? []);
    return { id, label: USES[id], ever: rows.length, recent: rows.filter((r) => r.last30 > 0).length, made: rows.reduce((n, r) => n + r.last30, 0), all: rows.reduce((n, r) => n + r.total, 0) };
  }).sort((a, b) => b.ever - a.ever || b.all - a.all);
  const views = areas.reduce((n, a) => n + a.views, 0);
  const phone = areas.reduce((n, a) => n + a.phoneViews, 0);
  const byArea = AREA_IDS.map((id) => {
    const rows = areas.filter((a) => a.area === id);
    const sum = (k: "views" | "people" | "phoneViews") => rows.reduce((n, r) => n + r[k], 0);
    return { id, label: AREAS[id].label, companies: rows.length, people: sum("people"), views: sum("views"), phone: sum("phoneViews"), locked: rows.filter((r) => r.lockedViews > 0).length };
  });
  const usedAreas = byArea.filter((a) => a.views > 0).sort((a, b) => b.views - a.views);
  const wanted = byArea.filter((a) => a.locked > 0).sort((a, b) => b.locked - a.locked);

  return (
    <AdminShell active="usage" who={me.email}>
      <ScreenTitle title="Usage" subtitle="Which parts of Builder OS people use, and which they don't." />
      <Panel className="overflow-hidden">
        <div className="px-4 pt-4 pb-3">
          <h2 className="font-semibold">Features companies use</h2>
          <p className="mt-0.5 text-[12.5px] text-subtle">From the records they&apos;ve made since they joined, without example data. {num(total)} companies.</p>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-[12.5px]">
            <thead className="bg-surface text-left text-[11.5px] text-subtle">
              <tr>
                <th className="px-4 py-2 font-medium">Feature</th>
                <th className="w-[30%] px-3 py-2 font-medium">Companies that have used it</th>
                <th className="px-3 py-2 text-right font-medium">In the last 30 days</th>
                <th className="px-3 py-2 text-right font-medium">Made, 30 days</th>
                <th className="px-4 py-2 text-right font-medium">Made, all time</th>
              </tr>
            </thead>
            <tbody className="tabular">
              {features.map((f) => (
                <tr key={f.id} className={cn("border-t border-line", f.ever === 0 && "text-subtle")}>
                  <td className="px-4 py-2">{f.label}</td>
                  <td className="px-3 py-2">
                    <span className="flex items-center gap-2.5">
                      <span className="h-1.5 min-w-12 flex-1 overflow-hidden rounded-full bg-line">
                        <span className="block h-full rounded-full bg-brand/75" style={{ width: `${total ? (f.ever / total) * 100 : 0}%` }} />
                      </span>
                      <span className="w-16 text-right">
                        {num(f.ever)} <span className="text-subtle">{pct(total ? f.ever / total : null, 0)}</span>
                      </span>
                    </span>
                  </td>
                  <td className="px-3 py-2 text-right">{num(f.recent)}</td>
                  <td className="px-3 py-2 text-right">{num(f.made)}</td>
                  <td className="px-4 py-2 text-right">{num(f.all)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Panel>

      <div className="mt-1 flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-[15px] font-semibold">Where they spend their time</h2>
        {on && (
          <nav aria-label="Period" className="flex gap-1 text-[12px]">
            {[7, 30, 90].map((d) => (
              <Link key={d} href={`/admin/usage?days=${d}`} aria-current={d === days ? "true" : undefined} className={cn("rounded-full px-2.5 py-1", d === days ? "bg-ink text-on-ink" : "bg-card text-ink-2 shadow-ring hover:text-ink")}>
                {d} days
              </Link>
            ))}
          </nav>
        )}
      </div>
      {!on ? (
        <DetailOff from={usageDetailFrom()} what="Recording which areas people use, on what screen and when" />
      ) : (
        <>
          <div className="grid gap-4 xl:grid-cols-2">
            <Card title="Areas of the app" note="Share of all page views.">
              <BarRows rows={usedAreas.map((a) => ({ key: a.id, label: a.label, value: a.views, share: views ? a.views / views : null, note: `${num(a.people)} ${a.people === 1 ? "person" : "people"}, ${num(a.companies)} ${a.companies === 1 ? "company" : "companies"}` }))} />
            </Card>
            <div className="flex flex-col gap-4">
              <Card title="Screens" note="Phone means a narrow screen.">
                <BarRows
                  rows={[
                    { key: "big", label: "Computer or tablet", value: views - phone, share: views ? (views - phone) / views : null },
                    { key: "phone", label: "Phone", value: phone, share: views ? phone / views : null },
                  ]}
                />
              </Card>
              <Card title="Locked features they tried to open" note="Companies that met an upgrade screen: a sign of what they'd pay for.">
                <BarRows rows={wanted.map((a) => ({ key: a.id, label: a.label, value: a.locked, share: total ? a.locked / total : null }))} empty="None in this period." />
              </Card>
            </div>
          </div>
          <Card title="When they use it" note="UK time. A stronger colour means more people.">
            <HourMap hours={hours} />
          </Card>
        </>
      )}
    </AdminShell>
  );
}
