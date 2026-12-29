/** Website downloads: consent, the follow-up emails, and that no company can see our list. */
import { randomBytes } from "node:crypto";
import { sql } from "drizzle-orm";
import { afterAll, beforeAll, expect, it } from "vitest";
import { randomUUID } from "node:crypto";
import { appUrl } from "@/test/db-urls";
import { closeDb, withPlatform, withTenant } from "./index";
import { allLeads, claimFollowUps, confirmRequest, countView, endSeries, findRequest, forgetOldLeads, retryFollowUp, saveRequest, stopEmails, viewTotals, type NewRequest } from "./magnets";

const t = () => randomBytes(24).toString("base64url");
const DAY = 86_400_000;
const T0 = new Date("2031-03-01T09:00:00Z");
const at = (days: number) => new Date(T0.getTime() + days * DAY);

beforeAll(() => {
  process.env.DATABASE_URL = appUrl();
});
afterAll(async () => {
  await withPlatform((tx) => tx.execute(sql`delete from marketing_leads where email like '%@magnet.test'`));
  await closeDb();
});

async function ask(o: Partial<NewRequest> = {}) {
  const r: NewRequest = { email: `${randomUUID()}@magnet.test`, magnet: "pricing-guide", tips: true, leadToken: t(), requestToken: t(), ...o };
  const { unsubscribeToken } = await withPlatform((tx) => saveRequest(tx, r));
  return { ...r, unsubscribeToken };
}
const lead = async (email: string) => (await withPlatform(allLeads)).find((l) => l.email === email)!;
const mine = async (email: string, now: Date) => (await withPlatform((tx) => claimFollowUps(tx, now, 1_000))).filter((d) => d.email === email);

it("emails only start once they've ticked the box and opened the link", async () => {
  const no = await ask({ tips: false });
  await withPlatform((tx) => confirmRequest(tx, no.requestToken, T0));
  expect(await lead(no.email)).toMatchObject({ confirmedAt: T0, optedInAt: null, nextEmailAt: null });
  const yes = await ask();
  expect(await lead(yes.email)).toMatchObject({ confirmedAt: null, optedInAt: null, nextEmailAt: null });
  await withPlatform((tx) => confirmRequest(tx, yes.requestToken, T0));
  await withPlatform((tx) => confirmRequest(tx, yes.requestToken, at(1)));
  expect(await lead(yes.email)).toMatchObject({ confirmedAt: T0, optedInAt: T0, series: "pricing-guide", step: 0, nextEmailAt: at(2) });
});

it("sends each of the four once, in order, then stops", async () => {
  const r = await ask();
  await withPlatform((tx) => confirmRequest(tx, r.requestToken, T0));
  expect(await mine(r.email, at(1))).toEqual([]);
  const steps = [];
  for (const day of [2, 5, 9, 14, 30]) {
    steps.push((await mine(r.email, at(day))).map((d) => d.step));
    expect(await mine(r.email, at(day))).toEqual([]);
  }
  expect(steps).toEqual([[0], [1], [2], [3], []]);
});

it("unsubscribing stops everything, and only the person can start it again", async () => {
  const r = await ask();
  await withPlatform((tx) => confirmRequest(tx, r.requestToken, T0));
  const [due] = await mine(r.email, at(2));
  expect(await withPlatform((tx) => stopEmails(tx, r.unsubscribeToken, at(2)))).toBe(r.email);
  await withPlatform((tx) => retryFollowUp(tx, due!, at(2)));
  expect((await lead(r.email)).nextEmailAt).toBeNull();
  // Somebody typing their address again doesn't put them back; opening the emailed link does.
  const again = await ask({ email: r.email, magnet: "get-paid-pack" });
  expect(again.unsubscribeToken).toBe(r.unsubscribeToken);
  expect((await lead(r.email)).unsubscribedAt).not.toBeNull();
  await withPlatform((tx) => confirmRequest(tx, again.requestToken, at(3)));
  expect(await lead(r.email)).toMatchObject({ unsubscribedAt: null, optedInAt: at(3), series: "get-paid-pack", nextEmailAt: at(5) });
  expect(await withPlatform((tx) => stopEmails(tx, t()))).toBeNull();
  // The database itself refuses to line up an email without consent.
  await expect(withPlatform((tx) => tx.execute(sql`update marketing_leads set opted_in_at = null where email = ${r.email}`))).rejects.toThrow();
});

it("a second download doesn't start a second series on top", async () => {
  const r = await ask();
  await withPlatform((tx) => confirmRequest(tx, r.requestToken, T0));
  const two = await ask({ email: r.email, magnet: "first-call-guide" });
  await withPlatform((tx) => confirmRequest(tx, two.requestToken, at(1)));
  expect(await lead(r.email)).toMatchObject({ series: "pricing-guide", nextEmailAt: at(2) });
  await withPlatform(async (tx) => endSeries(tx, (await allLeads(tx)).find((l) => l.email === r.email)!.id));
  expect((await lead(r.email)).nextEmailAt).toBeNull();
});

it("keeps their answers for the report, and forgets old ones", async () => {
  const r = await ask({ magnet: "profit-leak-check", tips: false, answers: { jobs: 12 } as never });
  expect(await withPlatform((tx) => findRequest(tx, r.requestToken))).toMatchObject({ magnet: "profit-leak-check", answers: { jobs: 12 } });
  expect(await withPlatform((tx) => findRequest(tx, "nope"))).toBeNull();
  const kept = await ask({ magnet: "profit-leak-check", answers: { jobs: 9 } as never });
  await withPlatform((tx) => confirmRequest(tx, kept.requestToken));
  await withPlatform((tx) => forgetOldLeads(tx, new Date(Date.now() + 400 * DAY)));
  expect(await withPlatform((tx) => findRequest(tx, r.requestToken))).toBeNull();
  expect((await withPlatform((tx) => findRequest(tx, kept.requestToken)))!.answers).toBeNull();
});

it("counts views by page, and no company can see any of it", async () => {
  const day = "2031-03-01";
  const source = `blog/${randomUUID()}`;
  for (let i = 0; i < 3; i++) await withPlatform((tx) => countView(tx, "pricing-guide", source, day));
  expect((await withPlatform((tx) => viewTotals(tx, day))).find((v) => v.source === source)).toEqual({ magnet: "pricing-guide", source, views: 3 });
  const r = await ask();
  const inside = await withTenant(randomUUID(), async (tx) => ({ leads: await allLeads(tx), views: await viewTotals(tx, day), found: await findRequest(tx, r.requestToken) }));
  expect(inside).toEqual({ leads: [], views: [], found: null });
  await withPlatform((tx) => tx.execute(sql`delete from marketing_views where day >= ${day}`));
});
