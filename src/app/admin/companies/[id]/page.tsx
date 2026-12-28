import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { AdminShell } from "@/components/admin/admin-shell";
import { BarChart, Kpi } from "@/components/admin/charts";
import { SupportAccessPanel } from "@/components/admin/feedback-tools";
import { CompToggle } from "@/components/admin/comp-toggle";
import { ago, date, dayMonth, gbp, num, pct } from "@/components/admin/format";
import { PeopleTable } from "@/components/admin/people-table";
import { BarRows, Card, StageBadge } from "@/components/admin/usage-parts";
import { Panel, ScreenTitle } from "@/components/app/app-shell";
import { PROFILE_KEYS, PROFILE_QUESTIONS, profileLabel } from "@/core/company-profile";
import { BUCKET_LABEL } from "@/core/metrics";
import { addDays } from "@/core/payment-plan";
import { PLAN_LABEL } from "@/core/plans";
import { id as uuid } from "@/core/schemas";
import { AREAS, JOURNEY, USES, USE_IDS } from "@/core/usage";
import { requirePlatformAdmin } from "@/auth/platform-admin";
import { SUPPORT_NAME, supportState } from "@/core/support-access";
import { withPlatform, withTenant } from "@/db";
import { latestAccess } from "@/db/support";
import { areaUse, companyDays, people, subscriptionEventsSince } from "@/db/platform";
import { loadPlatformUsage } from "@/server/platform-usage";

export const metadata: Metadata = { title: "Company" };

