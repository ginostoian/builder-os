/**
 * Platform metrics: recording how much people use the app (in their own tenant), and reading the totals
 * across every company for the platform team's dashboard. The reads go through SECURITY DEFINER functions
 * owned by the read-only `builderos_metrics` role (migrations 0019 and 0033), which return counts, never
 * content. The 0033 ones return nothing inside a tenant, so only `withPlatform` can use them.
 */
import "server-only";
import { sql } from "drizzle-orm";
import type { CompanyProfile } from "@/core/company-profile";
import type { Plan } from "@/core/plans";
import type { Role } from "@/core/roles";
import type { Area, CompanyWeek, Use, UseRow } from "@/core/usage";
import type { Tx } from "./index";
import { companyProfiles } from "./schema";

/**
 * One page view by a member, today (UK date). A view after 30 minutes away starts a new session.
 * `site` marks views in the site app (/m).
 */
export async function recordActivity(tx: Tx, orgId: string, memberId: string, day: string, site: boolean, now = new Date()): Promise<void> {
  await tx.execute(sql`
    insert into member_activity (org_id, member_id, day, views, sessions, site_views, first_at, last_at)
    values (${orgId}::uuid, ${memberId}::uuid, ${day}::date, 1, 1, ${site ? 1 : 0}, ${now.toISOString()}::timestamptz, ${now.toISOString()}::timestamptz)
    on conflict (org_id, member_id, day) do update set
      views = least(member_activity.views + 1, 1000000),
      site_views = least(member_activity.site_views + excluded.site_views, least(member_activity.views + 1, 1000000)),
      sessions = least(member_activity.sessions + case when member_activity.last_at < excluded.last_at - interval '30 minutes' then 1 else 0 end, 100000),
      last_at = greatest(member_activity.last_at, excluded.last_at)`);
}

export type CompanyStats = {
  id: string;
  name: string;
  createdAt: Date;
  plan: Plan;
  comped: boolean;
  trialEndsAt: Date | null;
  subscriptionStatus: string | null;
  cancelAtPeriodEnd: boolean;
  mrrPence: number;
  onlinePayments: boolean;
  deletedAt: Date | null;
  users: number;
  active7d: number;
  active30d: number;
  lastActiveAt: Date | null;
  views30d: number;
  siteViews30d: number;
  quotesSent30d: number;
  quotesSentTotal: number;
  projects: number;
  leads30d: number;
  paidOnline30dPence: number;
  paid30dPence: number;
};

const date = (v: string | Date | null) => (v ? new Date(v) : null);

/** Every company: plan, what it pays, and how much it's used. `today` is the UK date. */
export async function companyStats(tx: Tx, today: string): Promise<CompanyStats[]> {
  const rows = await tx.execute<Record<string, string | number | boolean | null>>(sql`select * from app_platform_company_stats(${today}::date)`);
  return rows.map((r) => ({
    id: String(r.id),
    name: String(r.name),
    createdAt: new Date(String(r.created_at)),
    plan: r.plan as Plan,
    comped: r.comped === true,
    trialEndsAt: date(r.trial_ends_at as string | null),
    subscriptionStatus: (r.subscription_status as string | null) ?? null,
    cancelAtPeriodEnd: r.cancel_at_period_end === true,
    mrrPence: Number(r.mrr_pence),
    onlinePayments: r.online_payments === true,
    deletedAt: date(r.deleted_at as string | null),
    users: Number(r.users),
    active7d: Number(r.active_7d),
    active30d: Number(r.active_30d),
    lastActiveAt: date(r.last_active_at as string | null),
    views30d: Number(r.views_30d),
    siteViews30d: Number(r.site_views_30d),
    quotesSent30d: Number(r.quotes_sent_30d),
    quotesSentTotal: Number(r.quotes_sent_total),
    projects: Number(r.projects),
    leads30d: Number(r.leads_30d),
    paidOnline30dPence: Number(r.paid_online_30d_pence),
    paid30dPence: Number(r.paid_30d_pence),
  }));
}

