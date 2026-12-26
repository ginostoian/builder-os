/** Who uses Builder OS and how, for the owner admin. Pages call `requirePlatformAdmin()` before this. */
import "server-only";
import { cache } from "react";
import { ukToday } from "@/core/payment-plan";
import { STAGE_IDS, indexUses, needsAttention, stageOf, type Attention, type Stage, type UseIndex } from "@/core/usage";
import { withPlatform } from "@/db";
import { companySetup, featureUse, sharedPeople, type CompanySetup } from "@/db/platform";
import { loadPlatformDashboard, type CompanyRow, type PlatformDashboard } from "./platform-dashboard";

export type UsageCompany = CompanyRow & { stage: Stage; setup: CompanySetup | undefined };
export type PlatformUsage = { dashboard: PlatformDashboard; now: Date; companies: UsageCompany[]; uses: UseIndex; shared: Map<string, string[]>; attention: Attention[]; stages: Record<Stage, number> };

/** Live companies with their stage, set-up and what they've made. Cached per request. */
export const loadPlatformUsage = cache(async (): Promise<PlatformUsage> => {
  const now = new Date();
  const [dashboard, [useRows, setups, shared]] = await Promise.all([
    loadPlatformDashboard(now),
    withPlatform(async (tx) => [await featureUse(tx, ukToday(now)), await companySetup(tx), await sharedPeople(tx)] as const),
  ]);
  const uses = indexUses(useRows);
  const setupOf = new Map(setups.map((s) => [s.orgId, s]));
  const companies = dashboard.companies.filter((c) => !c.deletedAt).map((c) => ({ ...c, stage: stageOf(c, uses.get(c.id)?.has("quote_sent") ?? false, now), setup: setupOf.get(c.id) }));
  const stages = Object.fromEntries(STAGE_IDS.map((s) => [s, companies.filter((c) => c.stage === s).length])) as Record<Stage, number>;
  return { dashboard, now, companies, uses, shared, attention: needsAttention(companies, shared, now), stages };
});
