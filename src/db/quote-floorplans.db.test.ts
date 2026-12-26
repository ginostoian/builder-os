/** Floor plans on quotes: sending rooms in as lines, attaching, freezing what the client sees, and keeping clients apart. */
import { randomUUID } from "node:crypto";
import { eq, sql } from "drizzle-orm";
import { afterAll, beforeAll, expect, it } from "vitest";
import { canonicalJson } from "@/core/quote-snapshot";
import { starter } from "@/core/floorplan/templates";
import { appUrl } from "@/test/db-urls";
import { createClient } from "./clients";
import { FloorPlanError, createFloorPlan, deleteFloorPlan, draftQuotesFor, getFloorPlan, listFloorPlans, plansForClient, quotesWithPlan, saveFloorPlan, sendPlanToQuote, updateFloorPlanDetails } from "./floorplans";
import { closeDb, withTenant, type Tx } from "./index";
import { onboardingState } from "./onboarding";
import { decide } from "./portal";
import { createProject, createProjectFromQuote, updateProject } from "./projects";
import { QuoteError, attachedFloorPlans, createQuote, duplicateQuote, getQuote, saveQuote } from "./quotes";
import { quoteFloorPlans } from "./schema";
import { latestVersion, sendQuote, sha256 } from "./sending";
import { createService } from "./services";

const reason = (p: Promise<unknown>) => p.then(() => "ok", (e: unknown) => (e instanceof FloorPlanError || e instanceof QuoteError ? e.reason : String((e as { cause?: { code?: string } }).cause?.code ?? e)));

async function setUp() {
  const orgId = randomUUID();
  return withTenant(orgId, async (tx) => {
    await tx.execute(sql`insert into organizations (id, clerk_org_id, name) values (${orgId}, ${"org_" + orgId.replaceAll("-", "")}, 'Hale & Sons')`);
    const memberId = (await tx.execute<{ id: string }>(sql`insert into members (org_id, clerk_user_id, role, name) values (${orgId}, ${"user_" + randomUUID().slice(0, 8)}, 'admin', 'Jo') returning id`))[0].id;
    const sarah = await createClient(tx, orgId, { name: "Sarah" });
    const tom = await createClient(tx, orgId, { name: "Tom" });
    const plan = (name: string, clientId: string | null = null, projectId: string | null = null) => run((t) => createFloorPlan(t, orgId, { name, clientId, projectId, from: "starter:bathroom" }, memberId));
    const run = <T>(fn: (tx: Tx) => Promise<T>) => withTenant(orgId, fn);
    return { orgId, memberId, sarah, tom, plan, run };
  });
}
const attach = (tx: Tx, orgId: string, quoteId: string, floorPlanIds: string[]) => getQuote(tx, orgId, quoteId).then((q) => saveQuote(tx, orgId, { quoteId, baseVersion: q!.quote.version, ops: [], floorPlanIds }));

beforeAll(() => {
  process.env.DATABASE_URL = appUrl();
});
afterAll(closeDb);

