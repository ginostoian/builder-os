import type { Metadata } from "next";
import Link from "next/link";
import { AdminShell } from "@/components/admin/admin-shell";
import { CopyButton } from "@/components/admin/copy-button";
import { date, num } from "@/components/admin/format";
import { PeopleTable } from "@/components/admin/people-table";
import { Card } from "@/components/admin/usage-parts";
import { Panel, ScreenTitle } from "@/components/app/app-shell";
import { cn } from "@/lib/utils";
import { requirePlatformAdmin } from "@/auth/platform-admin";
import { withPlatform } from "@/db";
import { people, type Person } from "@/db/platform";
import { loadPlatformUsage } from "@/server/platform-usage";
import { usageDetailFrom, usageDetailOn } from "@/server/usage-detail";

export const metadata: Metadata = { title: "People" };

const SORTS = {
  active: { label: "Most active", by: (a: Person, b: Person) => (b.days30 ?? 0) - (a.days30 ?? 0) || (b.views30 ?? 0) - (a.views30 ?? 0) },
  recent: { label: "Last seen", by: (a: Person, b: Person) => (b.lastAt?.getTime() ?? 0) - (a.lastAt?.getTime() ?? 0) },
  joined: { label: "Newest", by: (a: Person, b: Person) => b.joinedAt.getTime() - a.joinedAt.getTime() },
};
const PAGE = 200;

/** Everyone with a login. Until detailed usage is on: company Admins only, as contacts. */
export default async function AdminPeoplePage({ searchParams }: { searchParams: Promise<{ q?: string; sort?: string }> }) {
  const me = await requirePlatformAdmin();
  const params = await searchParams;
  const u = await loadPlatformUsage();
  const on = usageDetailOn(u.dashboard.today);
  const from = usageDetailFrom();
  const sort = on && params.sort && Object.hasOwn(SORTS, params.sort) ? (params.sort as keyof typeof SORTS) : on ? "active" : "joined";
  const q = (params.q ?? "").trim().toLowerCase().slice(0, 100);
  const nameOf = new Map(u.companies.map((c) => [c.id, c.name]));
  const all = (await withPlatform((tx) => people(tx, u.dashboard.today, on))).filter((p) => p.active);
  const rows = all.filter((p) => !q || [p.name, p.email, nameOf.get(p.orgId)].some((v) => v?.toLowerCase().includes(q))).sort(SORTS[sort].by);
  const emails = [...new Set(all.filter((p) => p.role === "admin").flatMap((p) => p.email ?? []))];

  return (
    <AdminShell active="people" who={me.email}>
      <ScreenTitle title="People" subtitle={on ? `${num(all.length)} logins across ${num(u.companies.length)} companies.` : `${num(all.length)} company Admins: your main contacts.`}>
        <form action="/admin/people">
          {on && sort !== "active" && <input type="hidden" name="sort" value={sort} />}
          <input name="q" defaultValue={q} placeholder="Find a person or company" aria-label="Find a person or company" className="h-8 w-[220px] rounded-md bg-card px-2.5 shadow-ring-input outline-none" />
        </form>
      </ScreenTitle>
      {!on && (
        <div id="turn-on" className="scroll-mt-4">
          <Card title={from ? `Detailed usage starts on ${date(new Date(`${from}T12:00:00Z`))}` : "See how each person uses it"}>
            <div className="max-w-[720px] leading-[1.55] text-ink-2">
              <p>
                This can also show everyone with a login: when they were last here, how often they come and what they use most. It also records which areas of the app people use, on what size of screen and at
                what times. It never records which client, quote or job.
              </p>
              {from ? (
                <p className="mt-2">Make sure every Admin has been emailed about it before then, as your privacy policy promises.</p>
              ) : (
                <>
                  <p className="mt-2">Your privacy policy currently says you only look at use in aggregate, and that you&apos;ll email Admins before that changes. To turn it on:</p>
                  <ol className="mt-1.5 list-decimal pl-5">
                    <li>Email your company Admins, saying what&apos;s changing and from what date.</li>
                    <li>
                      In Vercel, add the environment variable <code className="font-mono text-[12px] text-ink">USAGE_DETAIL_FROM</code> with that date, such as 2027-01-15, and redeploy. The privacy policy&apos;s wording changes with it.
                    </li>
                  </ol>
                </>
              )}
            </div>
            {emails.length > 0 && (
              <div className="mt-3">
                <CopyButton text={emails.join(", ")} label={`Copy ${emails.length} Admin ${emails.length === 1 ? "email" : "emails"}`} />
                <p className="mt-1.5 text-[12px] text-subtle">Put them in Bcc, so companies don&apos;t see each other.</p>
              </div>
            )}
          </Card>
        </div>
      )}
      <Panel className="overflow-hidden">
        {on && (
          <nav aria-label="Sort" className="flex items-center gap-1 border-b border-line px-4 py-2.5 text-[12px] text-subtle">
            Sort:
            {(Object.keys(SORTS) as (keyof typeof SORTS)[]).map((s) => (
              <Link key={s} href={`/admin/people?${new URLSearchParams({ sort: s, ...(q && { q }) })}`} aria-current={sort === s ? "true" : undefined} className={cn("rounded px-1.5 py-0.5", sort === s ? "font-medium text-ink" : "hover:text-ink")}>
                {SORTS[s].label}
              </Link>
            ))}
          </nav>
        )}
        <PeopleTable rows={rows.slice(0, PAGE)} nameOf={nameOf} detail={on} now={u.now} />
      </Panel>
      {rows.length > PAGE && <p className="text-[12px] text-subtle">Showing the first {PAGE} of {num(rows.length)}. Search to narrow it down.</p>}
    </AdminShell>
  );
}
