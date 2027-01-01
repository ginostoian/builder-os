import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { requirePermission, withSession } from "@/auth/session";
import { LiveAppShell } from "@/components/app/live-app-shell";
import { KitchenPlanner } from "@/components/kitchen/kitchen-editor";
import { NO_PRICES } from "@/core/kitchen/parts";
import { can } from "@/core/roles";
import { id as uuid } from "@/core/schemas";
import { getFloorPlan } from "@/db/floorplans";
import { kitchenExtras, listRanges } from "@/db/kitchens";
import { appOrigin } from "@/server/origin";
import { hasFeature } from "@/server/plan";

export const metadata: Metadata = { title: "Kitchen planner" };

export default async function KitchenPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ show?: string | string[] }> }) {
  const session = await requirePermission("projects.edit");
  const [{ id }, { show }] = await Promise.all([params, searchParams]);
  if (!uuid.safeParse(id).success) notFound();
  if (!(await hasFeature("floor_plans"))) return <LiveAppShell active="floorplans">{null}</LiveAppShell>;
  const data = await withSession(session, async (tx) => {
    const plan = await getFloorPlan(tx, session.orgId, id);
    return plan && { plan, extras: await kitchenExtras(tx, session.orgId, id), ranges: await listRanges(tx, session.orgId) };
  });
  if (!data) notFound();
  const { plan, extras } = data;
  // What things cost only reaches the people who may see costs.
  const costs = can(session.role, "costs.view");
  return (
    <LiveAppShell active="floorplans" crumbs={["Floor plans", `${plan.name}: kitchen`]}>
      <KitchenPlanner
        key={plan.id}
        plan={{ id: plan.id, name: plan.name, clientId: plan.clientId, isTemplate: plan.isTemplate, revision: plan.revision, content: plan.content }}
        ranges={costs ? data.ranges : data.ranges.map((r) => ({ ...r, prices: {} }))}
        pricing={costs ? extras.pricing : NO_PRICES}
        share={extras.share}
        shared={extras.token && extras.sharedAt ? { url: `${await appOrigin()}/kitchen/${extras.token}`, at: extras.sharedAt } : null}
        feedback={extras.feedback}
        canPrice={can(session.role, "quotes.edit")}
        showPrices={costs}
        showReplies={show === "replies"}
      />
    </LiveAppShell>
  );
}