/** One company: who they are, how far they've got, what they use, and what they pay. Never what's in their work. */
export default async function AdminCompanyPage({ params }: { params: Promise<{ id: string }> }) {
  const me = await requirePlatformAdmin();
  const { id } = await params;
  if (!uuid.safeParse(id).success) notFound();
  const u = await loadPlatformUsage();
  const c = u.companies.find((x) => x.id === id);
  if (!c) notFound();
  const today = u.dashboard.today;
  const [days, team, areas, billing] = await withPlatform(
    async (tx) =>
      [
        await companyDays(tx, id, addDays(today, -89)),
        await people(tx, today, id),
        (await areaUse(tx, addDays(today, -29))).filter((a) => a.orgId === id).sort((a, b) => b.views - a.views),
        (await subscriptionEventsSince(tx, c.createdAt)).filter((e) => e.orgId === id).reverse(),
      ] as const,
  );
  const access = await withTenant(id, (tx) => latestAccess(tx, id));
  const byDay = new Map(days.map((d) => [d.day, d]));
  const chart = Array.from({ length: 90 }, (_, i) => addDays(today, i - 89)).map((day) => ({ label: dayMonth(day), value: byDay.get(day)?.views ?? 0, title: `${dayMonth(day)}: ${byDay.get(day)?.views ?? 0} pages, ${byDay.get(day)?.people ?? 0} people` }));
  const last30 = days.filter((d) => d.day > addDays(today, -30));
  const uses = u.uses.get(id);
  const views = areas.reduce((n, a) => n + a.views, 0);
  const others = (u.shared.get(id) ?? []).flatMap((o) => u.companies.find((x) => x.id === o) ?? []);
  const attention = u.attention.filter((a) => a.companyId === id);
  const plan = c.bucket === "paying" || c.bucket === "past_due" ? PLAN_LABEL[c.plan] : BUCKET_LABEL[c.bucket];
  const steps = [{ id: "joined", label: "Signed up", at: c.createdAt }, ...JOURNEY.map((j) => ({ id: j.id, label: j.label, at: uses?.get(j.id)?.firstAt }))];

  return (
    <AdminShell active="companies" who={me.email}>
      <Link href="/admin/companies" className="flex items-center gap-1.5 self-start text-[12px] text-ink-2 hover:text-ink">
        <ArrowLeft className="size-3.5" />
        All companies
      </Link>
      <ScreenTitle title={c.name} subtitle={`Joined ${date(c.createdAt)}`}>
        <span className="flex items-center gap-4">
          <StageBadge stage={c.stage} />
          <span className="flex items-center gap-2">
            <span className="text-subtle">Complimentary Pro</span>
            <CompToggle orgId={c.id} comped={c.comped} />
          </span>
        </span>
      </ScreenTitle>
      {(attention.length > 0 || others.length > 0) && (
        <Panel className="p-4">
          {attention.length > 0 && attention.map((a) => <p key={a.reason}><span className="font-medium">{a.reason}.</span> <span className="text-ink-2">{a.action}.</span></p>)}
          {others.length > 0 && (
            <p className="text-ink-2">
              Someone here also has a login at{" "}
              {others.map((o, i) => (
                <span key={o.id}>
                  {i > 0 && ", "}
                  <Link href={`/admin/companies/${o.id}`} className="text-ink underline underline-offset-2">
                    {o.name}
                  </Link>{" "}
                  (joined {date(o.createdAt)})
                </span>
              ))}
              . If one is empty, it may be a duplicate.
            </p>
          )}
        </Panel>
      )}
      <section aria-label="Headline numbers" className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Kpi label="Plan" value={plan} note={c.bucket === "trial" && c.trialEndsAt ? `Trial ends ${date(c.trialEndsAt)}` : c.mrrPence ? `${gbp(c.mrrPence)} a month${c.cancelAtPeriodEnd ? ", cancelling" : ""}` : "Pays nothing"} tone={c.bucket === "past_due" ? "bad" : undefined} />
        <Kpi label="Last used" value={ago(c.lastActiveAt, u.now)} note={`${last30.length} of the last 30 days`} />
        <Kpi label="Logins" value={num(c.users)} note={`${c.active30d} active in 30 days`} />
        <Kpi label="Pages, 30 days" value={num(c.views30d)} note={`${num(last30.reduce((n, d) => n + d.sessions, 0))} visits, ${pct(c.views30d ? c.siteViews30d / c.views30d : null, 0)} on the site app`} />
      </section>
      <Card title="Use, last 90 days" note="Pages opened each day by everyone in the company.">
        <BarChart points={chart} tickEvery={10} height={170} barLabel="Pages" />
      </Card>
      <div className="grid gap-4 xl:grid-cols-3">
        <Card title="How far they've got">
          <ol className="flex flex-col gap-2 text-[12.5px]">
            {steps.map((s) => (
              <li key={s.id} className={s.at ? "flex gap-2" : "flex gap-2 text-subtle"}>
                <span className={s.at ? "mt-1.5 size-2 flex-none rounded-full bg-success" : "mt-1.5 size-2 flex-none rounded-full bg-line"} />
                <span className="flex-1">{s.label}</span>
                <span className="text-subtle tabular">{s.at ? date(s.at) : "Not yet"}</span>
              </li>
            ))}
          </ol>
        </Card>
        <Card title="What they've made" note="Counts only, without example data. Last 30 days, then all time.">
          {uses ? (
            <dl className="flex flex-col gap-1.5 text-[12.5px] tabular">
              {USE_IDS.flatMap((k) => uses.get(k) ?? [])
                .sort((a, b) => b.total - a.total)
                .map((r) => (
                  <div key={r.use} className="flex gap-3">
                    <dt className="flex-1">{USES[r.use]}</dt>
                    <dd className="w-10 text-right text-subtle">{num(r.last30)}</dd>
                    <dd className="w-12 text-right font-medium">{num(r.total)}</dd>
                  </div>
                ))}
            </dl>
          ) : (
            <p className="text-ink-2">Nothing of their own yet.</p>
          )}
        </Card>
        <div className="flex flex-col gap-4">
          <Card title="About them">
            <dl className="flex flex-col gap-2 text-[12.5px]">
              {PROFILE_KEYS.map((q) => (
                <div key={q}>
                  <dt className="text-subtle">{PROFILE_QUESTIONS[q].label}</dt>
                  <dd>{profileLabel(q, c.setup?.profile[q]) ?? "Not answered"}</dd>
                </div>
              ))}
            </dl>
          </Card>
          <Card title="Help them set up">
            <SupportAccessPanel orgId={id} state={supportState(access)} until={access?.expiresAt ? date(access.expiresAt) : null} />
          </Card>
          <Card title="Set up">
            <YesNo
              rows={[
                ["Company details", c.setup?.details],
                ["Logo", c.setup?.logo],
                ["Bank details", c.setup?.bank],
                ["Tour", Boolean(c.setup?.toured)],
              ]}
            />
          </Card>
        </div>
      </div>
      <Panel className="overflow-hidden">
        <h2 className="px-4 pt-4 pb-3 font-semibold">People</h2>
        <PeopleTable rows={team.filter((p) => p.active || p.name !== SUPPORT_NAME)} now={u.now} />
      </Panel>
      <div className="grid gap-4 xl:grid-cols-2">
        <Card title="What they use most" note="Page views by area, last 30 days.">
          <BarRows rows={areas.map((a) => ({ key: a.area, label: AREAS[a.area]?.label ?? a.area, value: a.views, share: views ? a.views / views : null, note: a.lockedViews ? "locked on their plan" : undefined }))} />
        </Card>
        <Card title="What they've paid" note="Every change to their subscription.">
          {billing.length ? (
            <ul className="flex flex-col gap-1.5 text-[12.5px] tabular">
              {billing.map((e, i) => (
                <li key={i} className="flex gap-3">
                  <span className="w-24 text-subtle">{date(e.at)}</span>
                  <span className="flex-1">{e.after === 0 ? "Stopped paying" : e.before === 0 ? `Started ${PLAN_LABEL[e.plan]}` : `Changed to ${PLAN_LABEL[e.plan]}`}</span>
                  <span>{gbp(e.after)} a month</span>
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-ink-2">They haven&apos;t paid for a plan.</p>
          )}
        </Card>
      </div>
    </AdminShell>
  );
}

function YesNo({ rows }: { rows: [string, boolean | undefined][] }) {
  return (
    <dl className="flex flex-col gap-1.5 text-[12.5px]">
      {rows.map(([label, done]) => (
        <div key={label} className="flex justify-between">
          <dt>{label}</dt>
          <dd className={done ? "text-success" : "text-subtle"}>{done ? "Done" : "Not yet"}</dd>
        </div>
      ))}
    </dl>
  );
}