export type DailyActivity = { day: string; activeUsers: number; activeCompanies: number; views: number; sessions: number; siteViews: number; wau: number; mau: number };

/** Per UK day from `from` to `to` (inclusive, at most 400 days). */
export async function dailyActivity(tx: Tx, from: string, to: string): Promise<DailyActivity[]> {
  const rows = await tx.execute<{ day: string; active_users: number; active_companies: number; views: number; sessions: number; site_views: number; wau: number; mau: number }>(
    sql`select day::text as day, active_users, active_companies, views, sessions, site_views, wau, mau from app_platform_daily_activity(${from}::date, ${to}::date)`,
  );
  return rows.map((r) => ({ day: r.day, activeUsers: r.active_users, activeCompanies: r.active_companies, views: r.views, sessions: r.sessions, siteViews: r.site_views, wau: r.wau, mau: r.mau }));
}

export type SubscriptionEvent = { orgId: string; at: Date; plan: Plan; status: string; before: number; after: number };

/** Changes to what companies pay us, since a moment, oldest first. */
export async function subscriptionEventsSince(tx: Tx, since: Date): Promise<SubscriptionEvent[]> {
  const rows = await tx.execute<{ org_id: string; at: string; plan: Plan; status: string; mrr_before_pence: number; mrr_after_pence: number }>(
    sql`select * from app_platform_subscription_events(${since.toISOString()}::timestamptz)`,
  );
  return rows.map((r) => ({ orgId: r.org_id, at: new Date(r.at), plan: r.plan, status: r.status, before: r.mrr_before_pence, after: r.mrr_after_pence }));
}

/** New logins (team members) per UK day since a date. */
export async function userSignups(tx: Tx, from: string): Promise<{ day: string; users: number }[]> {
  const rows = await tx.execute<{ day: string; users: number }>(sql`select day::text as day, users from app_platform_user_signups(${from}::date)`);
  return rows.map((r) => ({ day: r.day, users: r.users }));
}

/** A page view in one area of the app (see `memberAreaActivity`). `hour` is the UK hour, 0 to 23. */
export async function recordArea(tx: Tx, orgId: string, memberId: string, day: string, v: { area: Area; phone: boolean; locked: boolean; hour: number }): Promise<void> {
  await tx.execute(sql`
    insert into member_area_activity (org_id, member_id, day, area, views, phone_views, locked_views, hours)
    values (${orgId}::uuid, ${memberId}::uuid, ${day}::date, ${v.area}, 1, ${v.phone ? 1 : 0}, ${v.locked ? 1 : 0}, ${1 << v.hour})
    on conflict (org_id, member_id, day, area) do update set
      views = least(member_area_activity.views + 1, 1000000),
      phone_views = least(member_area_activity.phone_views + excluded.phone_views, least(member_area_activity.views + 1, 1000000)),
      locked_views = least(member_area_activity.locked_views + excluded.locked_views, least(member_area_activity.views + 1, 1000000)),
      hours = member_area_activity.hours | excluded.hours`);
}

export async function hasProfile(tx: Tx, orgId: string): Promise<boolean> {
  return (await tx.execute(sql`select 1 from company_profiles where org_id = ${orgId}::uuid`)).length > 0;
}

/** The company's answers (none at all: they skipped it). */
export async function saveProfile(tx: Tx, orgId: string, p: CompanyProfile): Promise<void> {
  const v = { trade: p.trade ?? null, size: p.size ?? null, before: p.before ?? null, heard: p.heard ?? null };
  await tx.insert(companyProfiles).values({ orgId, ...v }).onConflictDoUpdate({ target: companyProfiles.orgId, set: v });
}

// ── Reads for the owner admin (migration 0033) ───────────────────────────────

export async function featureUse(tx: Tx, today: string): Promise<UseRow[]> {
  const rows = await tx.execute<{ org_id: string; use: Use; total: number; last_30: number; first_at: string; last_at: string }>(sql`select * from app_platform_feature_use(${today}::date)`);
  return rows.map((r) => ({ orgId: r.org_id, use: r.use, total: r.total, last30: r.last_30, firstAt: new Date(r.first_at), lastAt: new Date(r.last_at) }));
}

