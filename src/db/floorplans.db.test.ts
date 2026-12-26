/** Floor plans: copying, saves that can't overwrite each other, links that survive deletes, and tenant isolation. */
import { randomUUID } from "node:crypto";
import { sql } from "drizzle-orm";
import { afterAll, beforeAll, expect, it } from "vitest";
import { emptyPlan } from "@/core/floorplan/plan";
import { starter } from "@/core/floorplan/templates";
import { appUrl } from "@/test/db-urls";
import { createClient, deleteClient } from "./clients";
import { FloorPlanError, copyFloorPlan, createFloorPlan, deleteFloorPlan, floorPlanTemplates, getFloorPlan, listFloorPlans, saveFloorPlan, updateFloorPlanDetails } from "./floorplans";
import { closeDb, withTenant } from "./index";
import { createProject, deleteProject } from "./projects";

const reason = (p: Promise<unknown>) => p.then(() => "ok", (e: unknown) => (e instanceof FloorPlanError ? e.reason : String((e as { cause?: { code?: string } }).cause?.code ?? e)));

async function setUp() {
  const orgId = randomUUID();
  return withTenant(orgId, async (tx) => {
    await tx.execute(sql`insert into organizations (id, clerk_org_id, name) values (${orgId}, ${"org_" + orgId.replaceAll("-", "")}, 'Hale & Sons')`);
    const memberId = (await tx.execute<{ id: string }>(sql`insert into members (org_id, clerk_user_id, role, name) values (${orgId}, ${"user_" + randomUUID().slice(0, 8)}, 'admin', 'Jo') returning id`))[0].id;
    const clientId = await createClient(tx, orgId, { name: "Sarah Okafor" });
    const projectId = await createProject(tx, orgId, { clientId, name: "Elm Road", status: "booked", shareProgress: false }, memberId);
    return { orgId, memberId, clientId, projectId, run: <T>(fn: Parameters<typeof withTenant<T>>[1]) => withTenant(orgId, fn) };
  });
}
const none = { projectId: null, clientId: null };

beforeAll(() => {
  process.env.DATABASE_URL = appUrl();
});
afterAll(closeDb);

it("starts from blank, a ready-made plan or a copy, and finds them by name, job or client", async () => {
  const o = await setUp();
  await o.run((tx) => createFloorPlan(tx, o.orgId, { name: "Blank", ...none, from: "blank" }, o.memberId));
  const bath = await o.run((tx) => createFloorPlan(tx, o.orgId, { name: "Bathroom", projectId: o.projectId, clientId: null, from: "starter:bathroom" }, o.memberId));
  const plan = (await o.run((tx) => getFloorPlan(tx, o.orgId, bath)))!;
  expect(plan).toMatchObject({ projectName: "Elm Road", clientName: "Sarah Okafor", revision: 1 });
  expect(plan.content.items).toHaveLength(starter("bathroom")!.build().items.length);
  const copy = await o.run((tx) => createFloorPlan(tx, o.orgId, { name: "Option B", ...none, from: `plan:${bath}` }, o.memberId));
  expect((await o.run((tx) => getFloorPlan(tx, o.orgId, copy)))!.content).toEqual(plan.content);
  expect((await o.run((tx) => listFloorPlans(tx, o.orgId, { search: "okafor" }))).plans.map((p) => p.id)).toEqual([bath]);
  expect((await o.run((tx) => listFloorPlans(tx, o.orgId, { projectId: o.projectId }))).plans).toHaveLength(1);
  expect((await o.run((tx) => listFloorPlans(tx, o.orgId))).plans).toHaveLength(3);
  expect(await reason(o.run((tx) => createFloorPlan(tx, o.orgId, { name: "x", ...none, from: "starter:nope" }, o.memberId)))).toBe("not_found");
});

it("won't let an old copy overwrite a newer save", async () => {
  const o = await setUp();
  const planId = await o.run((tx) => createFloorPlan(tx, o.orgId, { name: "Plan", ...none, from: "blank" }, o.memberId));
  const doc = starter("kitchen")!.build();
  expect(await o.run((tx) => saveFloorPlan(tx, o.orgId, { planId, revision: 1, doc }))).toBe(2);
  expect(await reason(o.run((tx) => saveFloorPlan(tx, o.orgId, { planId, revision: 1, doc: emptyPlan() })))).toBe("conflict");
  expect((await o.run((tx) => getFloorPlan(tx, o.orgId, planId)))!.content).toEqual(doc);
  expect(await reason(o.run((tx) => saveFloorPlan(tx, o.orgId, { planId: randomUUID(), revision: 1, doc })))).toBe("not_found");
});

it("keeps templates apart from plans, without the client's details", async () => {
  const o = await setUp();
  const planId = await o.run((tx) => createFloorPlan(tx, o.orgId, { name: "Plan", projectId: o.projectId, clientId: null, from: "blank" }, o.memberId));
  const doc = starter("ensuite")!.build();
  await o.run((tx) => copyFloorPlan(tx, o.orgId, { planId, name: "Our en-suite", doc, isTemplate: true }, o.memberId));
  expect(await o.run((tx) => floorPlanTemplates(tx, o.orgId))).toMatchObject([{ name: "Our en-suite", projectId: null, clientId: null, content: doc }]);
  expect((await o.run((tx) => listFloorPlans(tx, o.orgId))).plans).toHaveLength(1);
});

it("keeps the plan when its job or client is deleted", async () => {
  const o = await setUp();
  const planId = await o.run((tx) => createFloorPlan(tx, o.orgId, { name: "Plan", projectId: o.projectId, clientId: null, from: "blank" }, o.memberId));
  await o.run((tx) => deleteProject(tx, o.orgId, o.projectId));
  expect(await o.run((tx) => getFloorPlan(tx, o.orgId, planId))).toMatchObject({ projectId: null, clientId: o.clientId });
  await o.run((tx) => deleteClient(tx, o.orgId, o.clientId));
  expect(await o.run((tx) => getFloorPlan(tx, o.orgId, planId))).toMatchObject({ projectId: null, clientId: null });
});

it("is invisible to other companies", async () => {
  const [a, b] = [await setUp(), await setUp()];
  const planId = await a.run((tx) => createFloorPlan(tx, a.orgId, { name: "Private", ...none, from: "blank" }, a.memberId));
  // Even asking with the other company's id, row-level security says no.
  expect(await b.run((tx) => getFloorPlan(tx, a.orgId, planId))).toBeNull();
  expect(await reason(b.run((tx) => deleteFloorPlan(tx, a.orgId, planId)))).toBe("not_found");
  expect(await reason(b.run((tx) => createFloorPlan(tx, b.orgId, { name: "x", ...none, from: `plan:${planId}` }, b.memberId)))).toBe("not_found");
  expect(await reason(b.run((tx) => updateFloorPlanDetails(tx, b.orgId, planId, { name: "x", ...none })))).toBe("not_found");
  expect(await reason(b.run((tx) => createFloorPlan(tx, b.orgId, { name: "x", projectId: a.projectId, clientId: null, from: "blank" }, b.memberId)))).toBe("bad_link");
});
