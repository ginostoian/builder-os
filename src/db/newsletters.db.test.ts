/** The newsletter from draft to sent, against a stand-in Resend: right people, never twice, never by accident. */
import { randomBytes, randomUUID } from "node:crypto";
import { sql } from "drizzle-orm";
import { afterAll, beforeAll, beforeEach, expect, it, vi } from "vitest";
import type { Newsletter } from "@/core/newsletter";
import { cancelNewsletter, forgetContact, sendNewsletter, settleNewsletter, syncList } from "@/server/newsletter";
import { appUrl } from "@/test/db-urls";
import { fakeResend } from "@/test/fake-resend";
import { closeDb, withPlatform, withTenant } from "./index";
import { allLeads, confirmRequest, saveRequest } from "./magnets";
import { createNewsletter, deleteNewsletter, getNewsletter, listNewsletters, saveNewsletter } from "./newsletters";

let r = fakeResend();
const t = () => randomBytes(24).toString("base64url");
const content: Newsletter = {
  subject: "January tips",
  preview: "",
  buttonLabel: "",
  buttonUrl: "",
  doc: { v: 1, content: [{ type: "paragraph", content: [{ type: "text", text: "Hello" }] }] },
};
const clear = () =>
  withPlatform(async (tx) => {
    await tx.execute(sql`delete from marketing_leads`);
    await tx.execute(sql`delete from newsletters`);
  });

beforeAll(() => {
  process.env.DATABASE_URL = appUrl();
  vi.stubEnv("MARKETING_EMAIL_FROM", "Builder OS <hello@news.test.co>");
  vi.stubEnv("MARKETING_RESEND_API_KEY", "re_test");
  // No waiting between calls to a stand-in.
  const wait = globalThis.setTimeout;
  vi.stubGlobal("setTimeout", (fn: () => void, ms?: number) => wait(fn, ms && ms < 5_000 ? 0 : ms));
});
beforeEach(async () => {
  r = fakeResend();
  vi.stubGlobal("fetch", r.fetcher);
  await clear();
});
afterAll(async () => {
  await clear();
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
  await closeDb();
});

async function join(o: { tips?: boolean; opened?: boolean } = {}) {
  const email = `${randomUUID()}@news.test`;
  const requestToken = t();
  await withPlatform((tx) => saveRequest(tx, { email, firstName: "Jo", magnet: "newsletter", tips: o.tips ?? true, leadToken: t(), requestToken }));
  if (o.opened ?? true) await withPlatform((tx) => confirmRequest(tx, requestToken));
  return email;
}
const write = () => withPlatform((tx) => createNewsletter(tx, content));
const get = async (id: string) => (await withPlatform((tx) => getNewsletter(tx, id)))!;
const send = (id: string, at: Date | null = null, revision = 1) => sendNewsletter(id, revision, at);

it("goes to people who asked for tips and proved their address, and nobody else", async () => {
  const yes = await join();
  await join({ tips: false });
  await join({ opened: false });
  const id = await write();
  expect(await send(id)).toEqual({ ok: true });
  expect(r.state.broadcasts).toMatchObject([{ status: "sent", sentTo: [yes], from: '"Builder OS" <hello@news.test.co>' }]);
  expect(await get(id)).toMatchObject({ status: "sent", recipients: 1, scheduledFor: null });
});

it("takes people off both sides, whichever side they unsubscribed on", async () => {
  const [a, b] = [await join(), await join()];
  expect(await syncList(10_000)).toMatchObject({ done: true, count: 2 });
  r.state.contacts.find((c) => c.email === a)!.unsubscribed = true;
  r.state.contacts.push({ id: "x", email: "stranger@x.test", unsubscribed: false, segments: [r.state.segments[0]!.id] });
  expect(await syncList(10_000)).toMatchObject({ done: true, count: 1, unsubscribed: 1 });
  expect(r.state.contacts.map((c) => c.email)).toEqual([b]);
  expect((await withPlatform(allLeads)).find((l) => l.email === a)).toMatchObject({ unsubscribedAt: expect.any(Date), nextEmailAt: null });
  await forgetContact(b);
  expect(r.state.contacts).toEqual([]);
});

it("copes with people Resend already has, won't take, or lists over several pages", async () => {
  const known = await join();
  const bad = await join();
  for (let i = 0; i < 120; i++) await join();
  r.state.contacts.push({ id: "old", email: known, unsubscribed: false, segments: ["another"] });
  r.state.refuse.add(bad);
  expect(await syncList(30_000)).toMatchObject({ done: true, count: 121 });
}, 30_000);

it("stops when its time is up, and carries on next time", async () => {
  await join();
  expect(await syncList(-1)).toMatchObject({ done: false, left: 1 });
  expect(r.state.broadcasts).toEqual([]);
  expect(await syncList(10_000)).toMatchObject({ done: true, count: 1 });
});

