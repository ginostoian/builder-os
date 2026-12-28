/** The Leads page's sums: how each download, and each page that sends people to it, is doing. */
export type LeadLike = {
  email: string;
  optedInAt: Date | null;
  unsubscribedAt: Date | null;
  requests: { magnet: string; source: string | null; at: Date; openedAt: Date | null }[];
};
export type Tally = { key: string; views: number; asked: number; opened: number; tips: number; joined: number; paying: number };

/** `joined` is each member's email with when they first joined. Counts people, not requests. `from` is a UK date. */
export function summarise(
  leads: LeadLike[],
  views: { magnet: string; source: string; views: number }[],
  joined: Map<string, { at: Date; paying: boolean }>,
  from: string,
): { byMagnet: Tally[]; bySource: Tally[] } {
  const start = new Date(`${from}T00:00:00Z`);
  const group = (key: (x: { magnet: string; source: string | null }) => string) => {
    const out = new Map<string, Tally>();
    const row = (k: string) => {
      const r = out.get(k) ?? { key: k, views: 0, asked: 0, opened: 0, tips: 0, joined: 0, paying: 0 };
      out.set(k, r);
      return r;
    };
    for (const v of views) row(key(v)).views += v.views;
    for (const l of leads) {
      const mine = l.requests.filter((r) => r.at >= start);
      const j = joined.get(l.email);
      for (const k of new Set(mine.map(key))) {
        const rs = mine.filter((r) => key(r) === k);
        const r = row(k);
        r.asked++;
        if (rs.some((x) => x.openedAt)) r.opened++;
        if (l.optedInAt && !l.unsubscribedAt) r.tips++;
        if (j && rs.some((x) => x.at <= j.at)) {
          r.joined++;
          if (j.paying) r.paying++;
        }
      }
    }
    return [...out.values()].sort((a, b) => b.asked - a.asked || b.views - a.views);
  };
  return { byMagnet: group((x) => x.magnet), bySource: group((x) => x.source ?? "") };
}
