"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { answerFeedbackAction, askForAccessAction, linkFeedbackAction, openCompanyAction, type AdminResult } from "@/app/admin/feedback-actions";
import { Field, control } from "@/components/app/form-fields";
import { Button } from "@/components/ui/button";
import { FEEDBACK_STATUSES, feedbackStatusLabel, type FeedbackKind, type FeedbackStatus } from "@/core/feedback";
import { TEXT } from "@/core/limits";
import type { SupportState } from "@/core/support-access";
import { cn } from "@/lib/utils";

const Said = ({ r }: { r: AdminResult | undefined }) =>
  r?.message ? (
    <p role={r.ok ? "status" : "alert"} className={r.ok ? "text-success" : "text-danger"}>
      {r.message}
    </p>
  ) : null;

/** Reply, change the status, or both at once. */
export function AnswerFeedback({ orgId, id, kind, status }: { orgId: string; id: string; kind: FeedbackKind; status: FeedbackStatus }) {
  const router = useRouter();
  const [reply, setReply] = React.useState("");
  const [next, setNext] = React.useState<FeedbackStatus>(status);
  const [said, setSaid] = React.useState<AdminResult>();
  const [pending, start] = React.useTransition();
  return (
    <form
      className="flex flex-col gap-3 rounded-xl bg-card p-4 shadow-ring"
      onSubmit={(e) => {
        e.preventDefault();
        start(async () => {
          const r = await answerFeedbackAction(orgId, id, { reply, status: next });
          setSaid(r);
          if (r.ok) {
            setReply("");
            router.refresh();
          }
        });
      }}
    >
      <Field label="Reply">
        <textarea className={cn(control, "h-auto min-h-[100px] py-2")} value={reply} onChange={(e) => setReply(e.target.value)} maxLength={TEXT.description} placeholder="Thanks for telling us…" />
      </Field>
      <div className="flex flex-wrap items-end gap-3">
        <Field label="Status" className="w-48">
          <select className={control} value={next} onChange={(e) => setNext(e.target.value as FeedbackStatus)}>
            {FEEDBACK_STATUSES.map((s) => (
              <option key={s} value={s}>
                {feedbackStatusLabel(kind, s)}
              </option>
            ))}
          </select>
        </Field>
        <Button type="submit" disabled={pending || (!reply.trim() && next === status)}>
          {pending ? "Sending…" : reply.trim() ? "Send" : "Save status"}
        </Button>
        <Said r={said} />
      </div>
    </form>
  );
}

export function LinkToRoadmap({ orgId, id, current, items }: { orgId: string; id: string; current: string | null; items: { id: string; label: string }[] }) {
  const router = useRouter();
  const [said, setSaid] = React.useState<AdminResult>();
  const [pending, start] = React.useTransition();
  return (
    <div className="flex flex-col gap-2">
      <select
        aria-label="Roadmap item"
        className={control}
        value={current ?? ""}
        disabled={pending}
        onChange={(e) => {
          const to = e.target.value || null;
          start(async () => {
            setSaid(await linkFeedbackAction(orgId, id, to));
            router.refresh();
          });
        }}
      >
        <option value="">Not on the roadmap</option>
        {items.map((i) => (
          <option key={i.id} value={i.id}>
            {i.label}
          </option>
        ))}
      </select>
      <Said r={said} />
      {!current && (
        <Link href={`/admin/roadmap/new?org=${orgId}&feedback=${id}`} className="self-start underline underline-offset-2">
          Add it as a new item
        </Link>
      )}
    </div>
  );
}

/** Ask a company to let us in, or go in once they have. */
export function SupportAccessPanel({ orgId, state, until }: { orgId: string; state: SupportState; until: string | null }) {
  const [reason, setReason] = React.useState("");
  const [said, setSaid] = React.useState<AdminResult>();
  const [pending, start] = React.useTransition();
  if (state === "open")
    return (
      <div className="flex flex-col items-start gap-3">
        <p className="text-ink-2">They&apos;ve let you in until {until}. You can set things up, but not send, sign, take money or delete. They see what you do.</p>
        <Button disabled={pending} onClick={() => start(async () => setSaid(await openCompanyAction(orgId)))}>
          {pending ? "Opening…" : "Open their company"}
        </Button>
        <Said r={said} />
      </div>
    );
  if (state === "asked") return <p className="text-ink-2">You&apos;ve asked. You can go in once one of their Admins says yes, in Settings, Help from Builder OS.</p>;
  return (
    <form
      className="flex flex-col items-start gap-3"
      onSubmit={(e) => {
        e.preventDefault();
        start(async () => setSaid(await askForAccessAction(orgId, reason)));
      }}
    >
      <p className="text-ink-2">Ask to come in and set things up, such as importing their clients and price list. It lasts 7 days, and they can stop it.</p>
      <Field label="Why (they'll see this)" className="w-full">
        <input className={control} value={reason} onChange={(e) => setReason(e.target.value)} maxLength={TEXT.line} placeholder="To import the client list you sent us" />
      </Field>
      <Button type="submit" disabled={pending}>
        {pending ? "Asking…" : "Ask for access"}
      </Button>
      <Said r={said} />
    </form>
  );
}