it("only goes once, however many times send is pressed", async () => {
  await join();
  const id = await write();
  const results = await Promise.all([send(id), send(id), send(id)]);
  expect(results.filter((x) => x.ok)).toHaveLength(1);
  expect(await send(id)).toMatchObject({ ok: false });
  expect(r.state.broadcasts).toHaveLength(1);
});

it("won't send words that were changed in another tab", async () => {
  await join();
  const id = await write();
  expect(await withPlatform((tx) => saveNewsletter(tx, id, 1, { ...content, subject: "New" }))).toBe(2);
  expect(await withPlatform((tx) => saveNewsletter(tx, id, 1, content))).toBeNull();
  expect(await send(id, null, 1)).toMatchObject({ ok: false });
  expect(r.state.broadcasts).toEqual([]);
});

it("a refusal leaves a draft, and trying again uses the same one", async () => {
  await join();
  const id = await write();
  r.state.fail = { match: /POST .*\/send/, status: 500 };
  expect(await send(id)).toMatchObject({ ok: false });
  expect(await get(id)).toMatchObject({ status: "draft", broadcastId: r.state.broadcasts[0]!.id });
  expect(await send(id)).toEqual({ ok: true });
  expect(r.state.broadcasts).toHaveLength(1);
});

it("a lost reply isn't sent twice", async () => {
  await join();
  const id = await write();
  r.state.fail = { match: /POST .*\/send/, status: 0 };
  expect(await send(id)).toEqual({ ok: true });
  expect(await get(id)).toMatchObject({ status: "sent" });
  expect(r.state.calls.filter((c) => c.endsWith("/send"))).toHaveLength(1);
});

it("one left half sent is settled by asking, never by sending", async () => {
  await join();
  const stuck = async (broadcast: string | null) => {
    const id = await write();
    await withPlatform((tx) => tx.execute(sql`update newsletters set status='sending', sending_at=now() - interval '6 minutes', broadcast_id=${broadcast} where id=${id}`));
    return id;
  };
  const went = await write();
  await send(went);
  const a = await stuck((await get(went)).broadcastId);
  const b = await stuck(null);
  expect(await settleNewsletter(a, new Date(Date.now() - 300_000))).toMatchObject({ ok: false });
  await settleNewsletter(a);
  await settleNewsletter(b);
  expect([(await get(a)).status, (await get(b)).status]).toEqual(["sent", "draft"]);
  expect(r.state.broadcasts).toHaveLength(1);
});

it("can be scheduled, called off, changed and sent", async () => {
  await join();
  const id = await write();
  const at = new Date(Date.now() + 86_400_000);
  expect(await send(id, at)).toEqual({ ok: true });
  expect(await get(id)).toMatchObject({ status: "scheduled", scheduledFor: at, sentAt: null });
  expect(await withPlatform((tx) => saveNewsletter(tx, id, 1, content))).toBeNull();
  expect(await withPlatform((tx) => deleteNewsletter(tx, id))).toBeNull();
  expect(await cancelNewsletter(id)).toEqual({ ok: true });
  expect(await withPlatform((tx) => saveNewsletter(tx, id, 1, { ...content, subject: "Better" }))).toBe(2);
  expect(await send(id, null, 2)).toEqual({ ok: true });
  expect(r.state.broadcasts).toMatchObject([{ subject: "Better", status: "sent" }]);
});

it("says so when it's too late to call off", async () => {
  await join();
  const id = await write();
  await send(id, new Date(Date.now() + 86_400_000));
  r.state.broadcasts[0]!.status = "queued";
  expect(await cancelNewsletter(id)).toMatchObject({ ok: false });
  expect((await get(id)).status).toBe("scheduled");
});

it("does nothing with an empty list, a refused key or on a preview site", async () => {
  const id = await write();
  expect(await send(id)).toMatchObject({ ok: false, message: expect.stringContaining("Nobody") });
  await join();
  r.state.fail = { match: /segments/, status: 401 };
  expect(await send(id)).toMatchObject({ ok: false, message: expect.stringContaining("Full access") });
  vi.stubEnv("VERCEL_ENV", "preview");
  r.state.calls = [];
  expect(await send(id)).toMatchObject({ ok: false });
  expect(await syncList(1_000)).toBeNull();
  await forgetContact("a@b.co");
  expect(r.state.calls).toEqual([]);
  vi.stubEnv("VERCEL_ENV", "");
});

it("no company can see them", async () => {
  await write();
  expect(await withTenant(randomUUID(), listNewsletters)).toEqual([]);
  await expect(withTenant(randomUUID(), (tx) => createNewsletter(tx))).rejects.toThrow();
});
