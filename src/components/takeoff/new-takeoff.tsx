"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Plus } from "lucide-react";
import { createTakeoffAction } from "@/app/app/takeoffs/actions";
import { PlanDetailsFields, type Details, type PlanLinks } from "@/components/floorplan/plan-details";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogTitle, DialogTrigger } from "@/components/ui/dialog";

export function NewTakeoffButton({ links, startOpen = false, projectId = "", clientId = "" }: { links: PlanLinks; startOpen?: boolean; projectId?: string; clientId?: string }) {
  const router = useRouter();
  const [open, setOpen] = useState(startOpen);
  const [details, setDetails] = useState<Details>({ name: "", projectId, clientId });
  const [error, setError] = useState("");
  const [pending, start] = useTransition();
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button>
          <Plus />
          New takeoff
        </Button>
      </DialogTrigger>
      <DialogContent>
        <form
          className="flex flex-col gap-4"
          onSubmit={(e) => {
            e.preventDefault();
            setError("");
            start(async () => {
              const r = await createTakeoffAction({ ...details, name: details.name.trim() || "New takeoff" }).catch(() => ({
                ok: false as const,
                message: "Couldn't create it. Check your connection and try again.",
              }));
              if (!r.ok) return setError(r.message);
              router.push(`/app/takeoffs/${r.id}`);
            });
          }}
        >
          <div>
            <DialogTitle>New takeoff</DialogTitle>
            <DialogDescription>One for each job. You add the drawings next.</DialogDescription>
          </div>
          <PlanDetailsFields value={details} onChange={setDetails} links={links} error={error || undefined} placeholder="e.g. Rear extension, 14 Elm Road" />
          <Button type="submit" disabled={pending} className="self-end">
            {pending ? "Creating…" : "Create takeoff"}
          </Button>
        </form>
      </DialogContent>
    </Dialog>
  );
}
