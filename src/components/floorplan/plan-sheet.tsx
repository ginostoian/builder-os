import { formatArea, formatLength } from "@/core/floorplan/geometry";
import type { PlanDoc } from "@/core/floorplan/plan";
import { findRooms, planTotals } from "@/core/floorplan/rooms";
import { PlanSvg } from "./plan-svg";

const day = new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "long", year: "numeric", timeZone: "Europe/London" });

/** What the wall colours mean, when there's more than one. */
export function PlanKey({ doc }: { doc: PlanDoc }) {
  const kinds = new Set(doc.walls.map((w) => w.kind));
  if (kinds.size < 2) return null;
  return (
    <p className="mb-3 flex flex-wrap gap-4 text-[12px] text-ink-2">
      <span className="flex items-center gap-1.5"><i className="h-2 w-5 bg-(--plan-wall)" /> Existing wall</span>
      {kinds.has("new") && <span className="flex items-center gap-1.5"><i className="h-2 w-5 bg-(--plan-new)" /> New wall</span>}
      {kinds.has("remove") && <span className="flex items-center gap-1.5"><i className="h-2 w-5 border border-dashed border-(--plan-remove)" /> Wall to remove</span>}
    </p>
  );
}

/** The plan on paper: A4 landscape, always light, with the room sizes underneath. */
export function PlanSheet({ company, name, job, updatedAt, doc }: { company: string; name: string; job: string; updatedAt: Date; doc: PlanDoc }) {
  const rooms = findRooms(doc);
  const totals = planTotals(doc, rooms);
  return (
    <div className="light rounded-[14px] bg-card p-6 shadow-ring sm:p-9 print:rounded-none print:p-0 print:shadow-none">
      <style>{"@page { size: A4 landscape; margin: 12mm; }"}</style>
      <header className="flex items-start justify-between gap-6 border-b border-hairline pb-4">
        <div>
          <h1 className="text-[19px] font-semibold tracking-[-0.02em]">{name}</h1>
          {job && <p className="text-ink-2">{job}</p>}
        </div>
        <div className="text-right">
          <p className="font-medium">{company}</p>
          <p className="text-subtle">{day.format(updatedAt)}</p>
        </div>
      </header>
      {doc.walls.length + doc.items.length + doc.labels.length === 0 ? (
        <p className="py-20 text-center text-subtle">Nothing drawn yet.</p>
      ) : (
        <PlanSvg doc={doc} width={1000} height={520} detail title={`Floor plan: ${name}`} className="mx-auto my-5 block h-[620px] max-h-[70vh] w-full print:my-3 print:h-[138mm] print:max-h-none" />
      )}
      <PlanKey doc={doc} />
      {rooms.length > 0 && (
        <table className="w-full break-inside-avoid border-t border-hairline text-left text-[12.5px]">
          <thead className="text-subtle">
            <tr>
              <th className="py-1.5 font-medium">Room</th>
              <th className="py-1.5 text-right font-medium">Floor</th>
              <th className="py-1.5 text-right font-medium">Around the walls</th>
            </tr>
          </thead>
          <tbody className="tabular">
            {rooms.map((r, i) => (
              <tr key={i} className="border-t border-line">
                <td className="py-1.5">{r.label?.text ?? "Unnamed room"}</td>
                <td className="py-1.5 text-right">{formatArea(r.area)}</td>
                <td className="py-1.5 text-right">{formatLength(r.perimeter)}</td>
              </tr>
            ))}
            {rooms.length > 1 && (
              <tr className="border-t border-hairline font-medium">
                <td className="py-1.5">Total</td>
                <td className="py-1.5 text-right">{formatArea(totals.floor)}</td>
                <td />
              </tr>
            )}
          </tbody>
        </table>
      )}
      <p className="mt-4 text-[11.5px] text-subtle">Sizes in metres, measured inside the walls. Check all dimensions on site before ordering or building.</p>
    </div>
  );
}
