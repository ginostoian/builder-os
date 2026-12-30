/** Feedback, roadmap votes and support access: who can see and do what, across companies. */
import { randomUUID } from "node:crypto";
import { sql } from "drizzle-orm";
import { afterAll, beforeAll, expect, it } from "vitest";
import type { RoadmapInput } from "@/core/roadmap";
import { ROADMAP_STARTER, starterLeft } from "@/core/roadmap-starter";
import { SUPPORT_NAME, supportState } from "@/core/support-access";
import { appUrl } from "@/test/db-urls";
import { allClientKeys, importClients } from "./clients";
import { addFeedbackMessage, createFeedback, getFeedback, linkFeedback, listFeedback, platformFeedback, setFeedbackStatus } from "./feedback";
import { closeDb, withPlatform, withTenant, type Tx } from "./index";
import { membersWithRoles } from "./notifications";
import { allItems, claimAnnouncement, deleteItem, getItem, myVotes, publishedItems, saveItem, sawNews, setVote, unseenNews, voteCounts, votersOf } from "./roadmap";
import { accessById, allowAccess, askForAccess, endAccess, latestAccess, logSupport, platformSupportAccess, supportHistory, supportMember } from "./support";
import { teamLogins } from "./team";

const code = (p: Promise<unknown>) => p.then(() => "ok", (e: unknown) => String((e as { cause?: { code?: string } }).cause?.code ?? e));
async function setUp() {
  const orgId = randomUUID();
  const run = <T>(fn: (tx: Tx) => Promise<T>) => withTenant(orgId, fn);
  const memberId = await run(async (tx) => {
    await tx.execute(sql`insert into organizations (id, clerk_org_id, name) values (${orgId}, ${"org_" + orgId.replaceAll("-", "")}, 'Hale & Sons Ltd')`);
    return (await tx.execute<{ id: string }>(sql`insert into members (org_id, clerk_user_id, role, name) values (${orgId}, ${"user_" + randomUUID().slice(0, 8)}, 'admin', 'Jo') returning id`))[0].id;
  });
  return { orgId, run, memberId };
}
const item = (over: Partial<RoadmapInput> = {}): RoadmapInput => ({ title: "Dark kitchens", summary: "", area: "Quotes", status: "planned", published: true, shippedOn: null, link: null, ...over });
const make = async (over?: Partial<RoadmapInput>) => (await withPlatform((tx) => saveItem(tx, null, item(over))))!;
const report = { kind: "bug" as const, title: "Broken total", body: "Wrong", page: "/app/quotes", device: null, files: [] };

beforeAll(() => {
  process.env.DATABASE_URL = appUrl();
});
afterAll(closeDb);

it("keeps a company's reports to itself, and gives us the list with who's waiting", async () => {
  const [a, b] = [await setUp(), await setUp()];
  const id = await a.run((tx) => createFeedback(tx, a.orgId, a.memberId, report));
  expect(await b.run((tx) => getFeedback(tx, b.orgId, id))).toBeNull();
  expect(await b.run((tx) => getFeedback(tx, a.orgId, id))).toBeNull();
  expect(await b.run(platformFeedback)).toEqual([]);
  const mine = async () => (await withPlatform(platformFeedback)).find((f) => f.id === id);
  expect(await mine()).toMatchObject({ orgId: a.orgId, company: "Hale & Sons Ltd", person: "Jo", status: "new", waiting: true });
  await a.run(async (tx) => {
    await addFeedbackMessage(tx, a.orgId, id, { fromUs: true, author: "Us", body: "Looking" });
    expect(await setFeedbackStatus(tx, a.orgId, id, "looking")).toBe(true);
    expect(await setFeedbackStatus(tx, a.orgId, id, "looking")).toBe(false);
  });
  expect((await mine())!.waiting).toBe(false);
  await a.run((tx) => addFeedbackMessage(tx, a.orgId, id, { fromUs: false, author: "Jo", body: "Still wrong" }));
  expect((await mine())!.waiting).toBe(true);
  expect(await a.run((tx) => listFeedback(tx, a.orgId, a.memberId))).toMatchObject([{ id, replies: 1 }]);
  expect(await a.run((tx) => listFeedback(tx, a.orgId, randomUUID()))).toEqual([]);
});

it("only we write the roadmap, and hidden items stay hidden", async () => {
  const a = await setUp();
  const [shown, hidden] = [await make(), await make({ published: false })];
  const seen = (await a.run(publishedItems)).map((i) => i.id);
  expect(seen).toContain(shown);
  expect(await a.run((tx) => getItem(tx, hidden))).toBeUndefined();
  expect((await a.run(allItems)).some((i) => i.id === hidden)).toBe(false);
  expect(await code(a.run((tx) => saveItem(tx, null, item())))).toBe("42501");
  expect(await code(a.run((tx) => saveItem(tx, shown, item({ title: "Hacked" }))))).toBe("42501");
});

