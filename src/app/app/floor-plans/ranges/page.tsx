import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Plus, SwatchBook } from "lucide-react";
import { requirePermission, withSession } from "@/auth/session";
import { Panel, ScreenTitle } from "@/components/app/app-shell";
import { LiveAppShell } from "@/components/app/live-app-shell";
import { RangeEditor } from "@/components/kitchen/range-editor";
import { swatchStyle } from "@/components/kitchen/swatch-style";
import { Button } from "@/components/ui/button";
import { id as uuid } from "@/core/schemas";
import { listRanges } from "@/db/kitchens";
import { hasFeature } from "@/server/plan";

export const metadata: Metadata = { title: "Kitchen ranges" };

export default async function RangesPage({ searchParams }: { searchParams: Promise<{ edit?: string | string[] }> }) {
  const session = await requirePermission("quotes.edit");
  if (!(await hasFeature("floor_plans"))) return <LiveAppShell active="floorplans">{null}</LiveAppShell>;
  const { edit } = await searchParams;
  const ranges = await withSession(session, (tx) => listRanges(tx, session.orgId));
  const open = typeof edit === "string" ? (edit === "new" ? null : ranges.find((r) => uuid.safeParse(edit).success && r.id === edit)) : undefined;
  if (typeof edit === "string" && open === undefined) notFound();
  return (
    <LiveAppShell active="floorplans" crumbs={["Floor plans", "Kitchen ranges"]}>
      <div className="flex min-w-0 flex-1 flex-col gap-4 overflow-auto bg-surface-2 px-4 pt-5 lg:px-6">
        {open !== undefined ? (
          <div className="mx-auto flex w-full max-w-[920px] flex-col gap-4">
            <ScreenTitle title={open ? open.name : "New kitchen range"} subtitle="The doors, worktops and handles one supplier sells, with their codes and what you pay." />
            <RangeEditor key={edit as string} range={open} />
          </div>
        ) : (
          <>
            <ScreenTitle title="Kitchen ranges" subtitle="Your suppliers' doors, worktops and prices, ready to use in every kitchen you plan.">
              <Button asChild>
                <Link href="/app/floor-plans/ranges?edit=new">
                  <Plus />
                  New range
                </Link>
              </Button>
            </ScreenTitle>
            {ranges.length === 0 ? (
              <Panel className="flex flex-col items-center gap-2 px-6 py-14 text-center">
                <SwatchBook className="size-6 text-subtle" strokeWidth={1.5} />
                <p className="font-medium">No ranges yet</p>
                <p className="max-w-[420px] text-subtle">You can plan kitchens without one. Add a range when you buy from the same supplier often, and its colours, codes and prices fill themselves in.</p>
              </Panel>
            ) : (
              <ul className="grid gap-3 pb-5 sm:grid-cols-2 xl:grid-cols-3">
                {ranges.map((r) => {
                  const looks = [...r.finishes.fronts, ...r.finishes.worktops, ...r.finishes.floors].slice(0, 8);
                  return (
                    <li key={r.id}>
                      <Link href={`/app/floor-plans/ranges?edit=${r.id}`} className="block overflow-hidden rounded-xl bg-card shadow-ring hover:bg-hover">
                        <span className="flex h-14 bg-muted">{looks.map((x, i) => <span key={i} className="flex-1" style={swatchStyle(x)} />)}</span>
                        <span className="block px-4 py-3">
                          <span className="block font-medium">{r.name}</span>
                          <span className="block text-[12.5px] text-subtle">{[r.supplier, r.finishes.fronts.length === 1 ? "1 door" : `${r.finishes.fronts.length} doors`, `${Object.keys(r.prices).length} prices`].filter(Boolean).join(" · ")}</span>
                        </span>
                      </Link>
                    </li>
                  );
                })}
              </ul>
            )}
          </>
        )}
      </div>
    </LiveAppShell>
  );
}