export type CompanySetup = { orgId: string; details: boolean; logo: boolean; bank: boolean; sampleData: string | null; toured: number; profile: CompanyProfile };
export async function companySetup(tx: Tx): Promise<CompanySetup[]> {
  const rows = await tx.execute<{ org_id: string; details: boolean; logo: boolean; bank: boolean; sample_data: string | null; toured: number } & Record<"trade" | "size" | "before" | "heard", string | null>>(sql`select * from app_platform_setup()`);
  return rows.map((r) => ({
    orgId: r.org_id, details: r.details, logo: r.logo, bank: r.bank, sampleData: r.sample_data, toured: r.toured,
    profile: { trade: r.trade ?? undefined, size: r.size ?? undefined, before: r.before ?? undefined, heard: r.heard ?? undefined },
  }));
}

export async function companyWeeks(tx: Tx): Promise<CompanyWeek[]> {
  const rows = await tx.execute<{ org_id: string; week: number; people: number }>(sql`select * from app_platform_company_weeks()`);
  return rows.map((r) => ({ orgId: r.org_id, week: r.week, people: r.people }));
}

export async function companyDays(tx: Tx, orgId: string, from: string): Promise<{ day: string; people: number; views: number; sessions: number }[]> {
  return [...(await tx.execute<{ day: string; people: number; views: number; sessions: number }>(sql`select day::text as day, people, views, sessions from app_platform_company_days(${orgId}::uuid, ${from}::date)`))];
}

export type AreaUse = { orgId: string; area: Area; people: number; views: number; phoneViews: number; lockedViews: number };
export async function areaUse(tx: Tx, from: string): Promise<AreaUse[]> {
  const rows = await tx.execute<{ org_id: string; area: Area; people: number; views: string; phone_views: string; locked_views: string }>(sql`select * from app_platform_area_use(${from}::date)`);
  return rows.map((r) => ({ orgId: r.org_id, area: r.area, people: r.people, views: Number(r.views), phoneViews: Number(r.phone_views), lockedViews: Number(r.locked_views) }));
}

export async function activeHours(tx: Tx, from: string): Promise<{ weekday: number; hour: number; people: number }[]> {
  return [...(await tx.execute<{ weekday: number; hour: number; people: number }>(sql`select * from app_platform_hours(${from}::date)`))];
}

export type Person = { orgId: string; id: string; name: string; email: string | null; role: Role; active: boolean; joinedAt: Date; lastAt: Date | null; days30: number | null; views30: number | null; sessions30: number | null; topArea: Area | null };
/** Without `detail`: Admins only, as contacts, with no usage (see server/usage-detail.ts). */
export async function people(tx: Tx, today: string, detail: boolean, orgId: string | null = null): Promise<Person[]> {
  const rows = await tx.execute<{ org_id: string; member_id: string; name: string; email: string | null; role: Role; active: boolean; joined_at: string; last_at: string | null; days_30: number | null; views_30: number | null; sessions_30: number | null; top_area: Area | null }>(
    sql`select * from app_platform_people(${today}::date, ${orgId}::uuid, ${detail}::boolean)`,
  );
  return rows.map((r) => ({ orgId: r.org_id, id: r.member_id, name: r.name, email: r.email, role: r.role, active: r.active, joinedAt: new Date(r.joined_at), lastAt: date(r.last_at), days30: r.days_30, views30: r.views_30, sessions30: r.sessions_30, topArea: r.top_area }));
}

/** Each company's others that have one of the same people in them. */
export async function sharedPeople(tx: Tx): Promise<Map<string, string[]>> {
  const out = new Map<string, string[]>();
  for (const r of await tx.execute<{ org_id: string; other_org_id: string }>(sql`select * from app_platform_shared_people()`)) out.set(r.org_id, [...(out.get(r.org_id) ?? []), r.other_org_id]);
  return out;
}
