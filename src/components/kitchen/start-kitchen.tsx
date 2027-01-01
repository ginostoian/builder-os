"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { CookingPot } from "lucide-react";
import { startKitchenAction } from "@/app/app/floor-plans/kitchen-actions";
import { LOOKS } from "@/core/kitchen/finishes";
import { KITCHEN_LAYOUTS } from "@/core/kitchen/layouts";
import { PlanDetailsFields, type Details, type PlanLinks } from "@/components/floorplan/plan-details";
import { Field, control } from "@/components/app/form-fields";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { cn } from "@/lib/utils";
import { swatchStyle } from "./swatch-style";

const mm = (metres: string) => Math.round(Number.parseFloat(metres.replace(",", ".")) * 1_000);

/** From a room size to a finished-looking kitchen in one step. */
export function StartKitchenButton({ links, startOpen = false, projectId = "", clientId = "" }: { links: PlanLinks; startOpen?: boolean; projectId?: string; clientId?: string }) {
  const router = useRouter();
  const [details, setDetails] = useState<Details>({ name: "", projectId, clientId });
  const [size, setSize] = useState({ width: "4.2", depth: "3.6" });
  const [layout, setLayout] = useState<string>("l");
  const [look, setLook] = useState(LOOKS[0].id);
  const [error, setError] = useState("");
  const [pending, start] = useTransition();
  return (
    <Dialog defaultOpen={startOpen}>
      <DialogTrigger asChild>
        <Button variant="secondary">
          <CookingPot />
          Plan a kitchen
        </Button>
      </DialogTrigger>
      <DialogContent className="max-w-[600px]">
        <form
          className="flex flex-col gap-4"
          onSubmit={(e) => {
            e.preventDefault();
            setError("");
            start(async () => {
              try {
                const r = await startKitchenAction({ ...details, name: details.name.trim() || "New kitchen", width: mm(size.width), depth: mm(size.depth), layout, look });
                if (!r.ok) return setError(r.message);
                router.push(`/app/floor-plans/${r.id}/kitchen`);
              } catch {
                setError("That didn't work. Check your connection and try again.");
              }
            });
          }}
        >
          <div>
            <DialogTitle>Plan a kitchen</DialogTitle>
            <DialogDescription>Start with the room, and we&apos;ll lay out a kitchen to change. If you&apos;ve already drawn the room, open that plan and choose Kitchen planner.</DialogDescription>
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <PlanDetailsFields value={details} onChange={setDetails} links={links} placeholder="e.g. Kitchen, option A" />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <Field label="Room width (m)">
              <input className={control} inputMode="decimal" value={size.width} onChange={(e) => setSize({ ...size, width: e.target.value })} />
            </Field>
            <Field label="Room depth (m)">
              <input className={control} inputMode="decimal" value={size.depth} onChange={(e) => setSize({ ...size, depth: e.target.value })} />
            </Field>
          </div>
          <fieldset>
            <legend className="mb-1.5 text-[12.5px] font-medium">Layout</legend>
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
              {[...KITCHEN_LAYOUTS, { id: "empty", label: "Empty room" }].map((l) => (
                <button key={l.id} type="button" aria-pressed={layout === l.id} onClick={() => setLayout(l.id)} className={cn("rounded-lg px-2.5 py-2 text-left text-[12.5px] leading-tight font-medium", layout === l.id ? "shadow-[0_0_0_2px_var(--brand)]" : "text-ink-2 shadow-ring hover:bg-hover")}>
                  {l.label}
                </button>
              ))}
            </div>
          </fieldset>
          <fieldset>
            <legend className="mb-1.5 text-[12.5px] font-medium">Look</legend>
            <div className="grid grid-cols-3 gap-2">
              {LOOKS.map((l) => (
                <button key={l.id} type="button" aria-pressed={look === l.id} onClick={() => setLook(l.id)} className={cn("overflow-hidden rounded-lg text-left", look === l.id ? "shadow-[0_0_0_2px_var(--brand)]" : "shadow-ring")}>
                  <span className="flex h-9">
                    <span className="flex-[3]" style={swatchStyle(l.fronts.base)} />
                    <span className="flex-[2]" style={swatchStyle(l.fronts.wall ?? l.fronts.island ?? l.fronts.base)} />
                    <span className="flex-1" style={swatchStyle(l.worktop)} />
                    <span className="flex-1" style={swatchStyle(l.floor)} />
                  </span>
                  <span className="block px-2 py-1.5 text-[12px] leading-tight">{l.name}</span>
                </button>
              ))}
            </div>
          </fieldset>
          <p className="text-[12px] text-subtle">Add doors and windows next, and the units can be laid out again around them.</p>
          <div className="flex items-center gap-3">
            {error && <p role="alert" className="flex-1 text-danger">{error}</p>}
            <Button type="submit" disabled={pending} className="ml-auto">
              {pending ? "Laying it out…" : "Start planning"}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
