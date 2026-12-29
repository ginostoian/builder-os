import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { requirePlatformAdmin } from "@/auth/platform-admin";
import { AdminShell } from "@/components/admin/admin-shell";
import { num } from "@/components/admin/format";
import { CancelNewsletter, SettleNewsletter } from "@/components/admin/newsletter-buttons";
import { NewsletterEditor } from "@/components/admin/newsletter-editor";
import { NewsletterPreview } from "@/components/admin/newsletter-preview";
import { NewsStatusBadge, ukWhen } from "@/components/admin/newsletter-status";
import { Panel, ScreenTitle } from "@/components/app/app-shell";
import { Button } from "@/components/ui/button";
import { newsStatus } from "@/core/newsletter";
import { addDays, ukToday } from "@/core/payment-plan";
import { id as uuid } from "@/core/schemas";
import { withPlatform } from "@/db";
import { getNewsletter, newsletterList, type NewsletterRow } from "@/db/newsletters";
import { newsletterReady, newsletterResults } from "@/server/newsletter";
import { newNewsletterAction } from "../actions";

export const metadata: Metadata = { title: "Newsletter" };
/** Sending copies new people on the list to Resend first, a few a second. */
export const maxDuration = 120;

export default async function AdminNewsletterEditPage({ params }: { params: Promise<{ id: string }> }) {
  const me = await requirePlatformAdmin();
  const { id } = await params;
  if (!uuid.safeParse(id).success) notFound();
  const [n, list] = await withPlatform(async (tx) => [await getNewsletter(tx, id), await newsletterList(tx)] as const);
  if (!n) notFound();
  const status = newsStatus(n);
  const back = (
    <Link href="/admin/newsletter" className="flex items-center gap-1.5 self-start text-[12px] text-ink-2 hover:text-ink">
      <ArrowLeft className="size-3.5" />
      Newsletter
    </Link>
  );
  const content = { subject: n.subject, preview: n.preview, doc: n.doc, buttonLabel: n.buttonLabel, buttonUrl: n.buttonUrl };
  if (status === "draft")
    return (
      <AdminShell active="newsletter" who={me.email}>
        {back}
        <NewsletterEditor
          key={n.id}
          id={n.id}
          revision={n.revision}
          initial={content}
          people={list.length}
          ready={newsletterReady()}
          today={ukToday()}
          tomorrow={addDays(ukToday(), 1)}
        />
      </AdminShell>
    );
  const at = n.sentAt ?? n.scheduledFor;
  const people = n.recipients === null ? "" : ` to ${num(n.recipients)} ${n.recipients === 1 ? "person" : "people"}`;
  return (
    <AdminShell active="newsletter" who={me.email}>
      {back}
      <ScreenTitle
        title={n.subject}
        subtitle={
          status === "sending" ? "Being handed over to Resend." : status === "scheduled" ? `Goes out ${at ? ukWhen(at) : ""}${people}.` : `Sent ${at ? ukWhen(at) : ""}${people}.`
        }
      >
        <NewsStatusBadge status={status} />
        <form action={newNewsletterAction}>
          <input type="hidden" name="copy" value={n.id} />
          <Button type="submit" variant="secondary">
            Write another from this
          </Button>
        </form>
      </ScreenTitle>
      {status === "scheduled" && (
        <Panel className="flex flex-wrap items-center gap-3 p-4">
          <p className="min-w-0 flex-1 text-ink-2">To change it, call it off first. It goes back to being a draft. Anyone who unsubscribes before then won&apos;t get it.</p>
          <CancelNewsletter id={n.id} />
        </Panel>
      )}
      {status === "sending" && (
        <Panel className="flex flex-wrap items-center gap-3 p-4">
          <p className="min-w-0 flex-1 text-ink-2">
            This normally takes a few seconds. If it still says this after five minutes, press the button. We ask Resend whether it went. If it didn&apos;t, it becomes a draft
            again.
          </p>
          <SettleNewsletter id={n.id} />
        </Panel>
      )}
      {status === "sent" && (
        <Suspense fallback={<Panel className="p-4 text-subtle">Getting the results from Resend…</Panel>}>
          <Results n={n} />
        </Suspense>
      )}
      <Panel className="max-w-[680px] overflow-hidden">
        <NewsletterPreview n={content} />
      </Panel>
    </AdminShell>
  );
}

async function Results({ n }: { n: NewsletterRow }) {
  const r = await newsletterResults(n);
  if (!r) return <Panel className="p-4 text-ink-2">Resend can&apos;t give us the results right now. You can also see them under Broadcasts in Resend.</Panel>;
  if (r.status === "draft")
    return (
      <Panel className="flex flex-wrap items-center gap-3 bg-warning-soft/40 p-4">
        <p className="min-w-0 flex-1">Resend says this never went out: it was called off there.</p>
        <CancelNewsletter id={n.id} label="Make it a draft again" />
      </Panel>
    );
  const cells = [
    ["Delivered", r.delivered],
    ["Bounced", r.bounced],
    ["Unsubscribed", r.unsubscribed],
    ["Marked as spam", r.complained],
  ] as const;
  return (
    <Panel className="overflow-hidden">
      <dl className="grid grid-cols-2 sm:grid-cols-4">
        {cells.map(([label, value]) => (
          <div key={label} className="flex flex-col-reverse px-4 py-3.5">
            <dt className="text-[12px] text-subtle">{label}</dt>
            <dd className="text-[20px] font-semibold tabular">{num(value)}</dd>
          </div>
        ))}
      </dl>
      <p className="border-t border-line px-4 py-3 text-[12px] text-subtle">
        {r.status === "queued" ? "Still going out, so these will rise. " : ""}We don&apos;t track who opens it or what they click. Keep spam reports below 1 in every 1,250 people:
        Resend can pause sending above that.
      </p>
    </Panel>
  );
}
