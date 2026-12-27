"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowRight, BookmarkPlus, Check, ChevronLeft, Printer, Send, Trash2, TriangleAlert, Undo2 } from "lucide-react";
import { deleteContractAction, saveAsTemplateAction, saveContractAction, sendContractAction, setContractQuoteAction, withdrawContractAction } from "@/app/app/contracts/actions";
import { Field, control } from "@/components/app/form-fields";
import { CopyButton } from "@/components/app/quotes/send-dialog";
import { SaveStatus } from "@/components/app/save-status";
import { useAutosave, type Saveable } from "@/components/app/use-autosave";
import { WhatsAppButton } from "@/components/app/whatsapp-button";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { isEmptyDoc, problemsWith, type ContractDoc, type ContractKind, type Problem } from "@/core/contracts/doc";
import { BLOCKS, FIELDS, type BlockKey, type FieldKey } from "@/core/contracts/fields";
import { TEXT } from "@/core/limits";
import { formatGBP } from "@/core/money";
import { longDate } from "@/core/quote-snapshot";
import type { ContractStatus } from "@/db/contracts";
import { cn } from "@/lib/utils";
import { ContractPaper, type ForBlocks, type SignedBy } from "./contract-view";
import { LegalNote } from "./legal-note";
import { ContractBadge } from "./status";
import { TextEditor, type TextEditorHandle } from "./text-editor";

type Draft = { title: string; doc: ContractDoc };
export type ContractForEditor = {
  id: string;
  revision: number;
  /** How many times it has been sent. */
  sentCount: number;
  title: string;
  kind: ContractKind;
  doc: ContractDoc;
  status: ContractStatus;
  quoteId: string | null;
  project: { id: string; name: string };
  client: { id: string; name: string; kind: ContractKind; email: string | null; phone: string | null };
  values: Partial<Record<FieldKey, string | null>>;
  data: ForBlocks;
  available: Record<BlockKey, boolean>;
  /** The latest version sent, even if it's been taken back. */
  sent: { doc: ContractDoc; title: string; values: Partial<Record<FieldKey, string | null>>; data: ForBlocks; sentAt: Date; signedBy: { fullName: string; signature: string; date: string }; client: SignedBy; startEarly: boolean | null; changeNote: string | null; hash: string; url: string } | null;
};
export type QuoteOption = { id: string; ref: string; title: string; totalPence: number };

/** What's on screen, for autosave. */
export class Working implements Saveable<Draft> {
  private fns = new Set<() => void>();
  constructor(public saved: Draft) {}
  onCommit = (fn: () => void) => {
    this.fns.add(fn);
    return () => void this.fns.delete(fn);
  };
  set(part: Partial<Draft>) {
    this.saved = { ...this.saved, ...part };
    for (const fn of this.fns) fn();
  }
}

export function TopBar({ back, children }: { back: { href: string; label: string }; children: React.ReactNode }) {
  return (
    <div className="flex flex-none flex-wrap items-center gap-2 border-b border-hairline bg-card px-4 py-2.5 lg:px-6">
      <Link href={back.href} aria-label={`Back to ${back.label}`} className="grid size-8 flex-none place-items-center rounded-md text-subtle hover:bg-accent hover:text-ink">
        <ChevronLeft className="size-4" />
      </Link>
      {children}
    </div>
  );
}
const card = "rounded-[14px] bg-card px-4 py-3.5 shadow-ring";

