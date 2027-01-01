import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { requirePermission, withSession } from "@/auth/session";
import { KitchenPack } from "@/components/kitchen/kitchen-pack";
import { withMarkup } from "@/core/kitchen/parts";
import { clientPlan } from "@/core/kitchen/share";
import { can } from "@/core/roles";
import { id as uuid } from "@/core/schemas";
import { KitchenError, kitchenCompany, pricedKitchen } from "@/db/kitchens";
import { hasFeature } from "@/server/plan";

export const metadata: Metadata = { title: "Print kitchen" };

export default async function PrintKitchenPage({ params }: { params: Promise<{ id: string }> }) {
  const session = await requirePermission("projects.view");
  const { id } = await params;
  if (!uuid.safeParse(id).success || !(await hasFeature("floor_plans"))) notFound();
  const data = await withSession(session, async (tx) => ({ ...(await pricedKitchen(tx, session.orgId, id)), company: await kitchenCompany(tx, session.orgId) })).catch((error) => {
    if (error instanceof KitchenError) return null;
    throw error;
  });
  if (!data?.company) notFound();
  const { plan, pricing, company } = data;
  // Only what the client would pay leaves the server, never what things cost.
  const canPrice = can(session.role, "costs.view");
  return (
    <KitchenPack
      back={`/app/floor-plans/${plan.id}/kitchen`}
      company={company}
      name={plan.name}
      job={plan.clientName ?? plan.projectName ?? ""}
      date={plan.updatedAt}
      doc={clientPlan(plan.content)}
      parts={data.parts.map(({ pence, total, ...p }) => ({ ...p, sell: canPrice && pence !== null ? withMarkup(total, pricing.markupBps) : null }))}
      canPrice={canPrice}
    />
  );
}
