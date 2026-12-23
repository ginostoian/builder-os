"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { Camera, Check, PenLine, Plus, Trash2 } from "lucide-react";
import { addSnagAction, assignSnagAction, deleteSnagAction, handoverLinkAction, requestHandoverAction, setSnagStatusAction, uploadSnagPhotoAction, withdrawHandoverAction, type SnagActionResult } from "@/app/app/projects/handover-actions";
import { StoredImage } from "@/components/stored-image";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Dialog, DialogClose, DialogContent, DialogDescription, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { MAX_SNAG_PHOTOS, type SnagStatus } from "@/core/handover";
import { TEXT } from "@/core/limits";
import { longDate } from "@/core/quote-snapshot";
import { cn } from "@/lib/utils";
import { control } from "../form-fields";
import { CopyButton } from "../quotes/send-dialog";
import { shrinkPhoto } from "../shrink-photo";
import type { Worker } from "./types";

type Snag = { id: string; title: string; location: string | null; status: SnagStatus; photos: { url: string; after: boolean }[]; raisedBy: string; workerId: string | null; workerName: string | null };
type Handover = { id: string; note: string | null; requestedAt: Date; signedAt: Date | null; fullName: string | null; signature: string | null; contentHash: string | null; snapshot: { outstanding: { title: string; location: string | null }[] } | null };

type Props = {
  projectId: string;
  clientId: string;
  clientName: string;
  clientEmail: string | null;
  emailEnabled: boolean;
  snags: Snag[];
  handover: Handover | null;
  workers: Worker[];
  canEdit: boolean;
  storageEnabled: boolean;
};

/** What's left to put right, then the client's signature to say it's finished. */
export function SnagsPanel(props: Props) {
  const { projectId, snags, workers, canEdit, storageEnabled } = props;
  const open = snags.filter((s) => s.status === "open");
  const fixed = snags.filter((s) => s.status === "fixed");
  return (
    <div className="min-h-0 flex-1 overflow-auto bg-surface-2 px-4 py-4 lg:px-6">
      <div className="mx-auto flex max-w-[860px] flex-col gap-4">
        <SignOff {...props} openCount={open.length} />
        {canEdit && <AddSnag projectId={projectId} workers={workers} storageEnabled={storageEnabled} />}
        {snags.length === 0 ? (
          <p className="rounded-[12px] bg-white px-5 py-8 text-center text-subtle shadow-ring">No snags yet. Walk the job before the client does, and note anything you&apos;d pick up yourself.</p>
        ) : (
          <>
            {open.length > 0 && <SnagList title={`To put right (${open.length})`} {...props} snags={open} />}
            {fixed.length > 0 && <SnagList title={`Fixed (${fixed.length})`} {...props} snags={fixed} />}
          </>
        )}
      </div>
    </div>
  );
}

