/** The owner admin's usage numbers: right counts, no example data, no customer content, nothing from inside a company. */
import { randomUUID } from "node:crypto";
import { sql } from "drizzle-orm";
import { afterAll, beforeAll, expect, it } from "vitest";
import { USES } from "@/core/usage";
import { appUrl } from "@/test/db-urls";
import { createClient } from "./clients";
import { createFloorPlan } from "./floorplans";
import { closeDb, withPlatform, withTenant } from "./index";
import { activeHours, areaUse, companyDays, companySetup, companyWeeks, featureUse, hasProfile, people, recordActivity, recordArea, saveProfile, sharedPeople } from "./platform";
import { createQuote } from "./quotes";
import { addSampleData } from "./sample-data";

const TODAY = "2026-12-26";
const code = (p: Promise<unknown>) => p.then(() => "ok", (e: unknown) => String((e as { cause?: { code?: string } }).cause?.code ?? e));

async function newOrg(name: string, user = "user_" + randomUUID().slice(0, 8)) {
  const orgId = randomUUID();
  return withTenant(orgId, async (tx) => {
    await tx.execute(sql`insert into organizations (id, clerk_org_id, name) values (${orgId}, ${"org_" + orgId.replaceAll("-", "")}, ${name})`);
    const member = async (n: string, role: string, u: string) => (await tx.execute<{ id: string }>(sql`insert into members (org_id, clerk_user_id, role, name, email) values (${orgId}, ${u}, ${role}::member_role, ${n}, ${n.toLowerCase() + "@example.com"}) returning id`))[0].id;
    return { orgId, user, jo: await member("Jo", "admin", user), sam: await member("Sam", "employee", "user_" + randomUUID().slice(0, 8)) };
  });
}

beforeAll(() => {
  process.env.DATABASE_URL = appUrl();
});
afterAll(closeDb);

it("counts real records only, leaving example data out", async () => {
  const o = await newOrg("Usage sample");
  await withTenant(o.orgId, (tx) => addSampleData(tx, o.orgId, o.jo, TODAY));
  const mine = async () => (await withPlatform((tx) => featureUse(tx, TODAY))).filter((r) => r.orgId === o.orgId);
  expect(await mine()).toEqual([]);
  await withTenant(o.orgId, async (tx) => {
    const clientId = await createClient(tx, o.orgId, { name: "Real" });
    await createQuote(tx, o.orgId, { clientId, title: "Real job" });
    await createFloorPlan(tx, o.orgId, { name: "P", clientId, projectId: null, from: "starter:bathroom" }, o.jo);
  });
  const uses = await mine();
  expect(uses.map((u) => [u.use, u.total]).sort()).toEqual([["client", 1], ["floor_plan", 1], ["quote", 1]]);
  expect(uses.every((u) => u.use in USES)).toBe(true);
});

it("records areas, screens, locked features and hours", async () => {
  const o = await newOrg("Usage areas");
  await withTenant(o.orgId, async (tx) => {
    const view = (area: "quotes" | "projects", hour: number, phone = false, locked = false) => recordArea(tx, o.orgId, o.jo, "2031-01-06", { area, hour, phone, locked });
    await view("quotes", 8);
    await view("quotes", 8, true);
    await view("quotes", 23);
    await view("projects", 9, false, true);
    await recordActivity(tx, o.orgId, o.jo, TODAY, false);
  });
  await withPlatform(async (tx) => {
    const areas = (await areaUse(tx, "2031-01-01")).filter((a) => a.orgId === o.orgId);
    expect(areas.find((a) => a.area === "quotes")).toMatchObject({ people: 1, views: 3, phoneViews: 1, lockedViews: 0 });
    expect(areas.find((a) => a.area === "projects")).toMatchObject({ views: 1, lockedViews: 1 });
    expect((await activeHours(tx, "2031-01-01")).sort((a, b) => a.hour - b.hour)).toEqual([8, 9, 23].map((hour) => ({ weekday: 1, hour, people: 1 })));
    expect(await companyDays(tx, o.orgId, "2026-12-01")).toEqual([{ day: TODAY, people: 1, views: 1, sessions: 1 }]);
  });
  expect(await code(withTenant(o.orgId, (tx) => tx.execute(sql`delete from member_area_activity`)))).toBe("42501");
});

it("shows only Admin contacts until detailed usage is on, and only ever Admins' emails", async () => {
  const o = await newOrg("Usage people");
  await withTenant(o.orgId, (tx) => recordActivity(tx, o.orgId, o.sam, TODAY, true));
  const contacts = await withPlatform((tx) => people(tx, TODAY, false, o.orgId));
  expect(contacts).toMatchObject([{ name: "Jo", email: "jo@example.com", role: "admin", lastAt: null, days30: null, views30: null, topArea: null }]);
  const all = await withPlatform((tx) => people(tx, TODAY, true, o.orgId));
  expect(all.find((p) => p.name === "Sam")).toMatchObject({ email: null, days30: 1, views30: 1 });
});

it("spots one person in two companies, and keeps a company's answers", async () => {
  const a = await newOrg("Twice");
  const b = await newOrg("Twice again", a.user);
  const alone = await newOrg("Alone");
  const shared = await withPlatform(sharedPeople);
  expect([shared.get(a.orgId), shared.get(b.orgId), shared.get(alone.orgId)]).toEqual([[b.orgId], [a.orgId], undefined]);

  expect(await withTenant(a.orgId, (tx) => hasProfile(tx, a.orgId))).toBe(false);
  await withTenant(a.orgId, (tx) => saveProfile(tx, a.orgId, { trade: "general" }));
  await withTenant(a.orgId, (tx) => saveProfile(tx, a.orgId, { trade: "extensions", heard: "google" }));
  expect(await withTenant(b.orgId, (tx) => hasProfile(tx, a.orgId))).toBe(false);
  expect((await withPlatform(companySetup)).find((s) => s.orgId === a.orgId)).toMatchObject({ logo: false, profile: { trade: "extensions", heard: "google" } });
});

it("gives nothing to a request inside a company", async () => {
  const o = await newOrg("Inside");
  await withTenant(o.orgId, async (tx) => {
    await createClient(tx, o.orgId, { name: "C" });
    await recordActivity(tx, o.orgId, o.jo, "2031-02-01", false);
    await recordArea(tx, o.orgId, o.jo, "2031-02-01", { area: "quotes", hour: 1, phone: false, locked: false });
    expect(await people(tx, TODAY, true)).toEqual([]);
    expect(await featureUse(tx, TODAY)).toEqual([]);
    expect(await companySetup(tx)).toEqual([]);
    expect(await companyWeeks(tx)).toEqual([]);
    expect(await companyDays(tx, o.orgId, "2026-01-01")).toEqual([]);
    expect(await areaUse(tx, "2026-01-01")).toEqual([]);
    expect(await activeHours(tx, "2026-01-01")).toEqual([]);
    expect((await sharedPeople(tx)).size).toBe(0);
  });
});
