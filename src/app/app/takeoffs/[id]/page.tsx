import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { requirePermission, withSession } from "@/auth/session";
import { LiveAppShell } from "@/components/app/live-app-shell";
import { TakeoffScreen } from "@/components/takeoff/takeoff-editor";
import { can } from "@/core/roles";
import { id as uuid } from "@/core/schemas";
import { clientOptions } from "@/db/clients";
import { costProjects } from "@/db/costs";
import { libraryForQuotes } from "@/db/quotes";
import { getTakeoff, listSets, quotesWithTakeoff } from "@/db/takeoffs";
import { hasFeature } from "@/server/plan";

export const metadata: Metadata = { title: "Takeoff" };
/** Uploading a part of a drawing, or a marked-up page, can take a while on a slow connection. */
export const maxDuration = 60;

export default async function TakeoffPage({ params }: { params: Promise<{ id: string }> }) {
  // Everyone who can open the office app can edit takeoffs, so there's no read-only view.
  const session = await requirePermission("projects.edit");
  const { id } = await params;
  if (!uuid.safeParse(id).success) notFound();
  if (!(await hasFeature("takeoffs"))) return <LiveAppShell active="takeoffs">{null}</LiveAppShell>;
  const seesPrices = can(session.role, "quotes.edit");
  const data = await withSession(session, async (tx) => {
    const takeoff = await getTakeoff(tx, session.orgId, id);
    return (
      takeoff && {
        takeoff,
        projects: await costProjects(tx, session.orgId),
        clients: await clientOptions(tx, session.orgId, takeoff.clientId ?? undefined),
        library: await libraryForQuotes(tx, session.orgId),
        sets: await listSets(tx, session.orgId),
        quotes: seesPrices ? await quotesWithTakeoff(tx, session.orgId, id) : null,
      }
    );
  });
  if (!data) notFound();
  const { takeoff } = data;
  // Rates never reach the browser of someone who doesn't work on quotes.
  const library = seesPrices
    ? data.library
    : data.library.map((s) => ({ ...s, ratePence: 0, defaultMarkupBps: null, items: s.items.map((i) => ({ ...i, ratePence: 0, defaultMarkupBps: null })) }));
  return (
    <LiveAppShell active="takeoffs" crumbs={["Takeoffs", takeoff.name]}>
      <TakeoffScreen
        key={takeoff.id}
        takeoff={{
          id: takeoff.id,
          name: takeoff.name,
          projectId: takeoff.projectId,
          projectName: takeoff.projectName,
          clientId: takeoff.clientId,
          clientName: takeoff.clientName,
          revision: takeoff.revision,
          content: takeoff.content,
        }}
        quotes={data.quotes?.map(({ id, number, title }) => ({ id, number, title })) ?? null}
        library={library}
        sets={data.sets}
        links={{ projects: data.projects.map(({ id, name }) => ({ id, name })), clients: data.clients.map(({ id, name }) => ({ id, name })) }}
      />
    </LiveAppShell>
  );
}
