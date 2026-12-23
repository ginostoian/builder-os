"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Check, ExternalLink, ShieldCheck } from "lucide-react";
import { createSafetyAction } from "@/app/app/projects/safety-actions";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { SAFETY_JOBS, SAFETY_LABEL, needsF10, type SafetyKind } from "@/core/safety";
import { shortDate } from "@/core/pipeline";
import { cn } from "@/lib/utils";
import { control } from "../form-fields";

type Doc = {
  id: string;
  kind: SafetyKind;
  title: string;
  issue: { id: string; version: number; issuedAt: Date; changed: boolean; signed: { id: string; fullName: string; company: string | null }[]; waiting: string[] } | null;
};

/** The job's safety paperwork: what's issued, who's signed, and who's on site without having read it. */
export function SafetyPanel({ projectId, docs, copies, canEdit }: { projectId: string; docs: Doc[]; copies: { id: string; kind: SafetyKind; title: string }[]; canEdit: boolean }) {
  return (
    <div className="min-h-0 flex-1 overflow-auto bg-surface-2 px-4 py-4 lg:px-6">
      <div className="mx-auto flex max-w-[860px] flex-col gap-4">
        {!docs.some((d) => d.kind === "cpp") && (
          <p className="rounded-[12px] bg-warning-soft px-5 py-3.5 leading-[1.55] text-ink-2">
            <span className="font-medium text-ink">No construction phase plan yet.</span> The CDM Regulations 2015 ask for one on every construction project before work starts, including a bathroom in someone&apos;s house. It can be short.
          </p>
        )}
        {docs.map((d) => (
          <section key={d.id} className="rounded-[12px] bg-white px-5 py-4 shadow-ring">
            <div className="flex flex-wrap items-start gap-3">
              <div className="min-w-[220px] flex-1">
                <div className="text-[12px] text-subtle">{SAFETY_LABEL[d.kind]}</div>
                <Link href={`/app/projects/${projectId}/safety/${d.id}`} className="font-semibold hover:underline">
                  {d.title}
                </Link>
                <div className="mt-1.5 flex flex-wrap items-center gap-2 text-subtle">
                  {d.issue ? (
                    <>
                      <Badge tone="green">Issued</Badge>
                      Version {d.issue.version}, {shortDate(d.issue.issuedAt)}
                      {d.issue.changed && <Badge tone="amber">Edited since. Issue it again</Badge>}
                    </>
                  ) : (
                    <Badge tone="grey">Draft</Badge>
                  )}
                </div>
              </div>
              <div className="flex gap-2">
                {d.issue && (
                  <Button asChild variant="secondary">
                    <Link href={`/app/safety/${d.issue.id}`}>
                      <ExternalLink />
                      View or print
                    </Link>
                  </Button>
                )}
                <Button asChild variant={d.issue ? "ghost" : "primary"}>
                  <Link href={`/app/projects/${projectId}/safety/${d.id}`}>{canEdit ? (d.issue ? "Edit" : "Check and issue") : "Open"}</Link>
                </Button>
              </div>
            </div>
            {d.issue && (
              <div className="mt-3 flex flex-col gap-1.5 border-t border-hairline pt-3">
                {d.issue.signed.length > 0 && (
                  <p className="flex items-start gap-2">
                    <Check className="mt-0.5 size-3.5 flex-none text-success" />
                    <span>
                      <span className="font-medium">Signed:</span> {d.issue.signed.map((s) => (s.company ? `${s.fullName} (${s.company})` : s.fullName)).join(", ")}
                    </span>
                  </p>
                )}
                {d.issue.waiting.length > 0 ? (
                  <p className="text-warning">
                    <span className="font-medium">On this job and not signed:</span> {d.issue.waiting.join(", ")}
                  </p>
                ) : (
                  d.issue.signed.length > 0 && <p className="text-subtle">Everyone with work on this job has signed. Subcontractors can sign on any of your team&apos;s phones.</p>
                )}
              </div>
            )}
          </section>
        ))}
        {canEdit && <NewDocument projectId={projectId} copies={copies} hasPlan={docs.some((d) => d.kind === "cpp")} />}
        <F10Check />
      </div>
    </div>
  );
}

