import type { Metadata } from "next";
import { CoolingOff } from "@/components/app/quotes/cancellation-status";
import { contractStanding } from "@/db/cancellations";
import { cisOptions } from "@/db/cis";
import { CisProvider } from "@/components/app/costs/cis-context";
import { notFound } from "next/navigation";
import { LiveAppShell } from "@/components/app/live-app-shell";
import { JobCosts } from "@/components/app/costs/job-costs";
import { toExpense } from "@/components/app/costs/to-expense";
import { ProjectFiles } from "@/components/app/projects/project-files";
import { ProjectHeader } from "@/components/app/projects/project-header";
import { PROJECT_VIEWS, type ProjectView } from "@/components/app/projects/types";
import { SafetyPanel } from "@/components/app/projects/safety-panel";
import { SnagsPanel } from "@/components/app/projects/snags-panel";
import { ProjectOverview } from "@/components/app/projects/project-overview";
import { SiteDiary } from "@/components/app/projects/site-diary";
import { TasksWorkspace } from "@/components/app/projects/tasks-workspace";
import { ukToday } from "@/core/payment-plan";
import { isLate } from "@/core/projects";
import { quoteRef } from "@/core/quote";
import { can } from "@/core/roles";
import { id as uuid } from "@/core/schemas";
import { clientOptions } from "@/db/clients";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { hasFeature } from "@/server/plan";
import { PlanCard } from "@/components/floorplan/plan-card";
import { ContractList } from "@/components/contracts/contract-list";
import { NewContractButton } from "@/components/contracts/new-contract";
import { contractProject, contractTemplateList, listContracts } from "@/db/contracts";
import { listFloorPlans } from "@/db/floorplans";
import { listTakeoffs } from "@/db/takeoffs";
import { TakeoffList } from "@/components/takeoff/takeoff-list";
import { assignableMembers, assignableWorkers, getProject, listDiary, listFiles, projectMoney } from "@/db/projects";
import { projectSafety, safetyToCopy } from "@/db/safety";
import { listSnags, projectHandover } from "@/db/handover";
import { clientContact } from "@/db/sending";
import { emailConfigured } from "@/server/email";
import { costProjects, jobCosting } from "@/db/costs";
import { requirePermission, withSession } from "@/auth/session";
import { privateUrl, storageConfigured } from "@/server/storage";

export const metadata: Metadata = { title: "Project" };

