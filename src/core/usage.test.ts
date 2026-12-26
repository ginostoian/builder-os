import { describe, expect, it } from "vitest";
import { companyProfile } from "./company-profile";
import { areaOf, biggestDrop, cohorts, indexUses, journey, median, needsAttention, stageOf, type AttentionFacts, type UseRow } from "./usage";

const now = new Date("2026-12-26T12:00:00Z");
const ago = (days: number) => new Date(now.getTime() - days * 86_400_000);

it("names the area of a page, never the record", () => {
  expect(["/app", "/app/quotes/123", "/app/floor-plans/x", "/app/invoices/9/print", "/app/settings/billing", "/app/settings/team", "/m/jobs/4"].map(areaOf)).toEqual(["dashboard", "quotes", "floor_plans", "payments", "billing", "settings", "site_app"]);
  expect(["/", "/admin", "/app/dashboard", "/app/constructor", "/app/billing", "/portal/x"].map(areaOf)).toEqual([null, null, null, null, null, null]);
});

it("works out each company's stage", () => {
  const at = (joined: number, last: number | null) => ({ createdAt: ago(joined), lastActiveAt: last === null ? null : ago(last) });
  expect([stageOf(at(2, 0), false, now), stageOf(at(9, 0), false, now), stageOf(at(2, 1), true, now), stageOf(at(50, 20), true, now), stageOf(at(50, 40), true, now), stageOf(at(50, null), true, now)]).toEqual(["new", "stuck", "active", "slipping", "quiet", "quiet"]);
});

it("counts the journey with the usual days to each step", () => {
  const use = (orgId: string, u: UseRow["use"], firstAt: Date): UseRow => ({ orgId, use: u, total: 1, last30: 1, firstAt, lastAt: firstAt });
  const steps = journey([{ id: "a", createdAt: ago(10) }, { id: "b", createdAt: ago(10) }], indexUses([use("a", "quote", ago(8)), use("b", "quote", ago(4)), use("a", "quote_sent", ago(7)), use("gone", "quote", ago(1))]));
  expect(steps.find((s) => s.id === "quote")).toMatchObject({ companies: 2, share: 1, medianDays: 4 });
  expect(steps.find((s) => s.id === "quote_sent")).toMatchObject({ companies: 1, share: 0.5, medianDays: 3 });
  expect(biggestDrop(steps)).toEqual({ id: "client", lost: 2 });
  expect(biggestDrop([])).toBeNull();
  expect(journey([], new Map())[0].share).toBeNull();
  expect(median([])).toBeNull();
});

it("only counts companies that have had the whole week", () => {
  const [c] = cohorts([{ id: "a", createdAt: ago(20) }, { id: "b", createdAt: ago(15) }], [{ orgId: "a", week: 1, people: 1 }], ["2026-12-01"], now);
  expect(c).toEqual({ month: "2026-12-01", companies: 2, weeks: [0.5, null, null, null, null, null] });
});

describe("needsAttention", () => {
  const base: AttentionFacts = { id: "x", name: "X", bucket: "free", stage: "active", createdAt: ago(100), lastActiveAt: ago(1), trialEndsAt: null, cancelAtPeriodEnd: false, mrrPence: 0 };
  const run = (c: Partial<AttentionFacts>, shared = new Map<string, string[]>()) => needsAttention([{ ...base, ...c }, { ...base, id: "y", name: "Y Ltd" }], shared, now).filter((a) => a.companyId === "x");

  it("leaves healthy companies alone", () => {
    expect(run({})).toEqual([]);
    expect(run({ bucket: "paying", mrrPence: 4900 })).toEqual([]);
  });
  it("puts money at risk first", () => {
    expect(run({ bucket: "past_due" })[0].urgency).toBe(1);
    expect(run({ bucket: "paying", lastActiveAt: ago(20), stage: "slipping" })[0].reason).toContain("20 days");
    expect(run({ bucket: "trial", trialEndsAt: ago(-3) })[0].reason).toBe("Trial ends in 3 days, and they're using it");
    expect(run({ bucket: "trial", trialEndsAt: ago(-3), stage: "stuck" })[0]).toMatchObject({ urgency: 2 });
  });
  it("points out likely duplicates and slow starts", () => {
    expect(run({ stage: "new" }, new Map([["x", ["y"]]]))[0].reason).toContain("Y Ltd");
    expect(run({ stage: "stuck", createdAt: ago(12) })).toHaveLength(1);
    expect(run({ stage: "stuck", createdAt: ago(60) })).toEqual([]);
  });
});

it("takes only known answers, and allows none", () => {
  expect(companyProfile.safeParse({}).success).toBe(true);
  expect(companyProfile.safeParse({ trade: "general", heard: "google" }).success).toBe(true);
  expect(companyProfile.safeParse({ trade: "toString" }).success).toBe(false);
  expect(companyProfile.safeParse({ note: "x" }).success).toBe(false);
});