function NewDocument({ projectId, copies, hasPlan }: { projectId: string; copies: { id: string; kind: SafetyKind; title: string }[]; hasPlan: boolean }) {
  const router = useRouter();
  const [kind, setKind] = React.useState<SafetyKind>(hasPlan ? "rams" : "cpp");
  const [from, setFrom] = React.useState(SAFETY_JOBS[0].key);
  const [error, setError] = React.useState<string>();
  const [pending, startTransition] = React.useTransition();
  const mine = copies.filter((c) => c.kind === kind);
  return (
    <form
      className="flex flex-col gap-3 rounded-[12px] bg-white px-5 py-4 shadow-ring"
      onSubmit={(e) => {
        e.preventDefault();
        startTransition(async () => {
          const copy = from.startsWith("copy:") ? from.slice(5) : undefined;
          const r = await createSafetyAction({ projectId, kind, job: copy ? "general" : from, copyFrom: copy });
          if (r.ok) router.push(`/app/projects/${projectId}/safety/${r.id}`);
          else setError(r.message);
        });
      }}
    >
      <h2 className="flex items-center gap-2 font-semibold">
        <ShieldCheck className="size-4 text-subtle" />
        New safety document
      </h2>
      <div className="flex flex-wrap items-end gap-2">
        <label className="flex min-w-[220px] flex-1 flex-col gap-1 text-[12.5px] font-medium">
          What do you need?
          <select value={kind} onChange={(e) => (setKind(e.target.value as SafetyKind), setFrom(SAFETY_JOBS[0].key))} className={control}>
            <option value="cpp">Construction phase plan</option>
            <option value="rams">Risk assessment &amp; method statement (RAMS)</option>
          </select>
        </label>
        <label className="flex min-w-[220px] flex-1 flex-col gap-1 text-[12.5px] font-medium">
          Start from
          <select value={from} onChange={(e) => setFrom(e.target.value)} className={control}>
            <optgroup label="Kind of job">
              {SAFETY_JOBS.map((j) => (
                <option key={j.key} value={j.key}>
                  {j.label}
                </option>
              ))}
            </optgroup>
            {mine.length > 0 && (
              <optgroup label="One you've already written">
                {mine.map((c) => (
                  <option key={c.id} value={`copy:${c.id}`}>
                    {c.title}
                  </option>
                ))}
              </optgroup>
            )}
          </select>
        </label>
        <Button type="submit" disabled={pending}>
          {pending ? "Starting…" : "Start"}
        </Button>
      </div>
      {error && <p className="text-danger">{error}</p>}
    </form>
  );
}

/** Whether HSE has to be told about the job. Worked out on screen; nothing is saved. */
function F10Check() {
  const [days, setDays] = React.useState("");
  const [most, setMost] = React.useState("");
  const [average, setAverage] = React.useState("");
  const ready = [days, most, average].every((v) => Number(v) > 0);
  const notify = ready && needsF10({ workingDays: Number(days), mostAtOnce: Number(most), averageOnSite: Number(average) });
  return (
    <details className="rounded-[12px] bg-white px-5 py-4 shadow-ring">
      <summary className="cursor-pointer font-semibold">Do you need to tell HSE? (F10)</summary>
      <div className="mt-3 flex flex-wrap gap-3">
        {(
          [
            ["Working days on site", days, setDays],
            ["Most people on site at once", most, setMost],
            ["People on a normal day", average, setAverage],
          ] as const
        ).map(([label, value, set]) => (
          <label key={label} className="flex min-w-[160px] flex-1 flex-col gap-1 text-[12.5px]">
            {label}
            <input type="number" min={1} value={value} onChange={(e) => set(e.target.value)} className={control} />
          </label>
        ))}
      </div>
      {ready && (
        <p className={cn("mt-3", notify ? "text-warning" : "text-ink-2")}>
          {notify ? (
            <>
              <span className="font-medium">Yes.</span> HSE has to be told before work starts, by the client. On someone&apos;s own home that usually falls to you.{" "}
              <a href="https://www.hse.gov.uk/forms/notification/f10.htm" target="_blank" rel="noopener noreferrer" className="underline underline-offset-2">
                Send HSE the F10 form
              </a>
              , and put a copy up on site.
            </>
          ) : (
            "Not on these numbers. You still need the construction phase plan."
          )}
        </p>
      )}
      <p className="mt-2 text-[12px] text-subtle">You must notify if the job lasts more than 30 working days with more than 20 people at once at any point, or adds up to more than 500 days of work across everyone.</p>
    </details>
  );
}
