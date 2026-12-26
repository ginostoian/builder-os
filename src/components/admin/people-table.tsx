import Link from "next/link";
import { ROLE_LABELS } from "@/core/roles";
import { AREAS } from "@/core/usage";
import type { Person } from "@/db/platform";
import { cn } from "@/lib/utils";
import { ago, date, num } from "./format";

/** People with a login. Pass `nameOf` to show their companies. */
export function PeopleTable({ rows, nameOf, detail, now }: { rows: Person[]; nameOf?: Map<string, string>; detail: boolean; now: Date }) {
  const th = "px-3 py-2 font-medium first:pl-4 last:pr-4";
  const td = "px-3 py-2.5 first:pl-4 last:pr-4";
  if (!rows.length) return <p className="px-4 py-8 text-center text-subtle">Nobody here.</p>;
  return (
    <div className="overflow-x-auto">
      <table className="w-full text-[12.5px]">
        <thead className="bg-surface text-left text-[11.5px] text-subtle">
          <tr>
            <th className={th}>Person</th>
            {nameOf && <th className={th}>Company</th>}
            <th className={th}>Role</th>
            <th className={th}>Joined</th>
            {detail && (
              <>
                <th className={th}>Last seen</th>
                <th className={cn(th, "text-right")}>Days used, of 30</th>
                <th className={cn(th, "text-right")}>Visits, 30 days</th>
                <th className={cn(th, "text-right")}>Pages, 30 days</th>
                <th className={th}>Uses most</th>
              </>
            )}
          </tr>
        </thead>
        <tbody className="tabular">
          {rows.map((p) => (
            <tr key={p.id} className="border-t border-line">
              <td className={td}>
                <div className="font-medium">{p.name}</div>
                {p.email && (
                  <a href={`mailto:${p.email}`} className="text-[11.5px] text-subtle hover:text-ink hover:underline">
                    {p.email}
                  </a>
                )}
              </td>
              {nameOf && (
                <td className={td}>
                  <Link href={`/admin/companies/${p.orgId}`} className="hover:underline">
                    {nameOf.get(p.orgId)}
                  </Link>
                </td>
              )}
              <td className={cn(td, "text-ink-2")}>
                {ROLE_LABELS[p.role]}
                {!p.active && " (left)"}
              </td>
              <td className={cn(td, "whitespace-nowrap text-ink-2")}>{date(p.joinedAt)}</td>
              {detail && (
                <>
                  <td className={cn(td, "whitespace-nowrap text-ink-2")}>{ago(p.lastAt, now)}</td>
                  <td className={cn(td, "text-right")}>{p.days30}</td>
                  <td className={cn(td, "text-right")}>{num(p.sessions30 ?? 0)}</td>
                  <td className={cn(td, "text-right")}>{num(p.views30 ?? 0)}</td>
                  <td className={cn(td, "text-ink-2")}>{p.topArea ? AREAS[p.topArea]?.label : "–"}</td>
                </>
              )}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
