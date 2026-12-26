import type { Metadata } from "next";
import Link from "next/link";
import { AdminShell } from "@/components/admin/admin-shell";
import { monthYear, num, pct } from "@/components/admin/format";
import { BarRows, Card } from "@/components/admin/usage-parts";
import { ScreenTitle } from "@/components/app/app-shell";
import { PROFILE_KEYS, PROFILE_QUESTIONS } from "@/core/company-profile";
import { lastMonths } from "@/core/metrics";
import { COHORT_WEEKS, biggestDrop, cohorts, daysBetween, journey } from "@/core/usage";
import { cn } from "@/lib/utils";
import { requirePlatformAdmin } from "@/auth/platform-admin";
import { withPlatform } from "@/db";
import { companyWeeks } from "@/db/platform";
import { loadPlatformUsage } from "@/server/platform-usage";

export const metadata: Metadata = { title: "Journey" };

const WINDOWS = { "30": "Last 30 days", "90": "Last 90 days", all: "Everyone" } as const;
type Window = keyof typeof WINDOWS;

/** From signing up to getting paid: where companies stop, whether they come back, and who they are. */
export default async function AdminJourneyPage({ searchParams }: { searchParams: Promise<{ joined?: string }> }) {
  const me = await requirePlatformAdmin();
  const { joined } = await searchParams;
  const window: Window = joined === "30" || joined === "90" ? joined : "all";
  const [u, weeks] = await Promise.all([loadPlatformUsage(), withPlatform(companyWeeks)]);
  const inWindow = u.companies.filter((c) => window === "all" || daysBetween(c.createdAt, u.now) <= Number(window));
  const steps = journey(inWindow, u.uses);
  const total = inWindow.length;
  const worst = biggestDrop(steps);
  const table = cohorts(u.companies, weeks, lastMonths(u.now, 6), u.now).filter((c) => c.companies > 0).reverse();
  const setup = [
    { key: "tour", label: "Finished or skipped the tour", n: inWindow.filter((c) => c.setup?.toured).length },
    { key: "service", label: "Added a service to the library", n: inWindow.filter((c) => u.uses.get(c.id)?.has("service")).length },
    { key: "details", label: "Added trading name or VAT number", n: inWindow.filter((c) => c.setup?.details).length },
    { key: "logo", label: "Added a logo", n: inWindow.filter((c) => c.setup?.logo).length },
    { key: "bank", label: "Added bank details", n: inWindow.filter((c) => c.setup?.bank).length },
    { key: "team", label: "Has more than one login", n: inWindow.filter((c) => c.users > 1).length },
    { key: "sample", label: "Tried the example data", n: inWindow.filter((c) => c.setup?.sampleData === "added" || c.setup?.sampleData === "removed").length },
  ];

  return (
    <AdminShell active="journey" who={me.email}>
      <ScreenTitle title="Journey" subtitle="How far companies get, and whether they come back. Example data isn't counted.">
        <nav aria-label="Joined" className="flex gap-1 text-[12px]">
          {(Object.keys(WINDOWS) as Window[]).map((w) => (
            <Link key={w} href={w === "all" ? "/admin/journey" : `/admin/journey?joined=${w}`} aria-current={w === window ? "true" : undefined} className={cn("rounded-full px-2.5 py-1", w === window ? "bg-ink text-on-ink" : "bg-card text-ink-2 shadow-ring hover:text-ink")}>
              {WINDOWS[w]}
            </Link>
          ))}
        </nav>
      </ScreenTitle>
      <div className="grid gap-4 xl:grid-cols-2">
        <Card title="From signing up to getting paid" note={worst ? `The biggest drop is in red: ${num(worst.lost)} stopped just before it. ${num(total)} joined in this period.` : `${num(total)} joined in this period.`}>
          <BarRows rows={steps.map((s) => ({ key: s.id, label: s.label, value: s.companies, share: s.share, mark: s.id === worst?.id, note: s.medianDays === null ? undefined : s.medianDays < 1 ? "usually the first day" : `usually ${num(s.medianDays)} ${Math.round(s.medianDays) === 1 ? "day" : "days"} in` }))} />
        </Card>
        <Card title="Setting up" note="What they've done to make it their own.">
          <BarRows rows={setup.map((s) => ({ key: s.key, label: s.label, value: s.n, share: total ? s.n / total : null }))} />
        </Card>
      </div>
      <Card title="Do they come back?" note="Of the companies that joined each month, the share that used it in each later week. Only companies whose week has finished are counted.">
        {table.length === 0 ? (
          <p className="text-ink-2">Nobody has joined in the last six months.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-[12.5px] tabular">
              <thead className="text-left text-[11.5px] text-subtle">
                <tr>
                  <th className="px-2 py-1.5 font-medium">Joined</th>
                  <th className="px-2 py-1.5 text-right font-medium">Companies</th>
                  {COHORT_WEEKS.map((w) => (
                    <th key={w} className="px-2 py-1.5 text-center font-medium">
                      Week {w}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {table.map((c) => (
                  <tr key={c.month} className="border-t border-line">
                    <td className="px-2 py-1.5">{monthYear(c.month)}</td>
                    <td className="px-2 py-1.5 text-right">{c.companies}</td>
                    {c.weeks.map((v, i) => (
                      <td key={i} className="px-1 py-1 text-center">
                        {v !== null && (
                          <span className="relative block overflow-hidden rounded-md py-1">
                            <span className="absolute inset-0 bg-success" style={{ opacity: 0.06 + v * 0.3 }} />
                            <span className="relative">{pct(v, 0)}</span>
                          </span>
                        )}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>
      <div className="grid gap-4 md:grid-cols-2">
        {PROFILE_KEYS.map((q) => {
          const answered = inWindow.filter((c) => c.setup?.profile[q]);
          const rows = Object.entries(PROFILE_QUESTIONS[q].options as Record<string, string>)
            .map(([key, label]) => ({ key, label, value: answered.filter((c) => c.setup!.profile[q] === key).length }))
            .filter((r) => r.value > 0)
            .sort((a, b) => b.value - a.value);
          return (
            <Card key={q} title={PROFILE_QUESTIONS[q].label} note={`${num(answered.length)} of ${num(total)} answered.`}>
              <BarRows rows={rows.map((r) => ({ ...r, share: r.value / answered.length }))} empty="No answers yet. New companies are asked when they join, and existing ones on their dashboard." />
            </Card>
          );
        })}
      </div>
    </AdminShell>
  );
}
