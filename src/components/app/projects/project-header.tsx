"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { CalendarDays, FileSpreadsheet, HardHat, MapPin, Settings2, Trash2, User } from "lucide-react";
import { deleteProjectAction, updateProjectAction } from "@/app/app/projects/actions";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { formatAddress } from "@/core/clients";
import { PROJECT_STATUSES, PROJECT_STATUS_LABEL, type ProjectStatus } from "@/core/projects";
import type { Address } from "@/core/schemas";
import { cn } from "@/lib/utils";
import { ProjectForm, type ProjectFormValues } from "./project-form";
import { PROJECT_TONE, PROJECT_VIEWS, shortDay, type Member, type ProjectView } from "./types";


const STATUS_STYLE: Record<string, string> = {
  blue: "bg-info-soft text-info",
  green: "bg-success-soft text-success",
  amber: "bg-warning-soft text-warning",
  muted: "bg-muted text-ink-2",
  grey: "bg-line text-ink-2",
};

/** Name, status (changeable in place), the essentials, and the view tabs. */
export function ProjectHeader({
  projectId,
  view,
  values,
  clientId,
  clientName,
  managerName,
  quote,
  counts,
  canEdit,
  showCosts,
  showContracts,
  clients,
  members,
}: {
  projectId: string;
  view: ProjectView;
  values: ProjectFormValues;
  clientId: string;
  clientName: string;
  managerName: string | null;
  quote: { id: string; ref: string } | null;
  counts: { diary: number; files: number; late: number; snags: number };
  canEdit: boolean;
  /** Costs are for people who see prices. */
  showCosts: boolean;
  showContracts: boolean;
  clients: { id: string; name: string; address: Address | null }[];
  members: Member[];
}) {
  const router = useRouter();
  const [pending, startTransition] = React.useTransition();
  const [open, setOpen] = React.useState(false);
  const [confirmDelete, setConfirmDelete] = React.useState(false);
  const [deleteError, setDeleteError] = React.useState("");
  const [statusError, setStatusError] = React.useState("");
  const tone = STATUS_STYLE[PROJECT_TONE[values.status]] ?? STATUS_STYLE.grey;

  return (
    <div className="flex-none border-b border-hairline bg-card">
      <div className="flex flex-wrap items-start gap-4 px-4 pt-[18px] lg:px-6">
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2.5">
            <h1 className="truncate text-[19px] font-semibold tracking-[-0.02em]">{values.name}</h1>
            {canEdit ? (
              <select
                aria-label="Project status"
                value={values.status}
                disabled={pending}
                onChange={(e) =>
                  startTransition(async () => {
                    setStatusError("");
                    const r = await updateProjectAction(projectId, {
                      ...values,
                      status: e.target.value as ProjectStatus,
                      startDate: values.startDate ?? undefined,
                      endDate: values.endDate ?? undefined,
                      managerMemberId: values.managerMemberId ?? undefined,
                      siteAddress: values.siteAddress ?? undefined,
                    });
                    if (!r.ok) setStatusError(r.message);
                    router.refresh();
                  })
                }
                className={cn("h-6 cursor-pointer appearance-none rounded-full border-0 px-2.5 text-[11.5px] font-medium outline-none", tone)}
              >
                {PROJECT_STATUSES.map((s) => (
                  <option key={s} value={s}>
                    {PROJECT_STATUS_LABEL[s]}
                  </option>
                ))}
              </select>
            ) : (
              <span className={cn("rounded-full px-2.5 py-0.5 text-[11.5px] font-medium", tone)}>{PROJECT_STATUS_LABEL[values.status]}</span>
            )}
          </div>
          {statusError && <p role="alert" className="mt-1.5 max-w-[70ch] text-danger">{statusError}</p>}
          <div className="mt-1 flex flex-wrap gap-x-3.5 gap-y-1 text-subtle">
            <Link href={`/app/clients/${clientId}`} className="flex items-center gap-[5px] hover:text-ink">
              <User className="size-[13px]" />
              {clientName}
            </Link>
            {values.siteAddress && (
              <span className="flex min-w-0 items-center gap-[5px]">
                <MapPin className="size-[13px] flex-none" />
                <span className="truncate">{formatAddress(values.siteAddress)}</span>
              </span>
            )}
            {(values.startDate || values.endDate) && (
              <span className="flex items-center gap-[5px]">
                <CalendarDays className="size-[13px]" />
                {values.startDate ? shortDay(values.startDate) : "?"} – {values.endDate ? shortDay(values.endDate) : "?"}
              </span>
            )}
            {managerName && (
              <span className="flex items-center gap-[5px]">
                <HardHat className="size-[13px]" />
                {managerName}
              </span>
            )}
            {quote && (
              <Link href={`/app/quotes/${quote.id}`} className="flex items-center gap-[5px] hover:text-ink">
                <FileSpreadsheet className="size-[13px]" />
                {quote.ref}
              </Link>
            )}
          </div>
        </div>
        {canEdit && (
          <Dialog
            open={open}
            onOpenChange={(o) => {
              setOpen(o);
              setConfirmDelete(false);
            }}
          >
            <DialogTrigger asChild>
              <Button variant="secondary">
                <Settings2 className="text-ink-2" />
                Details
              </Button>
            </DialogTrigger>
            <DialogContent className="max-w-[620px]">
              <DialogTitle>Project details</DialogTitle>
              <DialogDescription className="sr-only">Name, client, dates, who runs it and what the client sees.</DialogDescription>
              <div className="mt-3">
                <ProjectForm
                  projectId={projectId}
                  initial={values}
                  clients={clients}
                  members={members}
                  onDone={() => {
                    setOpen(false);
                    router.refresh();
                  }}
                  onCancel={() => setOpen(false)}
                />
              </div>
              <div className="mt-5 flex items-center gap-2 border-t border-hairline pt-4">
                <span className="flex-1 text-[12.5px] text-subtle">Deleting removes its tasks, diary and files for good. The quote and invoices stay.</span>
                <Button
                  variant={confirmDelete ? "destructive" : "ghost"}
                  disabled={pending}
                  onClick={() => {
                    if (!confirmDelete) return setConfirmDelete(true);
                    startTransition(async () => {
                      const r = await deleteProjectAction(projectId);
                      if (r && !r.ok) setDeleteError(r.message);
                    });
                  }}
                >
                  <Trash2 />
                  {confirmDelete ? "Delete project for good" : "Delete project"}
                </Button>
              </div>
              {deleteError && <p role="alert" className="mt-2 text-danger">{deleteError}</p>}
            </DialogContent>
          </Dialog>
        )}
      </div>
      <nav className="flex gap-5 overflow-x-auto px-4 pt-3 lg:px-6" aria-label="Project views">
        {PROJECT_VIEWS.filter((v) => (v.key !== "costs" || showCosts) && (v.key !== "contracts" || showContracts)).map((v) => (
          <Link
            key={v.key}
            href={v.key === "overview" ? `/app/projects/${projectId}` : `/app/projects/${projectId}?view=${v.key}`}
            aria-current={view === v.key ? "page" : undefined}
            className={cn("-mb-px flex flex-none items-center gap-1.5 border-b-2 pb-2.5 font-medium whitespace-nowrap", view === v.key ? "border-ink text-ink" : "border-transparent text-subtle hover:text-ink-2")}
          >
            {v.label}
            {v.key === "diary" && counts.diary > 0 && <span className="text-[11px] text-subtle tabular">{counts.diary}</span>}
            {v.key === "snags" && counts.snags > 0 && <span className="rounded-full bg-warning-soft px-1.5 text-[10.5px] text-warning tabular">{counts.snags}</span>}
            {v.key === "files" && counts.files > 0 && <span className="text-[11px] text-subtle tabular">{counts.files}</span>}
            {v.key === "board" && counts.late > 0 && <span className="rounded-full bg-danger-soft px-1.5 text-[10.5px] text-danger tabular">{counts.late} late</span>}
          </Link>
        ))}
      </nav>
    </div>
  );
}
