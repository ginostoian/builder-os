import type { Metadata } from "next";
import Link from "next/link";
import { ChevronLeft, ChevronRight, DraftingCompass, Search } from "lucide-react";
import { requirePermission, withSession } from "@/auth/session";
import { Panel, ScreenTitle } from "@/components/app/app-shell";
import { LiveAppShell } from "@/components/app/live-app-shell";
import { NewTakeoffButton } from "@/components/takeoff/new-takeoff";
import { TakeoffList } from "@/components/takeoff/takeoff-list";
import { Button } from "@/components/ui/button";
import { can } from "@/core/roles";
import { clientOptions } from "@/db/clients";
import { costProjects } from "@/db/costs";
import { listTakeoffs } from "@/db/takeoffs";
import { hasFeature } from "@/server/plan";

export const metadata: Metadata = { title: "Takeoffs" };

type SearchParams = Promise<Record<"q" | "page" | "new" | "project" | "client", string | string[] | undefined>>;
const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v) ?? "";

export default async function TakeoffsPage({ searchParams }: { searchParams: SearchParams }) {
  const session = await requirePermission("projects.view");
  // The shell shows the upgrade panel instead of the page.
  if (!(await hasFeature("takeoffs"))) return <LiveAppShell active="takeoffs">{null}</LiveAppShell>;
  const raw = await searchParams;
  const search = one(raw.q).trim().slice(0, 100);
  const page = Math.max(1, Number.parseInt(one(raw.page), 10) || 1);
  const data = await withSession(session, async (tx) => ({
    list: await listTakeoffs(tx, session.orgId, { search, page }),
    projects: await costProjects(tx, session.orgId),
    clients: await clientOptions(tx, session.orgId),
  }));
  const links = { projects: data.projects.map(({ id, name }) => ({ id, name })), clients: data.clients.map(({ id, name }) => ({ id, name })) };
  const project = links.projects.find((p) => p.id === one(raw.project))?.id;
  const client = links.clients.find((c) => c.id === one(raw.client))?.id;
  const href = (p: number) => `/app/takeoffs?${new URLSearchParams({ ...(search && { q: search }), page: String(p) })}`;

  return (
    <LiveAppShell active="takeoffs" crumbs={["Takeoffs", "All takeoffs"]}>
      <div className="flex min-w-0 flex-1 flex-col gap-4 overflow-auto bg-surface-2 px-4 py-5 lg:px-6">
        <ScreenTitle title="Takeoffs" subtitle="Measure from the architect's drawings, and send the quantities to a quote.">
          {can(session.role, "projects.edit") && (
            <NewTakeoffButton key={project ?? client ?? ""} links={links} startOpen={one(raw.new) === "1"} projectId={project} clientId={client} />
          )}
        </ScreenTitle>
        {(data.list.takeoffs.length > 0 || search) && (
          <form action="/app/takeoffs" role="search" className="relative w-full sm:max-w-[360px]">
            <Search className="pointer-events-none absolute top-1/2 left-2.5 size-3.5 -translate-y-1/2 text-subtle" />
            <input
              name="q"
              type="search"
              defaultValue={search}
              placeholder="Search by takeoff, project or client"
              aria-label="Search takeoffs"
              maxLength={100}
              className="h-[34px] w-full rounded-md bg-card pr-2.5 pl-8 shadow-ring outline-none placeholder:text-subtle focus-visible:shadow-[0_0_0_1.5px_var(--ink),0_0_0_4px_var(--halo)]"
            />
          </form>
        )}
        {data.list.takeoffs.length > 0 ? (
          <TakeoffList takeoffs={data.list.takeoffs} />
        ) : (
          <Panel className="flex flex-col items-center gap-2 px-6 py-14 text-center">
            <DraftingCompass className="size-6 text-subtle" strokeWidth={1.5} />
            {search ? (
              <>
                <p className="font-medium">Nothing matches that.</p>
                <Link href="/app/takeoffs" className="text-ink-2 underline underline-offset-2 hover:text-ink">
                  Show all takeoffs
                </Link>
              </>
            ) : (
              <>
                <p className="font-medium">No takeoffs yet</p>
                <p className="max-w-[440px] text-subtle">
                  Upload a PDF drawing, set its scale, and trace the walls, floors and roofs. Trace a wall once and price its boarding, skim, paint and skirting together.
                </p>
              </>
            )}
          </Panel>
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
      </div>
    </LiveAppShell>
  );
}
