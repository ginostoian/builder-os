"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ChevronDown, Trash2 } from "lucide-react";
import { deleteSafetyAction, issueSafetyAction, saveSafetyAction, type SafetyActionResult } from "@/app/app/projects/safety-actions";
import { RiskPill } from "@/components/safety/safety-document";
import { Button } from "@/components/ui/button";
import { TEXT } from "@/core/limits";
import { HAZARD_LIBRARY, MAX_HAZARDS, SAFETY_LABEL, SECTION_HINT, issueProblems, type SafetyContent, type SafetyHazard, type SafetyKind } from "@/core/safety";
import { cn } from "@/lib/utils";
import { control } from "../form-fields";

const area = cn(control, "h-auto py-2 leading-normal");
const rowsFor = (text: string, min: number) => Math.min(16, Math.max(min, text.split("\n").reduce((n, l) => n + Math.max(1, Math.ceil(l.length / 95)), 0) + 1));
/** One per line on screen, tidied up when saved so half-typed lines don't jump about. */
const lines = (s: string) => s.split("\n").map((x) => x.trim()).filter(Boolean);

type Props = { projectId: string; documentId: string; kind: SafetyKind; title: string; content: SafetyContent; issued: { id: string; version: number } | null; canEdit: boolean };

export function SafetyEditor({ projectId, documentId, kind, issued, canEdit, ...initial }: Props) {
  const router = useRouter();
  const [title, setTitle] = React.useState(initial.title);
  const [sections, setSections] = React.useState(initial.content.sections);
  const [hazards, setHazards] = React.useState(() => initial.content.hazards.map((h, i) => ({ ...h, id: i })));
  const [steps, setSteps] = React.useState(initial.content.steps.join("\n"));
  const [ppe, setPpe] = React.useState(initial.content.ppe.join("\n"));
  const nextId = React.useRef(initial.content.hazards.length);
  const [dirty, setDirty] = React.useState(false);
  const [result, setResult] = React.useState<SafetyActionResult & { saved?: boolean }>();
  const [checked, setChecked] = React.useState(false);
  const [confirm, setConfirm] = React.useState(false);
  const [pending, startTransition] = React.useTransition();

  const content: SafetyContent = { v: 1, sections, hazards: hazards.map(({ title, who, likelihood, severity, controls, residualLikelihood, residualSeverity }) => ({ title, who, likelihood, severity, controls, residualLikelihood, residualSeverity })), steps: lines(steps), ppe: lines(ppe) };
  const problems = issueProblems(kind, content);
  const touch = () => {
    setDirty(true);
    setResult(undefined);
  };

  React.useEffect(() => {
    if (!dirty) return;
    const warn = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty]);

  const setHazard = (id: number, patch: Partial<SafetyHazard>) => {
    setHazards((x) => x.map((h) => (h.id === id ? { ...h, ...patch } : h)));
    touch();
  };
  const addHazard = (h: SafetyHazard) => {
    const { title, who, likelihood, severity, controls, residualLikelihood, residualSeverity } = h;
    setHazards((x) => [...x, { title, who, likelihood, severity, controls, residualLikelihood, residualSeverity, id: nextId.current++ }]);
    touch();
  };
  const save = () =>
    startTransition(async () => {
      const r = await saveSafetyAction({ documentId, title, content });
      setResult({ ...r, saved: r.ok });
      if (r.ok) setDirty(false);
    });

  return (
    <div className="min-h-0 flex-1 overflow-auto bg-surface-2">
      <div className="sticky top-0 z-10 flex flex-wrap items-center gap-2 border-b border-hairline bg-white px-4 py-3 lg:px-6">
        <span className="min-w-[180px] flex-1">
          <span className="block font-semibold">{SAFETY_LABEL[kind]}</span>
          <span className="block text-[12px] text-subtle">{dirty ? "Not saved yet" : issued ? `Version ${issued.version} is with the team` : "Draft. Nobody on site can see it until you issue it."}</span>
        </span>
        {issued && (
          <Button asChild variant="secondary">
            <Link href={`/app/safety/${issued.id}`}>View version {issued.version}</Link>
          </Button>
        )}
        {canEdit && (
          <>
            {!issued && (
              <Button
                variant="ghost"
                disabled={pending}
                onBlur={() => setConfirm(false)}
                onClick={() => {
                  if (!confirm) return setConfirm(true);
                  startTransition(async () => {
                    const r = await deleteSafetyAction(documentId);
                    if (r.ok) router.push(`/app/projects/${projectId}?view=safety`);
                    else setResult(r);
                  });
                }}
              >
                {confirm ? "Click again to delete" : "Delete"}
              </Button>
            )}
            <Button variant="secondary" disabled={pending || !dirty} onClick={save}>
              Save
            </Button>
            <Button
              disabled={pending || problems.length > 0 || !checked}
              onClick={() =>
                startTransition(async () => {
                  const r = await issueSafetyAction({ documentId, title, content });
                  setResult(r);
                  if (!r.ok) return;
                  setDirty(false);
                  router.push(`/app/projects/${projectId}?view=safety`);
                })
              }
            >
              {pending ? "Working…" : issued ? `Issue version ${issued.version + 1}` : "Issue to the team"}
            </Button>
          </>
        )}
      </div>
      <fieldset disabled={!canEdit} className="mx-auto flex max-w-[860px] min-w-0 flex-col gap-4 px-4 py-5 lg:px-6">
        {result && !result.ok && (
          <div className="rounded-[10px] bg-danger-soft px-4 py-3 text-danger">
            {result.message}
            {result.details?.map((d) => <div key={d}>{d}</div>)}
          </div>
        )}
        {result?.saved && <p className="text-success">Saved.</p>}
        <p className="rounded-[10px] bg-warning-soft px-4 py-3 leading-[1.55] text-ink-2">
          This starts from common risks on this kind of job. It hasn&apos;t seen your site. Read every line, take out what doesn&apos;t apply and add what does. Whoever issues it is confirming it&apos;s right.
        </p>
        <Card title="Title">
          <input value={title} maxLength={TEXT.name} onChange={(e) => (setTitle(e.target.value), touch())} aria-label="Title" className={control} />
        </Card>
        {sections.map((s, i) => (
          <Card key={s.key} title={s.title} hint={SECTION_HINT[s.key]}>
            <textarea
              value={s.body}
              rows={rowsFor(s.body, 3)}
              maxLength={6_000}
              aria-label={s.title}
              onChange={(e) => {
                setSections((x) => x.map((v, j) => (j === i ? { ...v, body: e.target.value } : v)));
                touch();
              }}
              className={area}
            />
          </Card>
        ))}
        {kind === "rams" && (
          <Card title="How the work will be done" hint="One step per line, in order.">
            <textarea value={steps} rows={rowsFor(steps, 6)} aria-label="Steps" onChange={(e) => (setSteps(e.target.value), touch())} className={area} />
          </Card>
        )}
        <Card title="Protective gear" hint="One per line.">
          <textarea value={ppe} rows={rowsFor(ppe, 4)} aria-label="Protective gear" onChange={(e) => (setPpe(e.target.value), touch())} className={area} />
        </Card>
        <div className="flex flex-wrap items-end justify-between gap-3 px-1 pt-2">
          <div>
            <h2 className="font-semibold">Risks ({hazards.length})</h2>
            <p className="text-subtle">Open each one, check it against the site and change what you need to.</p>
          </div>
          {canEdit && hazards.length < MAX_HAZARDS && (
            <select
              value=""
              aria-label="Add a risk"
              onChange={(e) => {
                const found = HAZARD_LIBRARY.find((h) => h.key === e.target.value);
                addHazard(found ?? { title: "New risk", who: "Our team", likelihood: 3, severity: 3, controls: "", residualLikelihood: 1, residualSeverity: 3 });
              }}
              className={cn(control, "w-[220px]")}
            >
              <option value="">Add a risk…</option>
              <option value="own">Write my own</option>
              {HAZARD_LIBRARY.filter((h) => !hazards.some((x) => x.title === h.title)).map((h) => (
                <option key={h.key} value={h.key}>
                  {h.title}
                </option>
              ))}
            </select>
          )}
        </div>
        <ul className="flex flex-col gap-2">
          {hazards.map((h) => (
            <HazardRow key={h.id} hazard={h} startOpen={!h.controls} canEdit={canEdit} onChange={(p) => setHazard(h.id, p)} onRemove={() => (setHazards((x) => x.filter((v) => v.id !== h.id)), touch())} />
          ))}
        </ul>
        {canEdit && (
          <section className="rounded-[12px] bg-white px-5 py-4 shadow-ring">
            {problems.length > 0 && (
              <div className="mb-3">
                <div className="font-medium">Before you can issue it</div>
                <ul className="mt-1 list-disc pl-5 text-ink-2">
                  {problems.map((p) => (
                    <li key={p}>{p}</li>
                  ))}
                </ul>
              </div>
            )}
            <label className="flex items-start gap-2.5">
              <input type="checkbox" checked={checked} onChange={(e) => setChecked(e.target.checked)} className="mt-0.5" />
              <span>I&apos;ve checked this against the site and the work, and I have the knowledge and experience to do that.</span>
            </label>
          </section>
        )}
      </fieldset>
    </div>
  );
}