function SignOff({ projectId, clientId, clientName, clientEmail, emailEnabled, handover, canEdit, openCount }: Props & { openCount: number }) {
  const router = useRouter();
  const canEmail = emailEnabled && Boolean(clientEmail);
  const [dialog, setDialog] = React.useState(false);
  const [note, setNote] = React.useState("");
  const [email, setEmail] = React.useState(canEmail);
  const [link, setLink] = React.useState<string>();
  const [error, setError] = React.useState<string>();
  const [confirm, setConfirm] = React.useState(false);
  const [pending, startTransition] = React.useTransition();
  const first = clientName.split(" ")[0];

  if (handover?.signedAt)
    return (
      <section className="rounded-[12px] bg-success-soft px-5 py-4 text-success shadow-ring">
        <div className="flex items-center gap-2 font-semibold">
          <Check className="size-4" />
          {clientName} signed this job off on {longDate(handover.signedAt)}
        </div>
        <p className="mt-1.5 text-ink-2">
          Signed <span className="font-signature text-[18px] text-ink">{handover.signature}</span> ({handover.fullName}).{" "}
          {handover.snapshot?.outstanding.length ? `They signed with ${handover.snapshot.outstanding.length} ${handover.snapshot.outstanding.length === 1 ? "item" : "items"} still to put right.` : "Nothing was outstanding."}
        </p>
        <p className="mt-1 font-mono text-[10.5px] break-all text-subtle">Ref {handover.contentHash?.slice(0, 16)}</p>
      </section>
    );

  const showLink = async (id: string) => {
    const r = await handoverLinkAction(projectId, id, clientId);
    if (r.ok) setLink(r.url);
    else setError(r.message);
  };

  return (
    <section className="flex flex-col gap-3 rounded-[12px] bg-white px-5 py-4 shadow-ring">
      <div className="flex flex-wrap items-center gap-3">
        <div className="min-w-[220px] flex-1">
          <h2 className="font-semibold">{handover ? `Waiting for ${first} to sign off` : "Get it signed off"}</h2>
          <p className="mt-0.5 text-ink-2">
            {handover
              ? `Asked on ${longDate(handover.requestedAt)}. They can add to the list below, then sign.`
              : `${first} looks round, adds anything that isn't right, and signs to say you've finished. It's hard to hold back a final payment on a job you've signed for.`}
          </p>
        </div>
        {canEdit && !handover && (
          <Dialog open={dialog} onOpenChange={(o) => (setDialog(o), setError(undefined))}>
            <DialogTrigger asChild>
              <Button>
                <PenLine />
                Ask {first} to sign off
              </Button>
            </DialogTrigger>
            <DialogContent>
              <DialogTitle>Ask {clientName} to sign off?</DialogTitle>
              <DialogDescription>
                {openCount > 0
                  ? `There ${openCount === 1 ? "is 1 snag" : `are ${openCount} snags`} still open. ${first} will see the list, and can sign with those still to do. It's usually better to fix them first.`
                  : "They'll see the snag list (all fixed), can add to it, and sign on their phone."}
              </DialogDescription>
              <label className="mt-4 flex flex-col gap-1.5">
                <span className="text-[12.5px] font-medium">Anything they should know? (optional)</span>
                <textarea value={note} onChange={(e) => setNote(e.target.value)} rows={3} maxLength={TEXT.note} placeholder="Leave the shower 24 hours before using it. The boiler warranty is in your documents." className={cn(control, "h-auto py-2 leading-normal")} />
              </label>
              <label className="mt-3 flex items-center gap-2">
                <input type="checkbox" checked={email} disabled={!canEmail} onChange={(e) => setEmail(e.target.checked)} />
                <span className={canEmail ? undefined : "text-subtle"}>{canEmail ? `Email it to ${clientEmail}` : clientEmail ? "Email isn't set up yet. You'll get a link to send." : `${clientName} has no email address. You'll get a link to send.`}</span>
              </label>
              {error && <p className="mt-3 text-danger">{error}</p>}
              <div className="mt-5 flex justify-end gap-2">
                <DialogClose asChild>
                  <Button variant="ghost">Cancel</Button>
                </DialogClose>
                <Button
                  disabled={pending}
                  onClick={() =>
                    startTransition(async () => {
                      const r = await requestHandoverAction({ projectId, note: note.trim() || undefined, email: email && canEmail });
                      if (!r.ok) return setError(r.message);
                      setDialog(false);
                      setError(r.note);
                      if (r.id && (!email || !canEmail || r.note)) await showLink(r.id);
                      router.refresh();
                    })
                  }
                >
                  {pending ? "Asking…" : "Ask them"}
                </Button>
              </div>
            </DialogContent>
          </Dialog>
        )}
        {canEdit && handover && (
          <div className="flex gap-2">
            {!link && (
              <Button variant="secondary" disabled={pending} onClick={() => startTransition(() => showLink(handover.id))}>
                Get the link
              </Button>
            )}
            <Button
              variant="ghost"
              disabled={pending}
              onBlur={() => setConfirm(false)}
              onClick={() => {
                if (!confirm) return setConfirm(true);
                startTransition(async () => {
                  const r = await withdrawHandoverAction(projectId);
                  if (!r.ok) setError(r.message);
                  setLink(undefined);
                  setConfirm(false);
                  router.refresh();
                });
              }}
            >
              {confirm ? "Click again to withdraw" : "Withdraw"}
            </Button>
          </div>
        )}
      </div>
      {handover && link && (
        <div className="flex items-center gap-2 rounded-[9px] bg-surface px-3 py-2 shadow-ring">
          <span className="min-w-0 flex-1 truncate font-mono text-[12px]">{link}</span>
          <CopyButton text={link} />
        </div>
      )}
      {error && !dialog && <p className="text-warning">{error}</p>}
    </section>
  );
}

