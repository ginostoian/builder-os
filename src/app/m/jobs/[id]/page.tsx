import type { Metadata } from "next";
import { StoredImage } from "@/components/stored-image";
import { notFound } from "next/navigation";
import Link from "next/link";
import { ChevronRight, MapPin, MessageCircle, Navigation, Phone, ShieldCheck } from "lucide-react";
import { whatsappUrl } from "@/core/whatsapp";
import { AddReceipt } from "@/components/site/add-receipt";
import { CheckIn } from "@/components/site/check-in";
import { MyTasks } from "@/components/site/my-tasks";
import { SiteSnags } from "@/components/site/site-snags";
import { safetyForWorker } from "@/db/safety";
import { SAFETY_LABEL } from "@/core/safety";
import { listSnags } from "@/db/handover";
import { PostUpdate } from "@/components/site/post-update";
import { SiteFrame, SiteHeading } from "@/components/site/site-frame";
import { toMyTask } from "@/components/site/to-my-task";
import { formatAddress } from "@/core/clients";
import { formatGBP } from "@/core/money";
import { ukToday } from "@/core/payment-plan";
import { longDate } from "@/core/quote-snapshot";
import { can } from "@/core/roles";
import { id as uuid } from "@/core/schemas";
import { myReceipts } from "@/db/costs";
import { myJob, openVisit, workerForMember } from "@/db/site";
import { requirePermission, withSession } from "@/auth/session";
import { hasFeature } from "@/server/plan";
import { SiteLocked } from "@/components/site/site-locked";
import { privateUrl, storageConfigured } from "@/server/storage";

export const metadata: Metadata = { title: "Job" };

