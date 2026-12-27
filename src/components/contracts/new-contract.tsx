"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { FileText, Loader2, Plus, Upload } from "lucide-react";
import { createContractAction, uploadContractAction } from "@/app/app/contracts/actions";
import { Field, control } from "@/components/app/form-fields";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import type { ContractKind } from "@/core/contracts/doc";
import { READY_MADE } from "@/core/contracts/templates";
import { MAX_FILE_BYTES } from "@/core/files";
import { cn } from "@/lib/utils";
import { LegalNote } from "./legal-note";

export type ProjectOption = { id: string; name: string; clientKind: ContractKind };
export type TemplateOption = { id: string; name: string; kind: ContractKind };

function Choice({ name, description, suggested, active, onClick }: { name: string; description: string; suggested?: boolean; active: boolean; onClick: () => void }) {
  return (
    <button type="button" aria-pressed={active} onClick={onClick} className={cn("flex gap-3 rounded-xl bg-card px-3.5 py-3 text-left", active ? "shadow-[0_0_0_2px_var(--brand)]" : "shadow-ring hover:bg-hover")}>
      <FileText className="mt-0.5 size-4 flex-none text-subtle" />
      <span className="min-w-0">
        <span className="flex flex-wrap items-center gap-x-2 text-[13px] font-medium">
          {name}
          {suggested && <span className="rounded-full bg-brand-soft px-1.5 text-[11px] text-brand-ink">Fits this client</span>}
        </span>
        <span className="mt-0.5 block text-[12px] leading-snug text-subtle">{description}</span>
      </span>
    </button>
  );
}

/** Choose the project and what to start from. The right ready-made contract for the client is picked for them. */
export function NewContractButton({ projects, templates, projectId = "", startOpen = false }: { projects: ProjectOption[]; templates: TemplateOption[]; projectId?: string; startOpen?: boolean }) {
  const router = useRouter();
  const [open, setOpen] = React.useState(startOpen);
  const [project, setProject] = React.useState(projectId);
  const [picked, setPicked] = React.useState<string>();
  const [error, setError] = React.useState("");
  const [pending, start] = React.useTransition();
  const kind = projects.find((p) => p.id === project)?.clientKind;
  const from = picked ?? `ready:${kind ?? "homeowner"}`;
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button>
          <Plus />
          New contract
        </Button>
      </DialogTrigger>
      <DialogContent className="flex max-h-[calc(100dvh-32px)] max-w-[620px] flex-col p-0">
        <form
          className="flex min-h-0 flex-1 flex-col"
          onSubmit={(e) => {
            e.preventDefault();
            setError("");
            start(async () => {
              const r = await createContractAction({ projectId: project, from });
              if (!r.ok) return setError(r.message);
              router.push(`/app/contracts/${r.id}`);
            });
          }}
        >
          <div className="min-h-0 flex-1 overflow-auto p-6 pb-4">
            <DialogTitle>New contract</DialogTitle>
            <DialogDescription>It&apos;s already written. We fill in the client, the job, the work and the price, and you change what you like.</DialogDescription>
            {!projectId && (
              <Field label="Project" className="mt-4" hint={projects.length ? undefined : "Add a project first: a contract belongs to one."}>
                <select className={control} value={project} onChange={(e) => setProject(e.target.value)} required>
                  <option value="">Choose a project</option>
                  {projects.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name}
                    </option>
                  ))}
                </select>
              </Field>
            )}
            <h3 className="mt-4 mb-2 text-[12.5px] font-medium">Ready-made</h3>
            <div className="grid gap-2 sm:grid-cols-2">
              {(["homeowner", "business"] as const).map((k) => (
                <Choice key={k} name={READY_MADE[k].name} description={READY_MADE[k].description} suggested={kind === k} active={from === `ready:${k}`} onClick={() => setPicked(`ready:${k}`)} />
              ))}
            </div>
            <h3 className="mt-4 mb-2 text-[12.5px] font-medium">Yours</h3>
            <div className="grid gap-2 sm:grid-cols-2">
              {templates.map((t) => (
                <Choice key={t.id} name={t.name} description={`Your template, for ${t.kind === "homeowner" ? "homeowners" : "businesses"}`} active={from === `template:${t.id}`} onClick={() => setPicked(`template:${t.id}`)} />
              ))}
              <Choice name="Blank" description="Write it yourself" active={from === "blank"} onClick={() => setPicked("blank")} />
            </div>
            <LegalNote className="mt-4" />
          </div>
          <div className="flex flex-none items-center justify-end gap-3 border-t border-hairline px-6 py-3.5">
            {error && <p role="alert" className="flex-1 text-danger">{error}</p>}
            <Button type="submit" disabled={pending || !project}>
              {pending ? "Creating…" : "Create contract"}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}

