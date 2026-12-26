import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ChevronLeft } from "lucide-react";
import { requirePermission, withSession } from "@/auth/session";
import { PrintButton } from "@/components/app/costs/print-button";
import { PlanSheet } from "@/components/floorplan/plan-sheet";
import { id as uuid } from "@/core/schemas";
import { getFloorPlan } from "@/db/floorplans";
import { hasFeature } from "@/server/plan";

export const metadata: Metadata = { title: "Print floor plan" };

export default async function PrintFloorPlanPage({ params }: { params: Promise<{ id: string }> }) {
  const session = await requirePermission("projects.view");
  const { id } = await params;
  if (!uuid.safeParse(id).success || !(await hasFeature("floor_plans"))) notFound();
  const plan = await withSession(session, (tx) => getFloorPlan(tx, session.orgId, id));
  if (!plan) notFound();
  return (
    <div className="min-h-screen bg-muted text-[13.5px] dark:bg-background print:bg-white">
      <header className="flex h-[60px] items-center gap-3 border-b border-hairline bg-card px-4 sm:px-10 print:hidden">
        <Link href={`/app/floor-plans/${plan.id}`} className="flex min-w-0 items-center gap-1 text-ink-2 hover:text-ink">
          <ChevronLeft className="size-4 flex-none" />
          <span className="truncate">{plan.name}</span>
        </Link>
        <span className="flex-1" />
        <PrintButton />
      </header>
      <main className="mx-auto max-w-[1120px] px-4 py-6 sm:py-8 print:max-w-none print:p-0">
        <PlanSheet company={session.orgName} name={plan.name} job={[plan.projectName, plan.clientName].filter(Boolean).join(" · ")} updatedAt={plan.updatedAt} doc={plan.content} />
      </main>
    </div>
  );
}