it("sends rooms into a new quote with library rates, and into a draft that's already there", async () => {
  const o = await setUp();
  const planId = await o.plan("Bathroom");
  const service = await o.run((tx) => createService(tx, o.orgId, { kind: "service", category: "Tiling", name: "Floor tiles", unit: "m²", ratePence: 6_000, defaultMarkupBps: 2_500, description: "Porcelain" }));
  const sections = [{ name: "Bathroom", lines: [{ name: "Floor tiles", qty: 5.28, unit: "m²", serviceId: service }, { name: "Skirting", qty: 9.2, unit: "m" }] }];
  const quoteId = await o.run((tx) => sendPlanToQuote(tx, o.orgId, { planId, target: { clientId: o.sarah, title: "Bathroom" }, sections, attach: true }));
  const q = (await o.run((tx) => getQuote(tx, o.orgId, quoteId)))!;
  expect(q.sections.map((s) => s.name)).toEqual(["Bathroom"]);
  expect(q.sections[0].lines).toMatchObject([
    { name: "Floor tiles", qty: 5.28, ratePence: 6_000, markupBps: 2_500, note: "Porcelain", noteVisible: true, serviceId: service },
    { name: "Skirting", qty: 9.2, ratePence: 0, serviceId: null },
  ]);
  // The plan is Sarah's now, and only her drafts are offered for it.
  expect((await o.run((tx) => getFloorPlan(tx, o.orgId, planId)))!.clientId).toBe(o.sarah);
  await o.run((tx) => createQuote(tx, o.orgId, { clientId: o.tom, title: "Tom's" }));
  expect((await o.run((tx) => draftQuotesFor(tx, o.orgId, o.sarah))).map((d) => d.id)).toEqual([quoteId]);
  expect(await o.run((tx) => draftQuotesFor(tx, o.orgId, null))).toHaveLength(2);

  await o.run((tx) => sendPlanToQuote(tx, o.orgId, { planId, target: { quoteId }, sections, attach: true }));
  expect((await o.run((tx) => getQuote(tx, o.orgId, quoteId)))!.sections).toHaveLength(2);
  expect(await o.run((tx) => attachedFloorPlans(tx, o.orgId, quoteId))).toHaveLength(1);
  expect((await o.run((tx) => quotesWithPlan(tx, o.orgId, planId))).map((r) => r.id)).toEqual([quoteId]);
  // Attaching without lines leaves the new quote's empty section alone.
  const bare = await o.run((tx) => sendPlanToQuote(tx, o.orgId, { planId, target: { clientId: o.sarah, title: "Bare" }, sections: [], attach: true }));
  expect((await o.run((tx) => getQuote(tx, o.orgId, bare)))!.sections).toHaveLength(1);
});

it("never puts one client's plan in front of another", async () => {
  const o = await setUp();
  const toms = await o.plan("Tom's flat", o.tom);
  const loose = await o.plan("Loose");
  const quoteId = await o.run((tx) => createQuote(tx, o.orgId, { clientId: o.sarah, title: "Q" }));
  expect((await o.run((tx) => plansForClient(tx, o.orgId, o.sarah))).map((p) => p.id)).toEqual([loose]);
  expect(await reason(o.run((tx) => attach(tx, o.orgId, quoteId, [toms])))).toBe("floor_plan_client");
  expect(await reason(o.run((tx) => sendPlanToQuote(tx, o.orgId, { planId: toms, target: { quoteId }, sections: [], attach: false })))).toBe("floor_plan_client");
  expect(await reason(o.run((tx) => attach(tx, o.orgId, quoteId, [randomUUID()])))).toBe("unknown_floor_plan");
  // Attached while it was fine, then given to Tom: the send stops rather than showing it to Sarah.
  await o.run((tx) => sendPlanToQuote(tx, o.orgId, { planId: loose, target: { quoteId }, sections: [{ name: "A", lines: [{ name: "x", qty: 1, unit: "m" }] }], attach: true }));
  await o.run((tx) => updateFloorPlanDetails(tx, o.orgId, loose, { name: "Loose", projectId: null, clientId: o.tom }));
  const version = (await o.run((tx) => getQuote(tx, o.orgId, quoteId)))!.quote.version;
  expect(await reason(o.run((tx) => sendQuote(tx, o.orgId, { quoteId, baseVersion: version, memberId: o.memberId })))).toBe("floor_plan_client");
  expect((await o.run((tx) => getQuote(tx, o.orgId, quoteId)))!.quote.status).toBe("draft");
});

