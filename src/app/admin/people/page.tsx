import type { Metadata } from "next";
import Link from "next/link";
import { AdminShell } from "@/components/admin/admin-shell";
import { CopyButton } from "@/components/admin/copy-button";
import { num } from "@/components/admin/format";
import { PeopleTable } from "@/components/admin/people-table";
import { Panel, ScreenTitle } from "@/components/app/app-shell";
import { cn } from "@/lib/utils";
import { requirePlatformAdmin } from "@/auth/platform-admin";
import { withPlatform } from "@/db";
import { people, type Person } from "@/db/platform";
import { loadPlatformUsage } from "@/server/platform-usage";

export const metadata: Metadata = { title: "People" };

const SORTS = {
  active: { label: "Most active", by: (a: Person, b: Person) => b.days30 - a.days30 || b.views30 - a.views30 },
  recent: { label: "Last seen", by: (a: Person, b: Person) => (b.lastAt?.getTime() ?? 0) - (a.lastAt?.getTime() ?? 0) },
  joined: { label: "Newest", by: (a: Person, b: Person) => b.joinedAt.getTime() - a.joinedAt.getTime() },
};
const PAGE = 200;

/** Everyone with a login, and how much they use it. Emails are company Admins' only, as contacts. */
export default async function AdminPeoplePage({ searchParams }: { searchParams: Promise<{ q?: string; sort?: string }> }) {
  const me = await requirePlatformAdmin();
  const params = await searchParams;
  const u = await loadPlatformUsage();
  const sort = params.sort && Object.hasOwn(SORTS, params.sort) ? (params.sort as keyof typeof SORTS) : "active";
  const q = (params.q ?? "").trim().toLowerCase().slice(0, 100);
  const nameOf = new Map(u.companies.map((c) => [c.id, c.name]));
  const all = (await withPlatform((tx) => people(tx, u.dashboard.today))).filter((p) => p.active);
  const rows = all.filter((p) => !q || [p.name, p.email, nameOf.get(p.orgId)].some((v) => v?.toLowerCase().includes(q))).sort(SORTS[sort].by);
  const emails = [...new Set(all.filter((p) => p.role === "admin").flatMap((p) => p.email ?? []))];

  return (
    <AdminShell active="people" who={me.email}>
      <ScreenTitle title="People" subtitle={`${num(all.length)} logins across ${num(u.companies.length)} companies.`}>
        {emails.length > 0 && <CopyButton text={emails.join(", ")} label={`Copy ${emails.length} Admin ${emails.length === 1 ? "email" : "emails"}`} />}
        <form action="/admin/people">
          {sort !== "active" && <input type="hidden" name="sort" value={sort} />}
          <input name="q" defaultValue={q} placeholder="Find a person or company" aria-label="Find a person or company" className="h-8 w-[220px] rounded-md bg-card px-2.5 shadow-ring-input outline-none" />
        </form>
      </ScreenTitle>
      <Panel className="overflow-hidden">
          <nav aria-label="Sort" className="flex items-center gap-1 border-b border-line px-4 py-2.5 text-[12px] text-subtle">
            Sort:
            {(Object.keys(SORTS) as (keyof typeof SORTS)[]).map((s) => (
              <Link key={s} href={`/admin/people?${new URLSearchParams({ sort: s, ...(q && { q }) })}`} aria-current={sort === s ? "true" : undefined} className={cn("rounded px-1.5 py-0.5", sort === s ? "font-medium text-ink" : "hover:text-ink")}>
                {SORTS[s].label}
              </Link>
            ))}
          </nav>
        <PeopleTable rows={rows.slice(0, PAGE)} nameOf={nameOf} now={u.now} />
      </Panel>
      {rows.length > PAGE && <p className="text-[12px] text-subtle">Showing the first {PAGE} of {num(rows.length)}. Search to narrow it down.</p>}
    </AdminShell>
  );
}