export default async function ProjectPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ view?: string | string[] }> }) {
  const session = await requirePermission("projects.view");
  const { id } = await params;
  if (!uuid.safeParse(id).success) notFound();
  const raw = (await searchParams).view;
  const seesCosts = can(session.role, "costs.view");
  const seesContracts = can(session.role, "contracts.edit") && (await hasFeature("contracts"));
  const asked = PROJECT_VIEWS.find((v) => v.key === (Array.isArray(raw) ? raw[0] : raw))?.key ?? "overview";
  const view: ProjectView = (asked === "costs" && !seesCosts) || (asked === "contracts" && !seesContracts) ? "overview" : asked;
  const canEdit = can(session.role, "projects.edit");
  const seesMoney = can(session.role, "quotes.edit");
  const today = ukToday();
    const planHasFloorPlans = await hasFeature("floor_plans");
  const planHasTakeoffs = await hasFeature("takeoffs");

  const data = await withSession(session, async (tx) => {
    const found = await getProject(tx, session.orgId, id);
    if (!found) return undefined;
    const q = found.project.quoteId;
    return {
      found,
      contract: q ? await contractStanding(tx, session.orgId, q) : undefined,
      members: await assignableMembers(tx, session.orgId),
      workers: await assignableWorkers(tx, session.orgId),
      clients: canEdit ? await clientOptions(tx, session.orgId, found.project.clientId) : [],
      diary: await listDiary(tx, session.orgId, id),
      snags: await listSnags(tx, session.orgId, id),
      safety: view === "safety" ? await projectSafety(tx, session.orgId, id) : [],
      safetyCopies: view === "safety" ? await safetyToCopy(tx, session.orgId, id) : [],
      handover: view === "snags" ? await projectHandover(tx, session.orgId, id) : null,
      client: view === "snags" ? await clientContact(tx, session.orgId, found.project.clientId) : undefined,
      files: await listFiles(tx, session.orgId, id),
            takeoffs: view === "files" && planHasTakeoffs ? (await listTakeoffs(tx, session.orgId, { projectId: id })).takeoffs : null,
      floorPlans: view === "files" && planHasFloorPlans ? (await listFloorPlans(tx, session.orgId, { projectId: id })).plans : null,
      contracts: view === "contracts" ? { list: await listContracts(tx, session.orgId, { projectId: id }), templates: await contractTemplateList(tx, session.orgId), client: (await contractProject(tx, session.orgId, id))! } : null,
      money: q && seesMoney ? await projectMoney(tx, session.orgId, q) : null,
      costing: view === "costs" ? await jobCosting(tx, session.orgId, id) : null,
      costProjects: view === "costs" ? await costProjects(tx, session.orgId) : [],
      cis: view === "costs" ? await cisOptions(tx, session.orgId) : null,
    };
  });
  if (!data) notFound();
  const { found, floorPlans, takeoffs } = data;
  const p = found.project;
  const tasks = found.tasks;

  return (
    <LiveAppShell active="board" crumbs={["Projects", p.name]}>
      <ProjectHeader
        projectId={p.id}
        view={view}
        values={{ name: p.name, clientId: p.clientId, status: p.status, startDate: p.startDate, endDate: p.endDate, managerMemberId: p.managerMemberId, siteAddress: p.siteAddress, shareProgress: p.shareProgress }}
        clientId={p.clientId}
        clientName={found.clientName}
        managerName={found.managerName}
        quote={p.quoteId && found.quoteNumber ? { id: p.quoteId, ref: quoteRef(found.quoteNumber) } : null}
        counts={{ diary: data.diary.length, files: data.files.length, snags: data.snags.filter((x) => x.status === "open").length, late: tasks.filter((t) => isLate(t, today)).length }}
        canEdit={canEdit}
        showCosts={seesCosts}
        showContracts={seesContracts}
        clients={data.clients}
        members={data.members}
      />
      {data.contract?.status === "cancelled" && canEdit && (
        <div className="px-4 pt-4 lg:px-6">
          <div className="rounded-lg bg-danger-soft px-3.5 py-2.5 text-danger">The client cancelled this contract. Stop work and orders, then put the project on hold.</div>
        </div>
      )}
      {data.contract?.status === "accepted" && data.contract.startEarly !== null && canEdit && (
        <div className="px-4 pt-4 empty:hidden lg:px-6">
          <CoolingOff acceptedAt={data.contract.acceptedAt} startEarly={data.contract.startEarly} />
        </div>
      )}
      {view === "overview" && (
        <ProjectOverview
          projectId={p.id}
          quoteId={p.quoteId}
          tasks={tasks}
          phases={found.phases}
          today={today}
          diary={data.diary.map((d) => ({ id: d.id, entryDate: d.entryDate, body: d.body, authorName: d.authorName, photos: d.photos.length }))}
          money={data.money}
          shareProgress={p.shareProgress}
        />
      )}
      {(view === "board" || view === "list" || view === "timeline") && (
        <TasksWorkspace view={view} projectId={p.id} tasks={tasks} phases={found.phases} workers={data.workers} today={today} canEdit={canEdit} projectStart={p.startDate} projectEnd={p.endDate} />
      )}
      {view === "diary" && (
        <SiteDiary
          projectId={p.id}
          entries={data.diary.map((d) => ({ ...d, photos: d.photos.map((ph) => ({ url: privateUrl(ph.key) })) }))}
          today={today}
          canEdit={canEdit}
          storageEnabled={storageConfigured()}
          shareProgress={p.shareProgress}
        />
      )}
      {view === "safety" && <SafetyPanel projectId={p.id} docs={data.safety} copies={data.safetyCopies} canEdit={canEdit} />}
      {view === "snags" && (
        <SnagsPanel
          projectId={p.id}
          clientId={p.clientId}
          clientName={found.clientName}
          clientEmail={data.client?.email ?? null}
          emailEnabled={emailConfigured()}
          snags={data.snags.map((s) => ({ ...s, photos: s.photos.map((ph) => ({ url: privateUrl(ph.key), after: ph.after })) }))}
          handover={data.handover && { ...data.handover, snapshot: data.handover.snapshot ? { outstanding: data.handover.snapshot.outstanding } : null }}
          workers={data.workers}
          canEdit={canEdit}
          storageEnabled={storageConfigured()}
        />
      )}
      {data.contracts && (
        <section className="flex flex-1 flex-col gap-4 overflow-auto bg-surface-2 px-4 py-5 lg:px-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <p className="max-w-[520px] text-ink-2">The contract for this job, filled in from the client, the project and the quote. {found.clientName} reads and signs it online.</p>
            <NewContractButton projects={[data.contracts.client]} templates={data.contracts.templates} projectId={p.id} />
          </div>
          {data.contracts.list.length > 0 ? <ContractList rows={data.contracts.list} inProject /> : <p className="rounded-[14px] bg-card px-6 py-10 text-center text-subtle shadow-ring">No contract for this project yet.</p>}
        </section>
      )}
      {view === "files" && (
        <>
        <ProjectFiles
          projectId={p.id}
          files={data.files.map((f) => ({ id: f.id, name: f.name, url: privateUrl(f.storageKey), contentType: f.contentType, sizeBytes: f.sizeBytes, shareWithClient: f.shareWithClient, uploadedByName: f.uploadedByName, createdAt: f.createdAt }))}
          canEdit={canEdit}
          storageEnabled={storageConfigured()}
          shareProgress={p.shareProgress}
        />
                    {takeoffs && (
            <section className="mt-5 flex flex-col gap-3">
              <div className="flex items-center justify-between gap-3">
                <h2 className="text-[13.5px] font-semibold">Takeoffs</h2>
                {canEdit && (
                  <Button variant="secondary" asChild>
                    <Link href={`/app/takeoffs?new=1&project=${p.id}`}>New takeoff</Link>
                  </Button>
                )}
              </div>
              {takeoffs.length > 0 ? <TakeoffList takeoffs={takeoffs} /> : <p className="text-subtle">None for this project yet.</p>}
            </section>
          )}
          {floorPlans && (
            <section className="mt-5 flex flex-col gap-3">
              <div className="flex items-center justify-between gap-3">
                <h2 className="text-[13.5px] font-semibold">Floor plans</h2>
                {canEdit && (
                  <Button variant="secondary" asChild>
                    <Link href={`/app/floor-plans?new=1&project=${p.id}`}>New floor plan</Link>
                  </Button>
                )}
              </div>
              {floorPlans.length > 0 ? (
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-3">
                  {floorPlans.map((f) => (
                    <PlanCard key={f.id} plan={f} />
                  ))}
                </div>
              ) : (
                <p className="text-subtle">None for this project yet.</p>
              )}
            </section>
          )}
        </>
      )}
      {view === "costs" && data.costing && (
        <CisProvider subcontractors={data.cis}>
        <JobCosts
          projectId={p.id}
          quoteId={p.quoteId}
          costing={data.costing}
          expenses={data.costing.expenses.map(toExpense)}
          projects={data.costProjects.map((x) => ({ id: x.id, name: x.name }))}
          canEdit={can(session.role, "costs.edit")}
          storageEnabled={storageConfigured()}
        />
        </CisProvider>
      )}
    </LiveAppShell>
  );
}
