import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { Check, ChevronRight, CircleDashed, Plus, TriangleAlert } from "lucide-react";
import { requirePlatformAdmin } from "@/auth/platform-admin";
import { AdminShell } from "@/components/admin/admin-shell";
import { num } from "@/components/admin/format";
import { NewsStatusBadge, ukWhen } from "@/components/admin/newsletter-status";
import { Panel, ScreenTitle } from "@/components/app/app-shell";
import { Button } from "@/components/ui/button";
import { newsStatus } from "@/core/newsletter";
import { withPlatform } from "@/db";
import { listNewsletters, newsletterList } from "@/db/newsletters";
import { newsletterSetup } from "@/server/newsletter";
import { newNewsletterAction } from "./actions";

export const metadata: Metadata = { title: "Newsletter" };

export default async function AdminNewsletterPage() {
  const me = await requirePlatformAdmin();
  const [all, list] = await withPlatform(async (tx) => [await listNewsletters(tx), await newsletterList(tx)] as const);
  return (
    <AdminShell active="newsletter" who={me.email}>
      <ScreenTitle title="Newsletter" subtitle="Write it here and Resend sends it to everyone who asked for tips by email.">
        <form action={newNewsletterAction}>
          <Button type="submit">
            <Plus />
            Write a newsletter
          </Button>
        </form>
      </ScreenTitle>
      <Suspense fallback={null}>
        <Setup />
      </Suspense>
      <Panel className="flex flex-wrap items-baseline gap-x-2 px-4 py-3.5">
        <span className="text-[20px] font-semibold tabular">{num(list.length)}</span>
        <span className="text-ink-2">{list.length === 1 ? "person is" : "people are"} on the list</span>
        <Link href="/admin/leads?days=all" className="ml-auto text-ink-2 underline underline-offset-2 hover:text-ink">
          See who
        </Link>
      </Panel>
      <Panel className="overflow-hidden">
        <h2 className="px-4 pt-3.5 pb-3 font-semibold">Your newsletters</h2>
        {all.length === 0 ? (
          <p className="px-4 pb-4 text-ink-2">Nothing written yet. We promise people tips “about once a month”, so one a month is plenty.</p>
        ) : (
          <ul className="divide-y divide-hairline border-t border-hairline">
            {all.map((n) => {
              const status = newsStatus(n);
              const at = n.sentAt ?? n.scheduledFor;
              return (
                <li key={n.id}>
                  <Link href={`/admin/newsletter/${n.id}`} className="flex items-center gap-3 px-4 py-2.5 hover:bg-hover">
                    <span className="min-w-0 flex-1">
                      <span className="block truncate font-medium">{n.subject.trim() || "No subject yet"}</span>
                      <span className="block text-[12px] text-subtle">
                        {at ? ukWhen(at) : `Last changed ${ukWhen(n.updatedAt)}`}
                        {n.recipients !== null && ` · ${num(n.recipients)} ${n.recipients === 1 ? "person" : "people"}`}
                      </span>
                    </span>
                    <NewsStatusBadge status={status} />
                    <ChevronRight className="size-4 text-faint-2" />
                  </Link>
                </li>
              );
            })}
          </ul>
        )}
      </Panel>
    </AdminShell>
  );
}

async function Setup() {
  const s = await newsletterSetup();
  const code = "rounded bg-muted px-1 py-0.5 font-mono text-[11.5px]";
  if (s.from && s.key && s.domain === "verified" && !s.sameAsQuotes)
    return (
      <p className="flex items-center gap-1.5 text-[12.5px] text-ink-2">
        <Check className="size-4 text-success" />
        Sent from {s.from}, separate from customers&apos; quotes.
      </p>
    );
  const steps = [
    {
      ok: Boolean(s.from) && !s.sameAsQuotes && s.domain === "verified",
      title: "A separate address for marketing",
      note: !s.from ? (
        <>
          In Resend, add a domain such as <b>news.builder-os.co.uk</b> and its DNS records. Then set <code className={code}>MARKETING_EMAIL_FROM</code> in Vercel. Until then,
          guides and tips go from the address that sends quotes.
        </>
      ) : s.sameAsQuotes ? (
        "This is on the same domain as customers' quotes, so spam complaints about one could affect the other. Use a subdomain only for marketing."
      ) : s.domain === "verified" ? (
        s.from
      ) : s.domain === "waiting" ? (
        `${s.from}. Resend hasn't verified the domain yet. Check its DNS records there.`
      ) : s.domain === "missing" ? (
        `${s.from}. This domain isn't in your Resend account. Add it there, exactly as written after the @.`
      ) : (
        `${s.from}. We'll check it with Resend once the key works.`
      ),
    },
    {
      ok: s.key && s.domain !== "key_refused" && s.domain !== "unknown",
      title: "A key for the newsletter list",
      note: !s.key ? (
        <>
          In Resend, create an API key with <b>Full access</b> and set it as <code className={code}>MARKETING_RESEND_API_KEY</code> in Vercel, for Production only. Keep the quotes
          key as it is.
        </>
      ) : s.domain === "key_refused" ? (
        "Resend refused it. Check it's a “Full access” key and was copied in full."
      ) : s.domain === "unknown" ? (
        s.preview ? (
          "Newsletters are only sent from the live site, not previews."
        ) : (
          "We can't check it until the address is set and Resend answers."
        )
      ) : (
        "Working."
      ),
    },
  ];
  return (
    <Panel className="p-4">
      <h2 className="flex items-center gap-2 font-semibold">
        <TriangleAlert className="size-4 text-warning" />
        Before you can send
      </h2>
      <p className="mt-1 text-ink-2">You can write newsletters now. Redeploy in Vercel after changing any setting.</p>
      <ul className="mt-3 flex flex-col gap-3">
        {steps.map((x) => (
          <li key={x.title} className="flex gap-2.5">
            {x.ok ? (
              <Check aria-label="Done" className="mt-0.5 size-4 flex-none text-success" />
            ) : (
              <CircleDashed aria-label="To do" className="mt-0.5 size-4 flex-none text-warning" />
            )}
            <span>
              <span className="block font-medium">{x.title}</span>
              <span className="block max-w-[70ch] leading-normal text-ink-2">{x.note}</span>
            </span>
          </li>
        ))}
      </ul>
    </Panel>
  );
}
