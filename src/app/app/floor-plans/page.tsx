import type { Metadata } from "next";
import Link from "next/link";
import { ChevronLeft, ChevronRight, Ruler, Search } from "lucide-react";
import { requirePermission, withSession } from "@/auth/session";
import { Panel, ScreenTitle } from "@/components/app/app-shell";
import { LiveAppShell } from "@/components/app/live-app-shell";
import { NewPlanButton } from "@/components/floorplan/new-plan";
import { PlanCard } from "@/components/floorplan/plan-card";
import { StartKitchenButton } from "@/components/kitchen/start-kitchen";
import { Button } from "@/components/ui/button";
import { can } from "@/core/roles";
import { clientOptions } from "@/db/clients";
import { costProjects } from "@/db/costs";
import { floorPlanTemplates, listFloorPlans } from "@/db/floorplans";
import { hasFeature } from "@/server/plan";

export const metadata: Metadata = { title: "Floor plans" };

type SearchParams = Promise<Record<"q" | "page" | "new" | "kitchen" | "project" | "client", string | string[] | undefined>>;
const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v) ?? "";

export default async function FloorPlansPage({ searchParams }: { searchParams: SearchParams }) {
  const session = await requirePermission("projects.view");
  // The shell shows the upgrade panel instead of the page.
  if (!(await hasFeature("floor_plans"))) return <LiveAppShell active="floorplans">{null}</LiveAppShell>;
  const raw = await searchParams;
  const search = one(raw.q).trim().slice(0, 100);
  const page = Math.max(1, Number.parseInt(one(raw.page), 10) || 1);
  const data = await withSession(session, async (tx) => ({
    list: await listFloorPlans(tx, session.orgId, { search, page }),
    templates: await floorPlanTemplates(tx, session.orgId),
    projects: await costProjects(tx, session.orgId),
    clients: await clientOptions(tx, session.orgId),
  }));
  const links = { projects: data.projects.map(({ id, name }) => ({ id, name })), clients: data.clients.map(({ id, name }) => ({ id, name })) };
  const project = links.projects.find((p) => p.id === one(raw.project))?.id;
  const client = links.clients.find((c) => c.id === one(raw.client))?.id;
  const canEdit = can(session.role, "projects.edit");
  const href = (p: number) => `/app/floor-plans?${new URLSearchParams({ ...(search && { q: search }), page: String(p) })}`;
  const create = canEdit && (
    <>
    <StartKitchenButton key={`kitchen-${project ?? client ?? ""}`} links={links} startOpen={one(raw.kitchen) === "1"} projectId={project} clientId={client} />
    <NewPlanButton key={project ?? client ?? ""} links={links} templates={data.templates.map(({ id, name, content }) => ({ id, name, content }))} startOpen={one(raw.new) === "1"} projectId={project} clientId={client} />
    </>
  );

  return (
    <LiveAppShell active="floorplans" crumbs={["Floor plans", "All plans"]}>
      <div className="flex min-w-0 flex-1 flex-col gap-4 overflow-auto bg-surface-2 px-4 py-5 lg:px-6">
        <ScreenTitle title="Floor plans" subtitle="Draw rooms to scale, try layouts, and send them out with your quotes.">
          {can(session.role, "quotes.edit") && (
            <Button variant="ghost" asChild>
              <Link href="/app/floor-plans/ranges">Kitchen ranges</Link>
            </Button>
          )}
          {create}
        </ScreenTitle>
        {(data.list.plans.length > 0 || search) && (
          <form action="/app/floor-plans" role="search" className="relative w-full sm:max-w-[360px]">
            <Search className="pointer-events-none absolute top-1/2 left-2.5 size-3.5 -translate-y-1/2 text-subtle" />
            <input name="q" type="search" defaultValue={search} placeholder="Search by plan, project or client" aria-label="Search floor plans" maxLength={100} className="h-[34px] w-full rounded-md bg-card pr-2.5 pl-8 shadow-ring outline-none placeholder:text-subtle focus-visible:shadow-[0_0_0_1.5px_var(--ink),0_0_0_4px_var(--halo)]" />
          </form>
        )}
        {data.list.plans.length === 0 ? (
          <Panel className="flex flex-col items-center gap-2 px-6 py-14 text-center">
            <Ruler className="size-6 text-subtle" strokeWidth={1.5} />
            {search ? (
              <>
                <p className="font-medium">Nothing matches that.</p>
                <Link href="/app/floor-plans" className="text-ink-2 underline underline-offset-2 hover:text-ink">
                  Show all plans
                </Link>
              </>
            ) : (
              <>
                <p className="font-medium">No floor plans yet</p>
                <p className="max-w-[400px] text-subtle">Draw a room in a couple of minutes, or start from a ready-made bathroom, kitchen or house and change the sizes.</p>
              </>
            )}
          </Panel>
        ) : (
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-3">
            {data.list.plans.map((p) => (
              <PlanCard key={p.id} plan={p} />
            ))}
          </div>
        )}
        {(page > 1 || data.list.hasMore) && (
          <div className="flex items-center justify-end gap-2">
            <span className="text-subtle">Page {page}</span>
            {page > 1 && (
              <Button variant="secondary" size="icon" asChild>
                <Link href={href(page - 1)} aria-label="Previous page">
                  <ChevronLeft />
                </Link>
              </Button>
            )}
            {data.list.hasMore && (
              <Button variant="secondary" size="icon" asChild>
                <Link href={href(page + 1)} aria-label="Next page">
                  <ChevronRight />
                </Link>
              </Button>
            )}
          </div>
        )}
        {data.templates.length > 0 && !search && page === 1 && (
          <section className="mt-3 flex flex-col gap-3">
            <div>
              <h2 className="text-[13.5px] font-semibold">Your templates</h2>
              <p className="text-subtle">Starting points for new plans. Open one to change it.</p>
            </div>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-3">
              {data.templates.map((p) => (
                <PlanCard key={p.id} plan={p} />
              ))}
            </div>
          </section>
        )}
      </div>
    </LiveAppShell>
  );
}
