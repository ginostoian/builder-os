"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Plus } from "lucide-react";
import { createFloorPlanAction } from "@/app/app/floor-plans/actions";
import type { PlanDoc } from "@/core/floorplan/plan";
import { STARTERS } from "@/core/floorplan/templates";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { cn } from "@/lib/utils";
import { PlanDetailsFields, type Details, type PlanLinks } from "./plan-details";
import { PlanSvg } from "./plan-svg";

const READY = STARTERS.map((s) => ({ from: `starter:${s.id}`, name: s.name, description: s.description, content: s.build() }));

function Choice({ name, description, content, active, onClick }: { name: string; description?: string; content: PlanDoc | null; active: boolean; onClick: () => void }) {
  return (
    <button type="button" aria-pressed={active} onClick={onClick} className={cn("flex flex-col gap-2 rounded-xl bg-card p-2.5 text-left", active ? "shadow-[0_0_0_2px_var(--brand)]" : "shadow-ring hover:bg-hover")}>
      <span className="flex h-[92px] w-full items-center justify-center rounded-lg bg-surface-2">{content ? <PlanSvg doc={content} width={130} height={80} className="h-[80px] w-[88%]" /> : <Plus className="size-5 text-subtle" />}</span>
      <span>
        <span className="block text-[12.5px] leading-tight font-medium">{name}</span>
        {description && <span className="mt-0.5 block text-[11.5px] leading-snug text-subtle">{description}</span>}
      </span>
    </button>
  );
}

/** Choose what to start from, name it, and open the editor. */
export function NewPlanButton({ links, templates, startOpen = false, projectId = "", clientId = "" }: { links: PlanLinks; templates: { id: string; name: string; content: PlanDoc }[]; startOpen?: boolean; projectId?: string; clientId?: string }) {
  const router = useRouter();
  const [open, setOpen] = useState(startOpen);
  const [from, setFrom] = useState("blank");
  const [details, setDetails] = useState<Details>({ name: "", projectId, clientId });
  const [error, setError] = useState("");
  const [pending, start] = useTransition();
  const suggested = [...READY, ...templates.map((t) => ({ from: `plan:${t.id}`, name: t.name }))].find((c) => c.from === from)?.name ?? "New floor plan";

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button>
          <Plus />
          New floor plan
        </Button>
      </DialogTrigger>
      <DialogContent className="flex max-h-[calc(100dvh-32px)] max-w-[720px] flex-col p-0">
        <form
          className="flex min-h-0 flex-1 flex-col"
          onSubmit={(e) => {
            e.preventDefault();
            setError("");
            start(async () => {
              const r = await createFloorPlanAction({ ...details, name: details.name.trim() || suggested, from });
              if (!r.ok) return setError(r.message);
              router.push(`/app/floor-plans/${r.id}`);
            });
          }}
        >
          <div className="min-h-0 flex-1 overflow-auto p-6 pb-4">
            <DialogTitle>New floor plan</DialogTitle>
            <DialogDescription>Start from an empty page, or from something close and change it.</DialogDescription>
            {templates.length > 0 && <h3 className="mt-4 mb-2 text-[12.5px] font-medium">Your templates</h3>}
            {templates.length > 0 && (
              <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                {templates.map((t) => (
                  <Choice key={t.id} name={t.name} content={t.content} active={from === `plan:${t.id}`} onClick={() => setFrom(`plan:${t.id}`)} />
                ))}
              </div>
            )}
            <h3 className="mt-4 mb-2 text-[12.5px] font-medium">Ready-made</h3>
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
              <Choice name="Blank" description="Draw it from scratch" content={null} active={from === "blank"} onClick={() => setFrom("blank")} />
              {READY.map((s) => (
                <Choice key={s.from} {...s} active={from === s.from} onClick={() => setFrom(s.from)} />
              ))}
            </div>
            <div className="mt-5 grid gap-3 sm:grid-cols-2">
              <PlanDetailsFields value={details} onChange={setDetails} links={links} />
            </div>
          </div>
          <div className="flex flex-none items-center justify-end gap-3 border-t border-hairline px-6 py-3.5">
            {error && <p role="alert" className="flex-1 text-danger">{error}</p>}
            <Button type="submit" disabled={pending}>
              {pending ? "Creating…" : "Create plan"}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