/** Turn a contract they already use into a template. */
export function UploadContractButton({ aiReads, pictures }: { /** An AI service helps to read it. */ aiReads: boolean; pictures: boolean }) {
  const router = useRouter();
  const [open, setOpen] = React.useState(false);
  const [file, setFile] = React.useState<File | null>(null);
  const [error, setError] = React.useState("");
  const [pending, start] = React.useTransition();
  return (
    <Dialog open={open} onOpenChange={(o) => !pending && setOpen(o)}>
      <DialogTrigger asChild>
        <Button variant="secondary">
          <Upload className="text-ink-2" />
          Upload yours
        </Button>
      </DialogTrigger>
      <DialogContent className="max-w-[480px]">
        <DialogTitle>Use a contract you already have</DialogTitle>
        <DialogDescription>We&apos;ll turn it into a template you can edit, and use for every job after that.</DialogDescription>
        <form
          className="mt-4 flex flex-col gap-3.5"
          onSubmit={(e) => {
            e.preventDefault();
            if (!file) return;
            if (file.size > MAX_FILE_BYTES) return setError("That file is over 4 MB. Save a smaller copy, or remove the pictures from it, and try again.");
            setError("");
            const form = new FormData();
            form.set("file", file);
            start(async () => {
              try {
                const r = await uploadContractAction(form);
                if (!r.ok) return setError(r.message);
                router.push(`/app/contracts/templates/${r.id}?${new URLSearchParams({ read: r.read, found: String(r.found), ...(r.pictures && { pictures: "1" }) })}`);
              } catch {
                setError("That didn't go through. Check your connection and try again.");
              }
            });
          }}
        >
          <Field label={pictures ? "Word document, PDF or photo" : "Word document or PDF"} hint="Up to 4 MB. A Word document (.docx) gives the best result.">
            <input type="file" accept={`.docx,.pdf${pictures ? ",.jpg,.jpeg,.png,.webp" : ""}`} required onChange={(e) => setFile(e.target.files?.[0] ?? null)} className="w-full text-[13px] text-ink-2 file:mr-3 file:h-8 file:cursor-pointer file:rounded-md file:border-0 file:bg-accent file:px-3 file:font-medium file:text-ink" />
          </Field>
          <p className="rounded-lg bg-surface px-3 py-2.5 text-[12px] leading-normal text-ink-2">
            {aiReads ? "An AI service reads the wording to find the headings, names, dates and prices. It never changes your words. We hide emails, phone numbers and bank details from it first where we can. " : ""}
            We don&apos;t keep the file itself. Only upload a contract you&apos;re allowed to use: many bought ones, such as JCT contracts, can&apos;t be copied.
          </p>
          {error && <p role="alert" className="text-danger">{error}</p>}
          <Button type="submit" disabled={pending || !file}>
            {pending ? <Loader2 className="animate-spin" /> : <Upload />}
            {pending ? "Reading it… this can take a minute" : "Read it"}
          </Button>
        </form>
      </DialogContent>
    </Dialog>
  );
}
