/**
 * People who asked for something on our website, and the emails that follow. Ours, not any company's: use
 * with `withPlatform`, because row-level security hides these tables inside a company.
 */
import "server-only";
import { and, eq, isNull, lt, sql } from "drizzle-orm";
import { SERIES, isMagnet, type MagnetId } from "@/core/magnets/magnets";
import type { ProfitCheckInput } from "@/core/magnets/profit-check";
import type { Tx } from "./index";
import { marketingLeads, marketingRequests, marketingViews } from "./schema";

const DAY = 86_400_000;
const TOKEN = /^[A-Za-z0-9_-]{20,64}$/;

export type NewRequest = { email: string; firstName?: string; magnet: MagnetId; tips: boolean; source?: string; answers?: ProfitCheckInput; leadToken: string; requestToken: string };

/** Save a request. Ticking the box is only remembered here; it counts once they open the link we email. */
export async function saveRequest(tx: Tx, r: NewRequest): Promise<{ unsubscribeToken: string }> {
  const [lead] = await tx
    .insert(marketingLeads)
    .values({ email: r.email, firstName: r.firstName || null, token: r.leadToken })
    .onConflictDoUpdate({ target: marketingLeads.email, set: { updatedAt: new Date() } })
    .returning({ id: marketingLeads.id, token: marketingLeads.token });
  await tx.insert(marketingRequests).values({ leadId: lead!.id, magnet: r.magnet, token: r.requestToken, tips: r.tips, source: r.source ?? null, answers: r.answers ?? null });
  return { unsubscribeToken: lead!.token };
}

export type OpenRequest = { magnet: MagnetId; answers: unknown; firstName: string | null; createdAt: Date };

export async function findRequest(tx: Tx, token: string): Promise<OpenRequest | null> {
  if (!TOKEN.test(token)) return null;
  const [row] = await tx
    .select({ magnet: marketingRequests.magnet, answers: marketingRequests.answers, firstName: marketingLeads.firstName, createdAt: marketingRequests.createdAt })
    .from(marketingRequests)
    .innerJoin(marketingLeads, eq(marketingLeads.id, marketingRequests.leadId))
    .where(eq(marketingRequests.token, token));
  return row && isMagnet(row.magnet) ? { ...row, magnet: row.magnet } : null;
}

/**
 * They opened the link, so the address is theirs. The first time, that also starts the follow-up emails if
 * they ticked the box (and are not already part-way through another series).
 */
export async function confirmRequest(tx: Tx, token: string, now = new Date()): Promise<void> {
  if (!TOKEN.test(token)) return;
  const [req] = await tx
    .update(marketingRequests)
    .set({ openedAt: now })
    .where(and(eq(marketingRequests.token, token), isNull(marketingRequests.openedAt)))
    .returning({ leadId: marketingRequests.leadId, magnet: marketingRequests.magnet, tips: marketingRequests.tips });
  if (!req) return;
  const [lead] = await tx.select().from(marketingLeads).where(eq(marketingLeads.id, req.leadId)).for("update");
  if (!lead) return;
  const first = req.tips && isMagnet(req.magnet) && !lead.nextEmailAt ? SERIES[req.magnet][0] : undefined;
  await tx
    .update(marketingLeads)
    .set({
      confirmedAt: lead.confirmedAt ?? now,
      ...(req.tips ? { optedInAt: lead.unsubscribedAt ? now : (lead.optedInAt ?? now), unsubscribedAt: null } : {}),
      ...(first ? { series: req.magnet, step: 0, nextEmailAt: new Date(now.getTime() + first.afterDays * DAY) } : {}),
      updatedAt: now,
    })
    .where(eq(marketingLeads.id, lead.id));
}

/** Off the list. Their address, or null if the link wasn't one of ours. */
export async function stopEmails(tx: Tx, token: string, now = new Date()): Promise<string | null> {
  if (!TOKEN.test(token)) return null;
  const rows = await tx
    .update(marketingLeads)
    .set({ unsubscribedAt: now, nextEmailAt: null, updatedAt: now })
    .where(eq(marketingLeads.token, token))
    .returning({ email: marketingLeads.email });
  return rows[0]?.email ?? null;
}

export type DueFollowUp = { leadId: string; email: string; firstName: string | null; token: string; series: MagnetId; step: number };