async function sendPhotos(projectId: string, snagId: string, files: File[], after: boolean): Promise<string | undefined> {
  let problem: string | undefined;
  for (const file of files) {
    try {
      const form = new FormData();
      form.set("projectId", projectId);
      form.set("snagId", snagId);
      form.set("photo", new File([await shrinkPhoto(file)], "photo.jpg", { type: "image/jpeg" }));
      if (after) form.set("after", "1");
      const r = await uploadSnagPhotoAction(form);
      if (!r.ok) problem = r.message;
    } catch {
      problem = "A photo couldn't be read. Try another one.";
    }
  }
  return problem;
}

function AddSnag({ projectId, workers, storageEnabled }: { projectId: string; workers: Worker[]; storageEnabled: boolean }) {
  const router = useRouter();
  const [title, setTitle] = React.useState("");
  const [location, setLocation] = React.useState("");
  const [workerId, setWorkerId] = React.useState("");
  const [files, setFiles] = React.useState<File[]>([]);
  const [error, setError] = React.useState<string>();
  const [pending, startTransition] = React.useTransition();
  return (
    <form
      className="flex flex-wrap items-center gap-2 rounded-[12px] bg-white p-3 shadow-ring"
      onSubmit={(e) => {
        e.preventDefault();
        startTransition(async () => {
          setError(undefined);
          const r = await addSnagAction({ projectId, title: title.trim(), location: location.trim() || undefined, workerId: workerId || undefined });
          if (!r.ok || !r.id) return setError(r.ok ? "Something went wrong." : r.message);
          const problem = files.length ? await sendPhotos(projectId, r.id, files, false) : undefined;
          setTitle("");
          setFiles([]);
          if (problem) setError(`Added, but not every photo went up. ${problem}`);
          router.refresh();
        });
      }}
    >
      <input value={title} onChange={(e) => setTitle(e.target.value)} maxLength={TEXT.line} placeholder="What needs putting right?" aria-label="What needs putting right" className={cn(control, "min-w-[200px] flex-[2]")} />
      <input value={location} onChange={(e) => setLocation(e.target.value)} maxLength={TEXT.name} placeholder="Where?" aria-label="Where" className={cn(control, "min-w-[120px] flex-1")} />
      <select value={workerId} onChange={(e) => setWorkerId(e.target.value)} aria-label="Who" className={cn(control, "w-[150px]")}>
        <option value="">Anyone</option>
        {workers.map((w) => (
          <option key={w.id} value={w.id}>
            {w.name}
          </option>
        ))}
      </select>
      {storageEnabled && (
        <label className="flex h-8 cursor-pointer items-center gap-1.5 rounded-md px-2.5 text-ink-2 shadow-ring-input hover:text-ink">
          <Camera className="size-3.5" />
          {files.length ? `${files.length} ${files.length === 1 ? "photo" : "photos"}` : "Photo"}
          <input type="file" accept="image/*" multiple className="sr-only" onChange={(e) => (setFiles([...(e.target.files ?? [])].slice(0, MAX_SNAG_PHOTOS)), (e.target.value = ""))} />
        </label>
      )}
      <Button type="submit" disabled={pending || !title.trim()}>
        <Plus />
        {pending ? "Adding…" : "Add"}
      </Button>
      {error && <p className="w-full text-danger">{error}</p>}
    </form>
  );
}

function SnagList({ title, snags, ...props }: { title: string } & Props) {
  return (
    <section className="flex flex-col gap-2">
      <h2 className="px-1 text-[12.5px] font-semibold text-ink-2">{title}</h2>
      <ul className="overflow-hidden rounded-[12px] bg-white shadow-ring">
        {snags.map((s) => (
          <SnagRow key={s.id} {...props} snag={s} />
        ))}
      </ul>
    </section>
  );
}