function Card({ title, hint, children }: { title: string; hint?: string; children: React.ReactNode }) {
  return (
    <section className="flex flex-col gap-2 rounded-[12px] bg-white px-5 py-4 shadow-ring">
      <div>
        <h2 className="font-semibold">{title}</h2>
        {hint && <p className="text-[12.5px] text-subtle">{hint}</p>}
      </div>
      {children}
    </section>
  );
}

const LIKELY = ["Very unlikely", "Unlikely", "Possible", "Likely", "Almost certain"];
const SEVERE = ["Very minor", "Minor", "Time off work", "Serious injury", "Death or life-changing"];

function HazardRow({ hazard: h, startOpen, canEdit, onChange, onRemove }: { hazard: SafetyHazard; startOpen: boolean; canEdit: boolean; onChange: (p: Partial<SafetyHazard>) => void; onRemove: () => void }) {
  const [open, setOpen] = React.useState(startOpen);
  const pick = (label: string, value: number, options: string[], key: keyof SafetyHazard) => (
    <label className="flex min-w-[130px] flex-1 flex-col gap-1 text-[12px]">
      {label}
      <select value={value} onChange={(e) => onChange({ [key]: Number(e.target.value) })} className={cn(control, "h-7 text-[12px]")}>
        {options.map((o, i) => (
          <option key={o} value={i + 1}>
            {i + 1} · {o}
          </option>
        ))}
      </select>
    </label>
  );
  return (
    <li className="rounded-[12px] bg-white shadow-ring">
      <button type="button" aria-expanded={open} onClick={() => setOpen(!open)} className="flex w-full items-center gap-3 px-4 py-3 text-left">
        <span className="min-w-0 flex-1 font-medium">{h.title || "New risk"}</span>
        <RiskPill likelihood={h.likelihood} severity={h.severity} />
        <span className="text-subtle">to</span>
        <RiskPill likelihood={h.residualLikelihood} severity={h.residualSeverity} />
        <ChevronDown className={cn("size-4 text-subtle transition-transform", open && "rotate-180")} />
      </button>
      {open && (
        <div className="flex flex-col gap-3 border-t border-hairline px-4 py-4">
          <div className="grid gap-3 sm:grid-cols-2">
            <label className="flex flex-col gap-1 text-[12px]">
              Risk
              <input value={h.title} maxLength={TEXT.line} onChange={(e) => onChange({ title: e.target.value })} className={control} />
            </label>
            <label className="flex flex-col gap-1 text-[12px]">
              Who could be hurt
              <input value={h.who} maxLength={TEXT.line} onChange={(e) => onChange({ who: e.target.value })} className={control} />
            </label>
          </div>
          <div className="flex flex-wrap gap-3">
            {pick("How likely, before", h.likelihood, LIKELY, "likelihood")}
            {pick("How bad", h.severity, SEVERE, "severity")}
          </div>
          <label className="flex flex-col gap-1 text-[12px]">
            What we do about it (one per line)
            <textarea value={h.controls} rows={rowsFor(h.controls, 4)} maxLength={4_000} onChange={(e) => onChange({ controls: e.target.value })} className={area} />
          </label>
          <div className="flex flex-wrap gap-3">
            {pick("How likely, with that in place", h.residualLikelihood, LIKELY, "residualLikelihood")}
            {pick("How bad", h.residualSeverity, SEVERE, "residualSeverity")}
          </div>
          {canEdit && (
            <Button variant="ghost" className="self-start text-danger" onClick={onRemove}>
              <Trash2 />
              Remove
            </Button>
          )}
        </div>
      )}
    </li>
  );
}