/** One of my jobs: how to get there, who the client is, my tasks there, check in, and post an update. */
export default async function SiteJobPage({ params }: { params: Promise<{ id: string }> }) {
  const session = await requirePermission("site.app");
  if (!(await hasFeature("site_app"))) return <SiteLocked office={can(session.role, "app.office")} />;
  const projectId = (await params).id;
  if (!uuid.safeParse(projectId).success) notFound();
  const today = ukToday();
  const data = await withSession(session, async (tx) => {
    const worker = await workerForMember(tx, session.orgId, session.memberId);
    if (!worker) return null;
    const job = await myJob(tx, session.orgId, { workerId: worker.id, memberId: session.memberId }, projectId);
    if (!job) return null;
    return { job, me: worker.id, safety: await safetyForWorker(tx, session.orgId, projectId, worker.id), snags: (await listSnags(tx, session.orgId, projectId)).filter((s) => s.status === "open"), open: await openVisit(tx, session.orgId, worker.id), receipts: await myReceipts(tx, session.orgId, session.memberId, projectId) };
  });
  if (!data) notFound();
  const { job } = data;
  const address = formatAddress(job.siteAddress);

  return (
    <SiteFrame eyebrow={job.clientName} title={job.name} back="/m" office={can(session.role, "app.office")} sync={{ memberId: session.memberId }}>
      {(address || job.clientPhone) && (
        <section className="flex flex-col gap-2 rounded-2xl bg-white p-3.5 shadow-ring">
          {address && (
            <div className="flex items-start gap-2.5">
              <MapPin className="mt-0.5 size-4 flex-none text-subtle" />
              <span className="flex-1">{address}</span>
            </div>
          )}
          <div className="flex gap-2">
            {address && (
              <a
                href={`https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(address)}`}
                target="_blank"
                rel="noreferrer"
                className="flex h-12 flex-1 items-center justify-center gap-2 rounded-xl bg-surface font-semibold shadow-ring"
              >
                <Navigation className="size-4" />
                Directions
              </a>
            )}
            {job.clientPhone && (
              <a href={`tel:${job.clientPhone}`} className="flex h-12 flex-1 items-center justify-center gap-2 rounded-xl bg-surface font-semibold shadow-ring">
                <Phone className="size-4" />
                Call {job.clientName.split(" ")[0]}
              </a>
            )}
            {job.clientPhone && (
              <a href={whatsappUrl(job.clientPhone, `Hi ${job.clientName.split(" ")[0]}, `)} target="_blank" rel="noopener noreferrer" aria-label={`WhatsApp ${job.clientName}`} className="flex size-12 flex-none items-center justify-center rounded-xl bg-surface shadow-ring">
                <MessageCircle className="size-5 text-[#25A244]" />
              </a>
            )}
          </div>
        </section>
      )}

      <CheckIn open={data.open ? { projectId: data.open.projectId, projectName: data.open.projectName, checkedInAt: data.open.checkedInAt.toISOString() } : null} jobs={[{ id: job.id, name: job.name }]} here={job.id} />

      {data.safety.length > 0 && (
        <ul className="overflow-hidden rounded-2xl bg-white shadow-ring">
          {data.safety.map((d) => (
            <li key={d.id} className="border-b border-line last:border-0">
              <Link href={`/m/safety/${d.id}`} className="flex items-center gap-3 px-4 py-3">
                <ShieldCheck className={`size-5 flex-none ${d.signed ? "text-success" : "text-warning"}`} />
                <span className="min-w-0 flex-1">
                  <span className="block font-medium">{SAFETY_LABEL[d.kind]}</span>
                  <span className="block text-xs text-subtle">{d.signed ? "You've signed this" : "Read and sign before you start"}</span>
                </span>
                <ChevronRight className="size-4 text-subtle" />
              </Link>
            </li>
          ))}
        </ul>
      )}

      <SiteHeading title="My tasks here" aside={job.tasks.length > 0 ? `${job.tasks.filter((t) => t.status === "done").length} of ${job.tasks.length} done` : undefined} />
      <MyTasks tasks={job.tasks.map((t) => toMyTask(t, today))} showJob={false} />

      <SiteHeading title="Post an update" />
      <PostUpdate projectId={job.id} projectName={job.name} photosEnabled={storageConfigured()} />

      <SiteHeading title="Snags" aside={data.snags.length > 0 ? `${data.snags.length} to put right` : undefined} />
      <SiteSnags
        projectId={job.id}
        photosEnabled={storageConfigured()}
        snags={data.snags.map((s) => ({ id: s.id, title: s.title, location: s.location, mine: s.workerId === data.me, workerName: s.workerName, photos: s.photos.map((p) => ({ url: privateUrl(p.key), after: p.after })) }))}
      />

      <SiteHeading title="Receipts" aside={data.receipts.length > 0 ? `${data.receipts.length} from you` : undefined} />
      <AddReceipt projectId={job.id} projectName={job.name} photosEnabled={storageConfigured()} />
      {data.receipts.length > 0 && (
        <ul className="overflow-hidden rounded-2xl bg-white shadow-ring">
          {data.receipts.slice(0, 5).map((r) => (
            <li key={r.id} className="flex items-center gap-3 border-b border-line px-4 py-2.5 last:border-0">
              <span className="min-w-0 flex-1">
                <span className="block truncate font-medium">{r.description}</span>
                <span className="block text-xs text-subtle">
                  {[r.supplier, r.spentOn === today ? "today" : longDate(r.spentOn), r.receipts.length ? "photo" : "no photo"].filter(Boolean).join(" · ")}
                </span>
              </span>
              <span className="tabular">{formatGBP(r.totalPence)}</span>
            </li>
          ))}
        </ul>
      )}

      {job.diary.length > 0 && (
        <>
          <SiteHeading title="Latest from site" />
          <ul className="flex flex-col gap-2">
            {job.diary.map((d) => (
              <li key={d.id} className="rounded-2xl bg-white p-3.5 shadow-ring">
                <div className="text-xs text-subtle">{d.entryDate === today ? "Today" : longDate(d.entryDate)}</div>
                <p className="mt-0.5 whitespace-pre-line">{d.body}</p>
                {d.photos.length > 0 && (
                  <div className="mt-2 grid grid-cols-4 gap-1.5">
                    {d.photos.map((p) => (
                      <a key={p.key} href={privateUrl(p.key)} target="_blank" rel="noreferrer" className="aspect-square overflow-hidden rounded-lg bg-muted">
                        <StoredImage src={privateUrl(p.key)} alt="Site photo" className="size-full object-cover" />
                      </a>
                    ))}
                  </div>
                )}
              </li>
            ))}
          </ul>
        </>
      )}
    </SiteFrame>
  );
}