/** Take the emails due now, moving each person on to their next one first, so nothing is sent twice. */
export async function claimFollowUps(tx: Tx, now: Date, limit = 200): Promise<DueFollowUp[]> {
  const due = await tx
    .select()
    .from(marketingLeads)
    .where(sql`${marketingLeads.nextEmailAt} <= ${now.toISOString()}::timestamptz`)
    .orderBy(marketingLeads.nextEmailAt)
    .limit(limit)
    .for("update", { skipLocked: true });
  const out: DueFollowUp[] = [];
  for (const l of due) {
    const series = isMagnet(l.series) ? SERIES[l.series] : [];
    const next = series[l.step + 1];
    await tx
      .update(marketingLeads)
      .set({ step: l.step + 1, nextEmailAt: next ? new Date(now.getTime() + next.afterDays * DAY) : null })
      .where(eq(marketingLeads.id, l.id));
    if (series[l.step]) out.push({ leadId: l.id, email: l.email, firstName: l.firstName, token: l.token, series: l.series as MagnetId, step: l.step });
  }
  return out;
}

/** The email service was down: put this one back for tomorrow, unless they've unsubscribed since. */
export async function retryFollowUp(tx: Tx, d: DueFollowUp, now: Date) {
  await tx
    .update(marketingLeads)
    .set({ step: d.step, nextEmailAt: new Date(now.getTime() + DAY - 3_600_000) })
    .where(and(eq(marketingLeads.id, d.leadId), isNull(marketingLeads.unsubscribedAt)));
}

/** They've joined Builder OS, so the emails about trying it stop. */
export async function endSeries(tx: Tx, leadId: string) {
  await tx.update(marketingLeads).set({ nextEmailAt: null }).where(eq(marketingLeads.id, leadId));
}

/**
 * What we promise in the privacy policy: people who never joined the list are forgotten a year after they
 * last asked for something, and the figures typed into the profit check after a year for everyone.
 */
export async function forgetOldLeads(tx: Tx, now: Date): Promise<number> {
  const yearAgo = new Date(now.getTime() - 365 * DAY);
  await tx.update(marketingRequests).set({ answers: null }).where(and(lt(marketingRequests.createdAt, yearAgo), sql`${marketingRequests.answers} is not null`));
  const gone = await tx
    .delete(marketingLeads)
    .where(and(lt(marketingLeads.updatedAt, yearAgo), isNull(marketingLeads.optedInAt)))
    .returning({ id: marketingLeads.id });
  return gone.length;
}

export async function countView(tx: Tx, magnet: MagnetId, source: string, day: string) {
  await tx
    .insert(marketingViews)
    .values({ day, magnet, source, views: 1 })
    .onConflictDoUpdate({ target: [marketingViews.day, marketingViews.magnet, marketingViews.source], set: { views: sql`least(${marketingViews.views} + 1, 100000000)` } });
}

// ── The owner admin ──────────────────────────────────────────────────────────

export type LeadRow = {
  id: string;
  email: string;
  firstName: string | null;
  createdAt: Date;
  confirmedAt: Date | null;
  optedInAt: Date | null;
  unsubscribedAt: Date | null;
  series: string | null;
  step: number;
  nextEmailAt: Date | null;
  requests: { magnet: string; source: string | null; at: Date; openedAt: Date | null }[];
};

export async function allLeads(tx: Tx): Promise<LeadRow[]> {
  const leads = await tx.select().from(marketingLeads).orderBy(sql`${marketingLeads.updatedAt} desc`).limit(5_000);
  const requests = await tx.select({ leadId: marketingRequests.leadId, magnet: marketingRequests.magnet, source: marketingRequests.source, at: marketingRequests.createdAt, openedAt: marketingRequests.openedAt }).from(marketingRequests).orderBy(marketingRequests.createdAt).limit(20_000);
  const by = new Map<string, LeadRow["requests"]>();
  for (const { leadId, ...r } of requests) by.set(leadId, [...(by.get(leadId) ?? []), r]);
  return leads.map((l) => ({ id: l.id, email: l.email, firstName: l.firstName, createdAt: l.createdAt, confirmedAt: l.confirmedAt, optedInAt: l.optedInAt, unsubscribedAt: l.unsubscribedAt, series: l.series, step: l.step, nextEmailAt: l.nextEmailAt, requests: by.get(l.id) ?? [] }));
}

export async function viewTotals(tx: Tx, from: string): Promise<{ magnet: string; source: string; views: number }[]> {
  return tx
    .select({ magnet: marketingViews.magnet, source: marketingViews.source, views: sql<number>`sum(${marketingViews.views})::int` })
    .from(marketingViews)
    .where(sql`${marketingViews.day} >= ${from}`)
    .groupBy(marketingViews.magnet, marketingViews.source);
}

/** Someone asked to be forgotten. Their address, so our email service can forget it too. */
export async function deleteLead(tx: Tx, id: string): Promise<string | null> {
  const [row] = await tx.delete(marketingLeads).where(eq(marketingLeads.id, id)).returning({ email: marketingLeads.email });
  return row?.email ?? null;
}
