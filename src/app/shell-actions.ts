"use server";

import { getActionSession, getSession, withSession } from "@/auth/session";
import { id } from "@/core/schemas";
import { listNotifications, markRead } from "@/db/notifications";
import { search, type SearchHit } from "@/db/search";
import { recordActivity, recordArea } from "@/db/platform";
import { ukToday } from "@/core/payment-plan";
import { areaFeature, isArea } from "@/core/usage";
import { hasFeature } from "@/server/plan";

/** What the bell and the ⌘K search ask for. Used in the office app and the site app alike. */

export type BellItem = { id: string; kind: string; title: string; body: string | null; href: string; read: boolean; at: string };

export async function bellAction(): Promise<{ items: BellItem[]; unread: number }> {
  const s = await getActionSession("read");
  const { items, unread } = await withSession(s, (tx) => listNotifications(tx, s.orgId, s.memberId));
  return {
    unread,
    items: items.map((n) => ({ id: n.id, kind: n.kind, title: n.title, body: n.body, href: n.href, read: n.readAt !== null, at: n.createdAt.toISOString() })),
  };
}

/** Mark one notification read, or all of mine with no id. */
export async function markReadAction(notificationId?: string): Promise<void> {
  if (notificationId !== undefined && !id.safeParse(notificationId).success) return;
  const s = await getActionSession("read");
  await withSession(s, (tx) => markRead(tx, s.orgId, s.memberId, notificationId ?? null));
}

export async function searchAction(q: string): Promise<SearchHit[]> {
  if (typeof q !== "string") return [];
  const s = await getActionSession("read");
  return withSession(s, (tx) => search(tx, s.orgId, s.role, q));
}

const ukHour = (d: Date) => Number(new Intl.DateTimeFormat("en-GB", { timeZone: "Europe/London", hour: "2-digit", hourCycle: "h23" }).format(d));

/**
 * A page view, for the platform team's usage numbers. Never fails the page.
 */
export async function activityAction(site: boolean, area?: string | null, phone?: boolean): Promise<void> {
  try {
    const s = await getSession();
    // Our own support looking round isn't the company using the app.
    if (s.support) return;
    const detail = isArea(area) ? area : null;
    const feature = detail && areaFeature(detail);
    const locked = Boolean(feature) && !(await hasFeature(feature!));
    await withSession(s, async (tx) => {
      const now = new Date();
      await recordActivity(tx, s.orgId, s.memberId, ukToday(now), site === true, now);
      if (detail) await recordArea(tx, s.orgId, s.memberId, ukToday(now), { area: detail, phone: phone === true, locked, hour: ukHour(now) });
    });
  } catch {
    // Signed out, or the database is busy: usage numbers can miss a view.
  }
}
