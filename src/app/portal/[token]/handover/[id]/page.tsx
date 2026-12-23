import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Check, ChevronLeft, ShieldCheck } from "lucide-react";
import { HandoverSignOff } from "@/components/portal/handover-sign-off";
import { PortalBlocked } from "@/components/portal/portal-gate";
import { PrintButton } from "@/components/portal/print-button";
import { CompanyMark } from "@/components/portal/quote-document";
import { StoredImage } from "@/components/stored-image";
import { formatAddress } from "@/core/clients";
import { handoverStatement } from "@/core/handover";
import { longDate } from "@/core/quote-snapshot";
import { id as uuid } from "@/core/schemas";
import { withTenant } from "@/db";
import { portalHandover } from "@/db/handover";
import { portalHeader } from "@/db/portal";
import { requirePortal } from "@/server/portal-auth";
import { privateUrl } from "@/server/storage";

export const metadata: Metadata = { title: { absolute: "Sign off your job" } };

/** The client checks the finished job: the list of things to put right, and their signature. */
export default async function HandoverPage({ params }: { params: Promise<{ token: string; id: string }> }) {
  const { token, id } = await params;
  const access = await requirePortal(token);
  if (!access) return <PortalBlocked token={token} />;
  if (!uuid.safeParse(id).success) notFound();
  const data = await withTenant(access.orgId, async (tx) => {
    const header = await portalHeader(tx, access.orgId, access.clientId);
    const handover = await portalHandover(tx, access.orgId, access.clientId, id);
    return header && handover ? { header, handover } : null;
  });
  if (!data) notFound();
  const { handover: h } = data;
  const s = h.snapshot;
  const open = h.snags.filter((x) => x.status === "open");
  const fixed = h.snags.filter((x) => x.status === "fixed");

  return (
    <div className="min-h-screen bg-muted font-sans text-[13.5px] text-ink antialiased print:bg-white">
      <header className="flex h-[60px] items-center gap-3 border-b border-hairline bg-white px-4 sm:px-10">
        <Link href={`/portal/${token}`} aria-label="Back to your quotes and projects" className="flex size-8 items-center justify-center rounded-md text-subtle hover:bg-accent print:hidden">
          <ChevronLeft className="size-4" />
        </Link>
        <CompanyMark company={data.header.company} />
        <div className="flex-1 font-semibold">{s.company}</div>
        {h.signedAt && <PrintButton />}
      </header>
      <main className="mx-auto flex max-w-[680px] flex-col gap-4 px-4 py-6 sm:py-8">
        <section className="rounded-[14px] bg-white px-6 py-5 shadow-ring">
          <h1 className="text-2xl font-semibold tracking-[-0.025em]">{h.signedAt ? "Signed off" : "Is everything right?"}</h1>
          <p className="mt-1 text-ink-2">
            {s.project.name}
            {s.project.siteAddress ? `, ${formatAddress(s.project.siteAddress)}` : ""}
          </p>
          {!h.signedAt && <p className="mt-3 leading-[1.55]">Have a walk round with this open on your phone. If something isn&apos;t right, add it to the list and {s.company} will put it right. When you&apos;re happy, sign at the bottom.</p>}
          {s.note && <p className="mt-3 rounded-[10px] bg-surface px-3.5 py-3 leading-[1.55] whitespace-pre-line">{s.note}</p>}
        </section>

        {h.signedAt ? (
          <section className="rounded-[14px] bg-white px-6 py-5 shadow-ring">
            <div className="flex items-center gap-2 font-semibold text-success">
              <Check className="size-4" />
              Signed on {longDate(h.signedAt)}
            </div>
            <p className="mt-3 leading-[1.55]">{handoverStatement(s)}</p>
            {s.outstanding.length > 0 && (
              <ul className="mt-2 list-disc pl-5 leading-[1.7]">
                {s.outstanding.map((o, i) => (
                  <li key={i}>
                    {o.title}
                    {o.location && <span className="text-subtle"> ({o.location})</span>}
                  </li>
                ))}
              </ul>
            )}
            <div className="mt-4 border-t border-hairline pt-3">
              <span className="font-signature text-[26px]">{h.signature}</span>
              <div className="text-subtle">{h.fullName}</div>
              <div className="mt-1 font-mono text-[10.5px] break-all text-subtle">Ref {h.contentHash.slice(0, 16)}</div>
            </div>
          </section>
        ) : (
          <>
            {[
              { title: open.length ? `Still to put right (${open.length})` : null, list: open },
              { title: fixed.length ? `Already put right (${fixed.length})` : null, list: fixed },
            ].map(
              (g) =>
                g.title && (
                  <section key={g.title} className="flex flex-col gap-2">
                    <h2 className="px-1 font-semibold">{g.title}</h2>
                    <ul className="overflow-hidden rounded-[14px] bg-white shadow-ring">
                      {g.list.map((x) => (
                        <li key={x.id} className="flex items-start gap-3 border-b border-muted px-5 py-3 last:border-0">
                          <span className={`mt-0.5 grid size-5 flex-none place-items-center rounded-full ${x.status === "fixed" ? "bg-success text-white" : "bg-warning-soft"}`}>{x.status === "fixed" && <Check className="size-3" strokeWidth={3} />}</span>
                          <div className="min-w-0 flex-1">
                            <div className="font-medium">{x.title}</div>
                            {x.location && <div className="text-[12.5px] text-subtle">{x.location}</div>}
                            {x.photos.length > 0 && (
                              <div className="mt-2 flex flex-wrap gap-1.5">
                                {x.photos.map((p, i) => (
                                  <a key={p.key} href={privateUrl(p.key)} target="_blank" rel="noreferrer noopener" className="size-16 overflow-hidden rounded-[8px] bg-muted">
                                    <StoredImage src={privateUrl(p.key)} alt={`${x.title}, photo ${i + 1}`} className="size-full object-cover" />
                                  </a>
                                ))}
                              </div>
                            )}
                          </div>
                        </li>
                      ))}
                    </ul>
                  </section>
                ),
            )}
            <HandoverSignOff token={token} handoverId={h.id} contentHash={h.contentHash} statement={handoverStatement(s)} company={s.company} openCount={open.length} />
          </>
        )}
        <div className="flex items-center gap-1.5 px-1 text-xs text-subtle">
          <ShieldCheck className="size-[13px]" />
          Private link from {s.company}. Powered by Builder OS.
        </div>
      </main>
    </div>
  );
}
