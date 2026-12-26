import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { requirePermission, withSession } from "@/auth/session";
import { LiveAppShell } from "@/components/app/live-app-shell";
import { FloorPlanEditor } from "@/components/floorplan/floor-plan-editor";
import { can } from "@/core/roles";
import { id as uuid } from "@/core/schemas";
import { clientOptions } from "@/db/clients";
import { costProjects } from "@/db/costs";
import { getFloorPlan, quotesWithPlan } from "@/db/floorplans";
import { hasFeature } from "@/server/plan";

export const metadata: Metadata = { title: "Floor plan" };

export default async function FloorPlanPage({ params }: { params: Promise<{ id: string }> }) {
  // Everyone who can open the office app can edit plans, so there's no read-only view.
  const session = await requirePermission("projects.edit");
  const { id } = await params;
  if (!uuid.safeParse(id).success) notFound();
  if (!(await hasFeature("floor_plans"))) return <LiveAppShell active="floorplans">{null}</LiveAppShell>;
  const data = await withSession(session, async (tx) => {
    const plan = await getFloorPlan(tx, session.orgId, id);
    return plan && { plan, projects: await costProjects(tx, session.orgId), clients: await clientOptions(tx, session.orgId, plan.clientId ?? undefined), quotes: can(session.role, "quotes.edit") ? await quotesWithPlan(tx, session.orgId, id) : null };
  });
  if (!data) notFound();
  const { plan } = data;
  return (
    <LiveAppShell active="floorplans" crumbs={["Floor plans", plan.name]}>
      <FloorPlanEditor
        key={plan.id}
        plan={{ id: plan.id, name: plan.name, projectId: plan.projectId, projectName: plan.projectName, clientId: plan.clientId, clientName: plan.clientName, isTemplate: plan.isTemplate, revision: plan.revision, content: plan.content }}
        quotes={data.quotes}
        links={{ projects: data.projects.map(({ id, name }) => ({ id, name })), clients: data.clients.map(({ id, name }) => ({ id, name })) }}
      />
    </LiveAppShell>
  );
}
