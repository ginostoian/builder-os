/** Kitchens: prices that never reach clients, the shared copy, replies, ranges, quotes, and tenant isolation. */
import { randomUUID } from "node:crypto";
import { sql } from "drizzle-orm";
import { afterAll, beforeAll, expect, it } from "vitest";
import { addRoom } from "@/core/floorplan/edit";
import { emptyPlan, type PlanDoc } from "@/core/floorplan/plan";
import { autoKitchen } from "@/core/kitchen/layouts";
import { emptyKitchen } from "@/core/kitchen/place";
import { appUrl } from "@/test/db-urls";
import { createClient } from "./clients";
import { copyFloorPlan, createFloorPlan, deleteFloorPlan, saveFloorPlan } from "./floorplans";
import { closeDb, findKitchen, withTenant } from "./index";
import { KitchenError, addKitchenFeedback, deleteRange, getRange, kitchenExtras, kitchenToQuote, listRanges, pricedKitchen, saveKitchenPricing, saveRange, shareKitchen, sharedKitchen, stopSharingKitchen } from "./kitchens";
import { listNotifications } from "./notifications";
import { getQuote } from "./quotes";

const reason = (p: Promise<unknown>) => p.then(() => "ok", (e: unknown) => (e instanceof KitchenError ? e.reason : String((e as { cause?: { code?: string } }).cause?.code ?? e)));

function design(): PlanDoc {
  const room = addRoom(emptyPlan(), { x: 0, y: 0 }, { x: 4_200, y: 3_600 }, 100);
  const k = autoKitchen(room, emptyKitchen(), "l");
  k.units[0].note = "Client is fussy";
  k.style.fronts.base = { ...k.style.fronts.base, code: "SUP-123" };
  return { ...room, kitchen: k };
}
async function setUp() {
  const orgId = randomUUID();
  return withTenant(orgId, async (tx) => {
    await tx.execute(sql`insert into organizations (id, clerk_org_id, name) values (${orgId}, ${"org_" + orgId.replaceAll("-", "")}, 'Hale & Sons')`);
    const memberId = (await tx.execute<{ id: string }>(sql`insert into members (org_id, clerk_user_id, role, name) values (${orgId}, ${"user_" + randomUUID().slice(0, 8)}, 'admin', 'Jo') returning id`))[0].id;
    const clientId = await createClient(tx, orgId, { name: "Sarah Okafor" });
    const planId = await createFloorPlan(tx, orgId, { name: "Elm Road kitchen", projectId: null, clientId, from: "blank" }, memberId);
    await saveFloorPlan(tx, orgId, { planId, revision: 1, doc: design() });
    return { orgId, memberId, clientId, planId, run: <T>(fn: Parameters<typeof withTenant<T>>[1]) => withTenant(orgId, fn) };
  });
}
const choices = { fronts: [{ style: "shaker", finish: "matt", colour: "#25364b", name: "Navy", code: "SECRET" }], handles: [], worktops: [], floors: [] };

beforeAll(() => {
  process.env.DATABASE_URL = appUrl();
});
afterAll(closeDb);

it("prices a kitchen from its range, then its own prices, and puts it on a quote", async () => {
  const o = await setUp();
  const first = await o.run((tx) => pricedKitchen(tx, o.orgId, o.planId));
  expect(first.totals.cost).toBe(0);
  const unit = first.parts.find((p) => p.group === "Units")!;
  const top = first.parts.find((p) => p.group === "Worktops")!;
  const rangeId = await o.run((tx) => saveRange(tx, o.orgId, null, { name: "Trade range", supplier: "", finishes: { fronts: [], handles: [], worktops: [], floors: [] }, prices: { [unit.key]: { pence: 8_000, code: "B60" }, [top.key]: { pence: 10_000 } } }));
  await o.run((tx) => saveFloorPlan(tx, o.orgId, { planId: o.planId, revision: 2, doc: { ...first.plan.content, kitchen: { ...first.kitchen, rangeId } } }));
  await o.run((tx) => saveKitchenPricing(tx, o.orgId, o.planId, { prices: { [top.key]: { pence: 12_000 } }, markupBps: 2_500 }));
  const priced = await o.run((tx) => pricedKitchen(tx, o.orgId, o.planId));
  const cost = Math.round(8_000 * unit.qty) + Math.round(12_000 * top.qty);
  expect(priced.totals.cost).toBe(cost);

  const quoteId = await o.run((tx) => kitchenToQuote(tx, o.orgId, { planId: o.planId, target: { clientId: o.clientId, title: "New kitchen" }, detail: "items", attach: true }));
  const q = (await o.run((tx) => getQuote(tx, o.orgId, quoteId)))!;
  const lines = q.sections.flatMap((s) => s.lines);
  expect(lines.map((l) => [l.ratePence, l.markupBps]).sort()).toEqual([[12_000, 2_500], [8_000, 2_500]].sort());
  const copy = await o.run((tx) => copyFloorPlan(tx, o.orgId, { planId: o.planId, name: "Option B", doc: priced.plan.content, isTemplate: false }, o.memberId));
  expect(await o.run((tx) => kitchenExtras(tx, o.orgId, copy))).toMatchObject({ pricing: { markupBps: 2_500 }, token: null });
});