function SnagRow({ snag, projectId, clientName, workers, canEdit, storageEnabled }: { snag: Snag } & Omit<Props, "snags">) {
  const router = useRouter();
  const [pending, startTransition] = React.useTransition();
  const [confirm, setConfirm] = React.useState(false);
  const [error, setError] = React.useState<string>();
  const run = (fn: () => Promise<SnagActionResult>) =>
    startTransition(async () => {
      const r = await fn();
      setError(r.ok ? undefined : r.message);
      router.refresh();
    });
  const done = snag.status === "fixed";
  return (
    <li className="flex flex-wrap items-start gap-3 border-b border-muted px-4 py-3 last:border-b-0">
      <input
        type="checkbox"
        checked={done}
        disabled={!canEdit || pending}
        onChange={() => run(() => setSnagStatusAction(projectId, snag.id, done ? "open" : "fixed"))}
        aria-label={`${snag.title}: ${done ? "fixed" : "to put right"}`}
        className="mt-0.5 size-4"
      />
      <div className="min-w-[180px] flex-1">
        <div className={cn("font-medium", done && "text-subtle line-through")}>{snag.title}</div>
        <div className="mt-0.5 flex flex-wrap items-center gap-1.5 text-[12px] text-subtle">
          {snag.location}
          {snag.raisedBy === "client" && <Badge tone="amber">From {clientName.split(" ")[0]}</Badge>}
        </div>
        {snag.photos.length > 0 && (
          <div className="mt-2 flex flex-wrap gap-1.5">
            {snag.photos.map((p, i) => (
              <a key={p.url} href={p.url} target="_blank" rel="noreferrer noopener" className="relative block size-16 overflow-hidden rounded-[8px] bg-muted">
                <StoredImage src={p.url} alt={`${snag.title}, photo ${i + 1}`} className="size-full object-cover" />
                {p.after && <span className="absolute inset-x-0 bottom-0 bg-success text-center text-[10px] font-medium text-white">Fixed</span>}
              </a>
            ))}
          </div>
        )}
        {error && <p className="mt-1 text-danger">{error}</p>}
      </div>
      {canEdit && (
        <div className="flex items-center gap-1">
          <select value={snag.workerId ?? ""} disabled={pending} onChange={(e) => run(() => assignSnagAction(projectId, snag.id, e.target.value || null))} aria-label={`Who fixes ${snag.title}`} className={cn(control, "h-7 w-[130px] text-[12px]")}>
            <option value="">Anyone</option>
            {snag.workerId && !workers.some((w) => w.id === snag.workerId) && <option value={snag.workerId}>{snag.workerName}</option>}
            {workers.map((w) => (
              <option key={w.id} value={w.id}>
                {w.name}
              </option>
            ))}
          </select>
          {storageEnabled && snag.photos.length < MAX_SNAG_PHOTOS && (
            <label className="grid size-7 cursor-pointer place-items-center rounded-md text-subtle hover:bg-muted" title={done ? "Add a photo of it fixed" : "Add a photo"}>
              <Camera className="size-3.5" />
              <input
                type="file"
                accept="image/*"
                className="sr-only"
                aria-label={`Add a photo to ${snag.title}`}
                disabled={pending}
                onChange={(e) => {
                  const files = [...(e.target.files ?? [])];
                  e.target.value = "";
                  if (files.length)
                    startTransition(async () => {
                      setError(await sendPhotos(projectId, snag.id, files, done));
                      router.refresh();
                    });
                }}
              />
            </label>
          )}
          <button
            type="button"
            aria-label={`Delete ${snag.title}`}
            title={confirm ? "Click again to delete" : "Delete"}
            disabled={pending}
            onBlur={() => setConfirm(false)}
            onClick={() => (confirm ? run(() => deleteSnagAction(projectId, snag.id)) : setConfirm(true))}
            className={cn("grid size-7 place-items-center rounded-md hover:bg-muted", confirm ? "text-danger" : "text-subtle")}
          >
            <Trash2 className="size-3.5" />
          </button>
        </div>
      )}
    </li>
  );
}