it("counts one vote each, and tells people once", async () => {
  const [a, b] = [await setUp(), await setUp()];
  const id = await make();
  const hidden = await make({ published: false });
  for (const o of [a, a, b]) expect(await o.run((tx) => setVote(tx, o.orgId, o.memberId, id, true))).toBe(true);
  expect(await a.run((tx) => setVote(tx, a.orgId, a.memberId, hidden, true))).toBe(false);
  expect((await a.run(voteCounts)).get(id)).toBe(2);
  expect(await a.run((tx) => myVotes(tx, a.orgId, a.memberId))).toEqual([id]);
  expect(await a.run((tx) => votersOf(tx, id))).toEqual([]);
  expect((await withPlatform((tx) => votersOf(tx, id))).map((v) => v.orgId).sort()).toEqual([a.orgId, b.orgId].sort());
  await b.run((tx) => setVote(tx, b.orgId, b.memberId, id, false));
  expect((await a.run(voteCounts)).get(id)).toBe(1);

  const today = new Date().toISOString().slice(0, 10);
  const unseen = () => a.run((tx) => unseenNews(tx, a.orgId, a.memberId));
  await a.run((tx) => sawNews(tx, a.orgId, a.memberId));
  expect(await unseen()).toBe(0);
  expect(await withPlatform((tx) => claimAnnouncement(tx, id))).toBe(false);
  await withPlatform((tx) => saveItem(tx, id, item({ status: "done", shippedOn: today })));
  expect(await withPlatform((tx) => claimAnnouncement(tx, id))).toBe(true);
  expect(await withPlatform((tx) => claimAnnouncement(tx, id))).toBe(false);
  expect(await unseen()).toBeGreaterThanOrEqual(1);
  await a.run((tx) => sawNews(tx, a.orgId, a.memberId));
  expect(await unseen()).toBe(0);
  expect(await a.run((tx) => setVote(tx, a.orgId, a.memberId, id, true))).toBe(false);
});

it("deleting a roadmap item keeps the reports linked to it", async () => {
  const a = await setUp();
  const id = await make();
  const f = await a.run((tx) => createFeedback(tx, a.orgId, a.memberId, report));
  await a.run((tx) => linkFeedback(tx, a.orgId, f, id));
  await withPlatform((tx) => deleteItem(tx, id));
  expect(await a.run((tx) => getFeedback(tx, a.orgId, f))).toMatchObject({ roadmapItemId: null, title: "Broken total" });
});

it("support comes in only when allowed, and stops the moment they say", async () => {
  const a = await setUp();
  const state = () => a.run(async (tx) => supportState(await latestAccess(tx, a.orgId)));
  expect(await state()).toBe("none");
  expect(await a.run((tx) => askForAccess(tx, a.orgId, "us@example.com", "Import your list"))).toBe(true);
  expect(await a.run((tx) => askForAccess(tx, a.orgId, "us@example.com", null))).toBe(false);
  expect(await state()).toBe("asked");
  await a.run((tx) => allowAccess(tx, a.orgId, a.memberId));
  expect(await state()).toBe("open");
  const access = (await a.run((tx) => latestAccess(tx, a.orgId)))!;
  expect(access.expiresAt!.getTime() - access.grantedAt!.getTime()).toBe(7 * 86_400_000);
  expect((await withPlatform(platformSupportAccess)).find((x) => x.orgId === a.orgId)).toMatchObject({ open: true });
  await a.run((tx) => endAccess(tx, a.orgId));
  expect(supportState(await a.run((tx) => accessById(tx, a.orgId, access.id)))).toBe("none");
  expect((await withPlatform(platformSupportAccess)).some((x) => x.orgId === a.orgId)).toBe(false);
  expect(await code(a.run((tx) => tx.execute(sql`update support_access set ended_at = null, expires_at = now() + interval '60 days' where id = ${access.id}`)))).toBe("23514");
});

it("support isn't a login, and its record can't be wiped", async () => {
  const a = await setUp();
  const id = await a.run((tx) => supportMember(tx, a.orgId));
  expect(await a.run((tx) => supportMember(tx, a.orgId))).toBe(id);
  expect((await a.run((tx) => teamLogins(tx, a.orgId))).map((m) => m.name)).not.toContain(SUPPORT_NAME);
  expect(await a.run((tx) => membersWithRoles(tx, a.orgId, ["admin"]))).toEqual([a.memberId]);
  await a.run((tx) => allowAccess(tx, a.orgId, a.memberId));
  const access = (await a.run((tx) => latestAccess(tx, a.orgId)))!.id;
  for (let i = 0; i < 3; i++) await a.run((tx) => logSupport(tx, a.orgId, access, "us@example.com", "Changed a draft quote"));
  await a.run((tx) => logSupport(tx, a.orgId, access, "us@example.com", "Imported a client list"));
  expect((await a.run((tx) => supportHistory(tx, a.orgId))).map((l) => [l.note, l.times]).sort()).toEqual([["Changed a draft quote", 3], ["Imported a client list", 1]]);
  expect(await code(a.run((tx) => tx.execute(sql`delete from support_log`)))).toBe("42501");
  expect(await code(a.run((tx) => tx.execute(sql`update support_log set note = 'Nothing'`)))).toBe("42501");
  expect(await code(a.run((tx) => tx.execute(sql`delete from support_access`)))).toBe("42501");
});

it("imports clients in one go", async () => {
  const a = await setUp();
  expect(await a.run((tx) => importClients(tx, a.orgId, Array.from({ length: 1_100 }, (_, i) => ({ name: `Client ${i}` }) as never)))).toBe(1_100);
  expect(await a.run((tx) => allClientKeys(tx, a.orgId, true))).toHaveLength(1_100);
});

it("the ready-written items save as they are, then stop being suggested, and people can vote on the ideas", async () => {
  const a = await setUp();
  const ids = await withPlatform(async (tx) => {
    const out: string[] = [];
    for (const i of ROADMAP_STARTER) out.push((await saveItem(tx, null, i))!);
    return out;
  });
  const seen = (await a.run(publishedItems)).filter((i) => ids.includes(i.id));
  expect(seen).toHaveLength(ROADMAP_STARTER.length);
  expect(starterLeft(seen.map((i) => i.title))).toEqual([]);
  for (const i of seen) expect(await a.run((tx) => setVote(tx, a.orgId, a.memberId, i.id, true)), i.title).toBe(i.status !== "done");
  await withPlatform(async (tx) => {
    for (const id of ids) await deleteItem(tx, id);
  });
});