it("shares a copy without prices, codes or notes, which only changes when it's shared again", async () => {
  const o = await setUp();
  const unit = (await o.run((tx) => pricedKitchen(tx, o.orgId, o.planId))).parts[0];
  await o.run((tx) => saveKitchenPricing(tx, o.orgId, o.planId, { prices: { [unit.key]: { pence: 9_900, code: "XX-99" } }, markupBps: 1_000 }));
  const token = await o.run((tx) => shareKitchen(tx, o.orgId, o.planId, { choices, showPrice: false, message: "Have a look" }));
  expect(await findKitchen(token)).toEqual({ orgId: o.orgId, planId: o.planId });
  const seen = (await o.run((tx) => sharedKitchen(tx, o.orgId, o.planId)))!;
  expect(JSON.stringify(seen)).not.toMatch(/SUP-123|fussy|SECRET|XX-99|9900/);
  expect(seen).toMatchObject({ name: "Elm Road kitchen", pricePence: null, message: "Have a look" });

  await o.run((tx) => saveFloorPlan(tx, o.orgId, { planId: o.planId, revision: 2, doc: { ...design(), kitchen: { ...design().kitchen!, units: design().kitchen!.units.slice(0, 1) } } }));
  expect((await o.run((tx) => sharedKitchen(tx, o.orgId, o.planId)))!.plan.kitchen!.units.length).toBeGreaterThan(1);
  expect(await o.run((tx) => shareKitchen(tx, o.orgId, o.planId, { choices, showPrice: true, message: "" }))).toBe(token);
  const after = (await o.run((tx) => sharedKitchen(tx, o.orgId, o.planId)))!;
  expect(after.plan.kitchen!.units).toHaveLength(1);

  await o.run((tx) => stopSharingKitchen(tx, o.orgId, o.planId));
  expect(await findKitchen(token)).toBeNull();
  expect(await findKitchen("x".repeat(32))).toBeNull();
});

it("takes comments and finishes from the choices on offer, and tells the team", async () => {
  const o = await setUp();
  expect(await reason(o.run((tx) => addKitchenFeedback(tx, o.orgId, o.planId, { name: "Sarah", message: "Hi" })))).toBe("not_found");
  await o.run((tx) => shareKitchen(tx, o.orgId, o.planId, { choices, showPrice: false, message: "" }));
  await o.run((tx) => addKitchenFeedback(tx, o.orgId, o.planId, { name: "Sarah", message: "Love it", picks: { base: 0 } }));
  expect(await reason(o.run((tx) => addKitchenFeedback(tx, o.orgId, o.planId, { name: "Sarah", message: "", picks: { base: 7 } })))).toBe("not_offered");
  expect(await reason(o.run((tx) => addKitchenFeedback(tx, o.orgId, o.planId, { name: "Sarah", message: "", picks: {} })))).toBe("empty");
  expect((await o.run((tx) => kitchenExtras(tx, o.orgId, o.planId))).feedback).toMatchObject([{ name: "Sarah", style: { fronts: { base: { name: "Navy" } } } }]);
  expect((await o.run((tx) => listNotifications(tx, o.orgId, o.memberId))).items).toMatchObject([{ kind: "kitchen_feedback", href: `/app/floor-plans/${o.planId}/kitchen?show=replies` }]);
  // Deleting the plan takes the link and replies with it.
  await o.run((tx) => deleteFloorPlan(tx, o.orgId, o.planId));
  expect((await o.run((tx) => kitchenExtras(tx, o.orgId, o.planId))).feedback).toEqual([]);
});

it("keeps ranges and kitchens to the company they belong to", async () => {
  const [a, b] = [await setUp(), await setUp()];
  const id = await a.run((tx) => saveRange(tx, a.orgId, null, { name: "Ours", supplier: "S", finishes: { fronts: [], handles: [], worktops: [], floors: [] }, prices: {} }));
  expect(await b.run((tx) => getRange(tx, a.orgId, id))).toBeNull();
  expect(await b.run((tx) => listRanges(tx, a.orgId))).toEqual([]);
  expect(await reason(b.run((tx) => deleteRange(tx, a.orgId, id)))).toBe("not_found");
  expect(await reason(b.run((tx) => shareKitchen(tx, a.orgId, a.planId, { choices, showPrice: false, message: "" })))).toBe("not_found");
  await a.run((tx) => deleteRange(tx, a.orgId, id));
});