it("freezes the plan into what's sent, and takes it along to the project", async () => {
  const o = await setUp();
  const planId = await o.plan("Bathroom");
  const quoteId = await o.run((tx) => sendPlanToQuote(tx, o.orgId, { planId, target: { clientId: o.sarah, title: "Bathroom" }, sections: [{ name: "Bathroom", lines: [{ name: "x", qty: 1, unit: "m" }] }], attach: true }));
  const copy = await o.run((tx) => duplicateQuote(tx, o.orgId, quoteId));
  expect(await o.run((tx) => attachedFloorPlans(tx, o.orgId, copy))).toHaveLength(1);

  const q = (await o.run((tx) => getQuote(tx, o.orgId, quoteId)))!.quote;
  await o.run((tx) => sendQuote(tx, o.orgId, { quoteId, baseVersion: q.version, memberId: o.memberId }));
  await o.run((tx) => decide(tx, o.orgId, o.sarah, q.number, { decision: "accepted", fullName: "Sarah", signature: "Sarah", agree: true }, { ip: null, userAgent: null }));
  const projectId = await o.run((tx) => createProjectFromQuote(tx, o.orgId, { quoteId, tasksFromLines: false }, o.memberId));
  expect((await o.run((tx) => listFloorPlans(tx, o.orgId, { projectId }))).plans.map((p) => p.id)).toEqual([planId]);

  // Changing and then deleting the plan leaves the sent version, and its hash, as they were.
  const revision = (await o.run((tx) => getFloorPlan(tx, o.orgId, planId)))!.revision;
  await o.run((tx) => saveFloorPlan(tx, o.orgId, { planId, revision, doc: starter("kitchen")!.build() }));
  await o.run((tx) => deleteFloorPlan(tx, o.orgId, planId));
  const v = (await o.run((tx) => latestVersion(tx, o.orgId, quoteId)))!;
  expect(v.snapshot.floorPlans).toHaveLength(1);
  expect(v.snapshot.floorPlans![0]).toMatchObject({ id: planId, name: "Bathroom" });
  expect(v.snapshot.floorPlans![0].doc.items).toHaveLength(starter("bathroom")!.build().items.length);
  expect(sha256(canonicalJson(v.snapshot))).toBe(v.contentHash);
  expect(await o.run((tx) => attachedFloorPlans(tx, o.orgId, copy))).toHaveLength(0);
});

it("follows the project's client, and ticks off getting started", async () => {
  const o = await setUp();
  expect((await o.run((tx) => onboardingState(tx, o.orgId, o.memberId))).signals.floor_plan).toBe(false);
  const project = { clientId: o.sarah, name: "Elm Road", status: "booked" as const, shareProgress: false };
  const projectId = await o.run((tx) => createProject(tx, o.orgId, project, o.memberId));
  await o.plan("Ground floor", null, projectId);
  expect((await o.run((tx) => listFloorPlans(tx, o.orgId, { clientId: o.sarah }))).plans).toHaveLength(1);
  await o.run((tx) => updateProject(tx, o.orgId, projectId, { ...project, clientId: o.tom }));
  expect((await o.run((tx) => listFloorPlans(tx, o.orgId, { clientId: o.sarah }))).plans).toHaveLength(0);
  expect((await o.run((tx) => listFloorPlans(tx, o.orgId, { clientId: o.tom }))).plans).toHaveLength(1);
  expect((await o.run((tx) => onboardingState(tx, o.orgId, o.memberId))).signals.floor_plan).toBe(true);
});

it("keeps companies apart", async () => {
  const a = await setUp();
  const b = await setUp();
  const theirs = await b.plan("Theirs");
  const quoteId = await a.run((tx) => createQuote(tx, a.orgId, { clientId: a.sarah, title: "Q" }));
  expect(await reason(a.run((tx) => attach(tx, a.orgId, quoteId, [theirs])))).toBe("unknown_floor_plan");
  expect(await reason(a.run((tx) => sendPlanToQuote(tx, a.orgId, { planId: theirs, target: { quoteId }, sections: [], attach: true })))).toBe("not_found");
  expect(await reason(a.run((tx) => tx.insert(quoteFloorPlans).values({ orgId: a.orgId, quoteId, floorPlanId: theirs, position: 0 })))).toBe("23503");
  const mine = await a.plan("Mine");
  await a.run((tx) => attach(tx, a.orgId, quoteId, [mine]));
  expect(await b.run((tx) => tx.select().from(quoteFloorPlans).where(eq(quoteFloorPlans.quoteId, quoteId)))).toEqual([]);
});