export function ContractEditor({ contract: c, quotes, emailEnabled, signer }: { contract: ContractForEditor; quotes: QuoteOption[]; emailEnabled: boolean; signer: string }) {
  // Kept here, because the page underneath turns into the locked view as soon as it's sent.
  const [sent, setSent] = React.useState<Sent>();
  // Sent, taken back or signed: start afresh from what the server has.
  const key = `${c.status === "draft"}:${c.sentCount}`;
  return (
    <>
      {c.status !== "draft" && c.sent ? <LockedContract key={key} contract={c} sent={c.sent} /> : <DraftContract key={key} contract={c} quotes={quotes} emailEnabled={emailEnabled} signer={signer} onSent={setSent} />}
      <Dialog open={sent !== undefined} onOpenChange={(o) => !o && setSent(undefined)}>
        <DialogContent className="max-w-[480px]">
          <DialogTitle className="flex items-center gap-2">
            <Check className="size-5 text-success" />
            Contract sent
          </DialogTitle>
          <DialogDescription>{sent?.emailed ? `We've emailed ${c.client.name} a link to read and sign it.` : `Send ${c.client.name} this link to read and sign it.`} We&apos;ll tell you when they do.</DialogDescription>
          {sent?.note && <p className="mt-3 rounded-md bg-warning-soft px-3 py-2 text-[12.5px] text-warning">{sent.note}</p>}
          <div className="mt-4 flex flex-wrap gap-2">
            <CopyButton text={sent?.url ?? ""} />
            <WhatsAppButton phone={c.client.phone} text={invite(c, sent?.url ?? "")} />
            <div className="flex-1" />
            <Button onClick={() => setSent(undefined)}>Done</Button>
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
}

type Sent = { url: string; emailed: boolean; note?: string };
const invite = (c: ContractForEditor, url: string) => `Hi ${c.client.name.split(" ")[0]}, here's the contract for ${c.project.name}. You can read and sign it here: ${url}`;

function DraftContract({ contract: c, quotes, emailEnabled, signer, onSent }: { contract: ContractForEditor; quotes: QuoteOption[]; emailEnabled: boolean; signer: string; onSent: (sent: Sent) => void }) {
  const router = useRouter();
  const [working] = React.useState(() => new Working({ title: c.title, doc: c.doc }));
  const [draft, setDraft] = React.useState(working.saved);
  const text = React.useRef<TextEditorHandle>(null);
  const { state, flush, revision } = useAutosave(working, c.revision, (rev, d) => saveContractAction({ id: c.id, revision: rev, title: d.title.trim() || c.title, doc: d.doc }));
  const change = (part: Partial<Draft>) => {
    working.set(part);
    setDraft(working.saved);
  };
  const [error, setError] = React.useState("");
  const [pending, start] = React.useTransition();
  const problems = problemsWith(draft.doc, c.values, c.available);
  const wrongKind = c.kind !== c.client.kind;
  const job = React.useMemo(() => ({ values: c.values, data: c.data }), [c.values, c.data]);

  return (
    <>
      <TopBar back={{ href: `/app/projects/${c.project.id}?view=contracts`, label: c.project.name }}>
        <input value={draft.title} onChange={(e) => change({ title: e.target.value })} maxLength={TEXT.name} aria-label="Contract name" className="h-8 min-w-0 flex-1 rounded-md bg-transparent px-2 text-[15px] font-semibold outline-none hover:bg-hover focus:bg-card focus:shadow-ring-input" />
        <SaveStatus state={state} />
        <SaveTemplate contractId={c.id} title={draft.title} flush={flush} />
        <Button variant="secondary" onClick={async () => (await flush()) && router.push(`/app/contracts/${c.id}/print`)}>
          <Printer className="text-ink-2" />
          <span className="max-sm:sr-only">Preview or print</span>
        </Button>
        <SendDialog contract={c} blocked={problems.length > 0 || isEmptyDoc(draft.doc)} emailEnabled={emailEnabled} signer={signer} flush={flush} revision={revision} onSent={onSent} />
      </TopBar>
      <div className="flex min-h-0 flex-1 flex-col gap-4 overflow-auto bg-surface-2 px-4 py-5 lg:flex-row lg:items-start lg:px-6">
        <aside className="flex flex-none flex-col gap-3 lg:sticky lg:top-0 lg:order-2 lg:w-[300px]">
          {(state.status === "failed" || state.status === "conflict") && (
            <div role="alert" className="rounded-[14px] bg-danger-soft px-4 py-3 text-danger">
              {state.message}
              {state.status === "conflict" && (
                <button type="button" onClick={() => window.location.reload()} className="ml-1 font-medium underline underline-offset-2">
                  Reload
                </button>
              )}
            </div>
          )}
          {c.sent?.changeNote && (
            <div className="rounded-[14px] bg-warning-soft px-4 py-3">
              <div className="font-medium text-warning">{c.client.name} asked for a change</div>
              <p className="mt-1 whitespace-pre-line">&ldquo;{c.sent.changeNote}&rdquo;</p>
            </div>
          )}
          <section className={card} aria-label="Before you send it">
            <h2 className="flex items-center gap-2 font-semibold">
              {problems.length ? <TriangleAlert className="size-4 text-warning" /> : <Check className="size-4 text-success" />}
              {problems.length ? `${problems.length} ${problems.length === 1 ? "thing" : "things"} to finish` : "Ready to send"}
            </h2>
            {problems.length ? <Problems problems={problems} contract={c} onNextBlank={() => text.current?.nextBlank()} /> : <p className="mt-1 text-ink-2">Read it through once more, then send it to {c.client.name} to sign.</p>}
          </section>
          <section className={card}>
            <Field label="Quote" hint={quotes.length ? "The work, prices and payment stages come from it." : `${c.client.name} hasn't accepted a quote yet. Send them one first, or type the work and the price into the contract.`}>
              <select
                className={control}
                value={c.quoteId ?? ""}
                disabled={pending || !quotes.length}
                onChange={(e) => {
                  const quoteId = e.target.value || null;
                  start(async () => {
                    const r = await setContractQuoteAction(c.id, quoteId);
                    setError(r.ok ? "" : r.message);
                    router.refresh();
                  });
                }}
              >
                <option value="">{quotes.length ? "No quote" : "No accepted quotes"}</option>
                {quotes.map((q) => (
                  <option key={q.id} value={q.id}>
                    {q.ref} · {q.title} · {formatGBP(q.totalPence)}
                  </option>
                ))}
              </select>
            </Field>
            {wrongKind && (
              <p className="mt-3 rounded-lg bg-warning-soft px-3 py-2 text-[12.5px] text-warning">
                This is a contract for a {c.kind}, but {c.client.name} is saved as a {c.client.kind}. The rules are different, so start from the {c.client.kind} contract, or{" "}
                <Link href={`/app/clients/${c.client.id}`} className="underline underline-offset-2">
                  change the client
                </Link>
                .
              </p>
            )}
          </section>
          <p className="px-1 text-[12px] leading-normal text-subtle">
            <span className="rounded-[4px] bg-info-soft px-1 text-info">Blue</span> details are filled in from the job and stay up to date until you send it. <span className="rounded-[4px] bg-warning-soft px-1 text-warning">[Orange]</span> ones are for you to fill in.
          </p>
          <LegalNote />
          <DeleteContract id={c.id} projectId={c.project.id} name={draft.title} />
          {error && <p className="text-danger">{error}</p>}
        </aside>
        <div className="min-w-0 flex-1 lg:order-1">
          <div className="mx-auto max-w-[820px]">
            <TextEditor doc={c.doc} job={job} onChange={(doc) => change({ doc })} handle={text} />
          </div>
        </div>
      </div>
    </>
  );
}

const FIX: Record<(typeof FIELDS)[FieldKey]["fix"], (c: ContractForEditor) => { where: string; href?: string }> = {
  settings: () => ({ where: "Settings", href: "/app/settings" }),
  client: (c) => ({ where: "the client", href: `/app/clients/${c.client.id}` }),
  project: (c) => ({ where: "the project, under Details", href: `/app/projects/${c.project.id}` }),
  quote: () => ({ where: "a quote: choose one below" }),
};

/** Everything that has to be filled in first, and where to do it. */
function Problems({ problems, contract, onNextBlank }: { problems: Problem[]; contract: ContractForEditor; onNextBlank: () => void }) {
  const blanks = problems.filter((p) => p.kind === "blank");
  return (
    <ul className="mt-2 flex flex-col gap-2 text-[12.5px]">
      {blanks.length > 0 && (
        <li>
          <button type="button" onClick={onNextBlank} className="flex w-full items-center gap-1.5 rounded-md bg-warning-soft px-2.5 py-1.5 text-left font-medium text-warning">
            <span className="flex-1">
              {blanks.length} {blanks.length === 1 ? "blank" : "blanks"} to fill in
            </span>
            Go to next
            <ArrowRight className="size-3.5" />
          </button>
        </li>
      )}
      {problems.map((p) => {
        if (p.kind === "blank") return null;
        const fix = p.kind === "field" ? FIX[FIELDS[p.key].fix](contract) : p.key === "cancellation" ? FIX.settings(contract) : FIX.quote(contract);
        return (
          <li key={p.key} className="leading-normal text-ink-2">
            <span className="font-medium text-ink">{p.kind === "field" ? FIELDS[p.key].label : BLOCKS[p.key].label}</span> is missing. Add it in{" "}
            {fix.href ? (
              <Link href={fix.href} className="text-ink underline underline-offset-2">
                {fix.where}
              </Link>
            ) : (
              fix.where
            )}
            , or take it out of the contract.
          </li>
        );
      })}
    </ul>
  );
}

function SaveTemplate({ contractId, title, flush }: { contractId: string; title: string; flush: () => Promise<boolean> }) {
  const [open, setOpen] = React.useState(false);
  const [name, setName] = React.useState("");
  const [done, setDone] = React.useState<string>();
  const [error, setError] = React.useState("");
  const [pending, start] = React.useTransition();
  return (
    <Dialog
      open={open}
      onOpenChange={(o) => {
        setOpen(o);
        setDone(undefined);
        setError("");
        if (o) setName(title);
      }}
    >
      <DialogTrigger asChild>
        <Button variant="secondary">
          <BookmarkPlus className="text-ink-2" />
          <span className="max-sm:sr-only">Save as template</span>
        </Button>
      </DialogTrigger>
      <DialogContent>
        <DialogTitle>{done ? "Template saved" : "Save as a template"}</DialogTitle>
        <DialogDescription>{done ? "You can start your next contract from it." : "Names, dates and prices that were filled in for you will come from the next job. Anything you typed yourself stays as it is, so check it for this client's details."}</DialogDescription>
        {done ? (
          <div className="mt-4 flex justify-end gap-2">
            <Button variant="secondary" asChild>
              <Link href={`/app/contracts/templates/${done}`}>Open the template</Link>
            </Button>
            <Button onClick={() => setOpen(false)}>Done</Button>
          </div>
        ) : (
          <form
            className="mt-4 flex flex-col gap-3"
            onSubmit={(e) => {
              e.preventDefault();
              start(async () => {
                if (!(await flush())) return setError("Your last change isn't saved yet. Try again in a moment.");
                const r = await saveAsTemplateAction({ contractId, name });
                if (r.ok) setDone(r.id);
                else setError(r.message);
              });
            }}
          >
            <Field label="Name">
              <input className={control} value={name} onChange={(e) => setName(e.target.value)} maxLength={TEXT.name} required autoFocus />
            </Field>
            {error && <p role="alert" className="text-danger">{error}</p>}
            <Button type="submit" disabled={pending || !name.trim()}>
              {pending ? "Saving…" : "Save template"}
            </Button>
          </form>
        )}
      </DialogContent>
    </Dialog>
  );
}

function SendDialog({ contract: c, blocked, emailEnabled, signer, flush, revision, onSent }: { contract: ContractForEditor; blocked: boolean; emailEnabled: boolean; signer: string; flush: () => Promise<boolean>; revision: () => number; onSent: (sent: Sent) => void }) {
  const router = useRouter();
  const canEmail = emailEnabled && Boolean(c.client.email);
  const [open, setOpen] = React.useState(false);
  const [fullName, setFullName] = React.useState(signer);
  const [signature, setSignature] = React.useState("");
  const [email, setEmail] = React.useState(true);
  const [error, setError] = React.useState("");
  const [pending, start] = React.useTransition();
  return (
    <Dialog
      open={open}
      onOpenChange={(o) => {
        setOpen(o);
        setError("");
      }}
    >
      <DialogTrigger asChild>
        <Button disabled={blocked} title={blocked ? "Finish what's on the list first" : undefined}>
          <Send />
          {c.sent ? "Send again" : "Send to sign"}
        </Button>
      </DialogTrigger>
      <DialogContent className="max-w-[480px]">
          <>
            <DialogTitle>Sign and send</DialogTitle>
            <DialogDescription>
              You sign first, by typing your name. Then {c.client.name} can read it, sign it or ask for a change in their portal. It&apos;s locked while they have it.
            </DialogDescription>
            <form
              className="mt-4 flex flex-col gap-3.5"
              onSubmit={(e) => {
                e.preventDefault();
                start(async () => {
                  if (!(await flush())) return setError("Your last change isn't saved yet. Try again in a moment.");
                  const r = await sendContractAction({ id: c.id, revision: revision(), fullName, signature, email: canEmail && email });
                  if (r.ok) {
                    onSent(r);
                    router.refresh();
                  } else {
                    setError(r.message);
                    router.refresh();
                  }
                });
              }}
            >
              <Field label="Your full name">
                <input className={control} value={fullName} onChange={(e) => setFullName(e.target.value)} maxLength={TEXT.name} autoComplete="name" required />
              </Field>
              <Field label="Signature (type your name)">
                <input className={cn(control, "h-12 font-signature text-[22px]")} value={signature} onChange={(e) => setSignature(e.target.value)} maxLength={TEXT.name} required autoFocus />
              </Field>
              {canEmail ? (
                <label className="flex items-center gap-2.5">
                  <input type="checkbox" checked={email} onChange={(e) => setEmail(e.target.checked)} />
                  <span>
                    Email the link to <span className="font-medium">{c.client.email}</span>
                  </span>
                </label>
              ) : (
                <p className="rounded-md bg-surface px-3 py-2 text-[12.5px] text-ink-2">You&apos;ll get a link to send yourself{c.client.email ? "" : `, because ${c.client.name} has no email address`}.</p>
              )}
              <p className="text-[12px] leading-normal text-subtle">By sending it you agree to the contract for your company, and that typing your name is your electronic signature. We&apos;re not solicitors: make sure you&apos;ve read it and you&apos;re happy with every part.</p>
              {error && <p role="alert" className="text-danger">{error}</p>}
              <Button type="submit" size="md" disabled={pending || !fullName.trim() || !signature.trim()}>
                <Send />
                {pending ? "Sending…" : "Sign and send"}
              </Button>
            </form>
          </>
      </DialogContent>
    </Dialog>
  );
}

function DeleteContract({ id, projectId, name }: { id: string; projectId: string; name: string }) {
  const router = useRouter();
  const [sure, setSure] = React.useState(false);
  const [error, setError] = React.useState("");
  const [pending, start] = React.useTransition();
  return (
    <div className="flex flex-wrap items-center gap-2">
      <Button
        variant={sure ? "destructive" : "ghost"}
        disabled={pending}
        aria-label={sure ? `Delete ${name} for good` : `Delete ${name}`}
        onClick={() => {
          if (!sure) return setSure(true);
          start(async () => {
            const r = await deleteContractAction(id);
            if (r.ok) router.push(`/app/projects/${projectId}?view=contracts`);
            else setError(r.message);
          });
        }}
      >
        <Trash2 />
        {sure ? "Delete it for good" : "Delete contract"}
      </Button>
      {sure && !pending && (
        <Button variant="ghost" onClick={() => setSure(false)}>
          Keep it
        </Button>
      )}
      {error && <p className="w-full text-danger">{error}</p>}
    </div>
  );
}

/** With the client, or signed: exactly what they see. */
function LockedContract({ contract: c, sent }: { contract: ContractForEditor; sent: NonNullable<ContractForEditor["sent"]> }) {
  const router = useRouter();
  const [error, setError] = React.useState("");
  const [pending, start] = React.useTransition();
  const signed = sent.client;
  return (
    <>
      <TopBar back={{ href: `/app/projects/${c.project.id}?view=contracts`, label: c.project.name }}>
        <h1 className="min-w-0 flex-1 truncate px-1 text-[15px] font-semibold">{sent.title}</h1>
        <SaveTemplate contractId={c.id} title={c.title} flush={async () => true} />
        <Button variant="secondary" asChild>
          <Link href={`/app/contracts/${c.id}/print`}>
            <Printer className="text-ink-2" />
            <span className="max-sm:sr-only">Print or save as PDF</span>
          </Link>
        </Button>
      </TopBar>
      <div className="flex min-h-0 flex-1 flex-col gap-4 overflow-auto bg-surface-2 px-4 py-5 lg:flex-row lg:items-start lg:px-6">
        <aside className="flex flex-none flex-col gap-3 lg:sticky lg:top-0 lg:order-2 lg:w-[300px]">
          <section className={card}>
            <ContractBadge status={c.status} />
            {signed ? (
              <>
                <p className="mt-2.5">
                  {signed.fullName} signed on {longDate(signed.at)}. It&apos;s locked, and you both have a copy.
                </p>
                {sent.startEarly !== null && <p className="mt-2 text-ink-2">{sent.startEarly ? "They asked for work to start inside the 14 days, so you can start when you're ready." : "They didn't ask for an early start, so wait until their 14 days to cancel are over."}</p>}
                <p className="mt-2 text-ink-2">To change what you&apos;ve agreed, use a variation for extra work, or write a new contract.</p>
              </>
            ) : (
              <>
                <p className="mt-2.5">
                  Sent to {c.client.name} on {longDate(sent.sentAt)}. It&apos;s locked while they have it.
                </p>
                {sent.changeNote && (
                  <div className="mt-3 rounded-lg bg-warning-soft px-3 py-2.5">
                    <div className="font-medium text-warning">They asked for a change</div>
                    <p className="mt-1 whitespace-pre-line">&ldquo;{sent.changeNote}&rdquo;</p>
                  </div>
                )}
                <div className="mt-3 flex flex-wrap gap-2">
                  <CopyButton text={sent.url} />
                  <WhatsAppButton phone={c.client.phone} text={invite(c, sent.url)} />
                </div>
                <Button
                  className="mt-3 w-full"
                  variant={sent.changeNote ? "primary" : "secondary"}
                  disabled={pending}
                  onClick={() =>
                    start(async () => {
                      const r = await withdrawContractAction(c.id);
                      setError(r.ok ? "" : r.message);
                      router.refresh();
                    })
                  }
                >
                  <Undo2 />
                  {pending ? "Taking it back…" : "Take it back to change it"}
                </Button>
                <p className="mt-2 text-[12px] text-subtle">They won&apos;t be able to see or sign it until you send it again.</p>
              </>
            )}
            {error && <p role="alert" className="mt-2 text-danger">{error}</p>}
          </section>
          {!signed && <DeleteContract id={c.id} projectId={c.project.id} name={c.title} />}
        </aside>
        <div className="min-w-0 flex-1 lg:order-1">
          <div className="mx-auto max-w-[820px]">
            <ContractPaper title={sent.title} data={sent.data} doc={sent.doc} values={sent.values} company={sent.signedBy} client={signed} reference={sent.hash} />
          </div>
        </div>
      </div>
    </>
  );
}
