import type { Metadata } from "next";
import Link from "next/link";
import { FilePenLine } from "lucide-react";
import { requirePermission, withSession } from "@/auth/session";
import { Panel, ScreenTitle } from "@/components/app/app-shell";
import { LiveAppShell } from "@/components/app/live-app-shell";
import { ContractList } from "@/components/contracts/contract-list";
import { NewContractButton, UploadContractButton } from "@/components/contracts/new-contract";
import { CONTRACT_KIND_LABEL } from "@/core/contracts/doc";
import { longDate } from "@/core/quote-snapshot";
import { contractProjects, contractTemplateList, listContracts } from "@/db/contracts";
import { aiConfigured, aiReadsPictures } from "@/server/ai";
import { hasFeature } from "@/server/plan";

export const metadata: Metadata = { title: "Contracts" };
/** Reading an uploaded contract can take over a minute. */
export const maxDuration = 120;

export default async function ContractsPage({ searchParams }: { searchParams: Promise<Record<"new" | "project", string | string[] | undefined>> }) {
  const session = await requirePermission("contracts.edit");
  // The shell shows the upgrade panel instead of the page.
  if (!(await hasFeature("contracts"))) return <LiveAppShell active="contracts">{null}</LiveAppShell>;
  const q = await searchParams;
  const data = await withSession(session, async (tx) => ({ contracts: await listContracts(tx, session.orgId), templates: await contractTemplateList(tx, session.orgId), projects: await contractProjects(tx, session.orgId) }));
  return (
    <LiveAppShell active="contracts" crumbs={["Contracts", "All contracts"]}>
      <div className="flex min-w-0 flex-1 flex-col gap-4 overflow-auto bg-surface-2 px-4 py-5 lg:px-6">
        <ScreenTitle title="Contracts" subtitle="Written for you, filled in from the job, and signed online.">
          <UploadContractButton aiReads={aiConfigured()} pictures={aiReadsPictures()} />
          <NewContractButton projects={data.projects} templates={data.templates} startOpen={q.new === "1"} />
        </ScreenTitle>
        {data.contracts.length ? (
          <ContractList rows={data.contracts} />
        ) : (
          <Panel className="flex flex-col items-center gap-2 px-6 py-14 text-center">
            <FilePenLine className="size-6 text-subtle" strokeWidth={1.5} />
            <p className="font-medium">No contracts yet</p>
            <p className="max-w-[420px] text-subtle">Choose a project and most of the contract is done: the client, the dates, the work and the price come from what you&apos;ve already got.</p>
          </Panel>
        )}
        <section className="mt-3 flex flex-col gap-3">
          <div>
            <h2 className="text-[13.5px] font-semibold">Your templates</h2>
            <p className="text-subtle">Starting points for new contracts. Save one from any contract, or upload the one you use now.</p>
          </div>
          {data.templates.length > 0 && (
            <ul className="overflow-hidden rounded-[14px] bg-card shadow-ring">
              {data.templates.map((t) => (
                <li key={t.id} className="border-b border-line last:border-0">
                  <Link href={`/app/contracts/templates/${t.id}`} className="flex items-center gap-3 px-4 py-3 hover:bg-hover">
                    <span className="min-w-0 flex-1 truncate font-medium">{t.name}</span>
                    <span className="text-[12.5px] text-subtle">
                      {CONTRACT_KIND_LABEL[t.kind]} · {longDate(t.updatedAt)}
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </LiveAppShell>
  );
}
