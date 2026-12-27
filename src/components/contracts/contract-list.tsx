import Link from "next/link";
import { ChevronRight } from "lucide-react";
import { longDate } from "@/core/quote-snapshot";
import type { ContractRow } from "@/db/contracts";
import { ContractBadge } from "./status";

export function ContractList({ rows, inProject = false }: { rows: ContractRow[]; inProject?: boolean }) {
  return (
    <ul className="overflow-hidden rounded-[14px] bg-card shadow-ring">
      {rows.map((c) => (
        <li key={c.id} className="border-b border-line last:border-0">
          <Link href={`/app/contracts/${c.id}`} className="flex items-center gap-3 px-4 py-3 hover:bg-hover">
            <span className="min-w-0 flex-1">
              <span className="block truncate font-medium">{c.title}</span>
              <span className="block truncate text-[12.5px] text-subtle">
                {!inProject && `${c.projectName} · ${c.clientName} · `}
                {c.signedAt ? `Signed ${longDate(c.signedAt)}` : c.sentAt ? `Sent ${longDate(c.sentAt)}` : `Changed ${longDate(c.updatedAt)}`}
              </span>
            </span>
            <ContractBadge status={c.status} />
            <ChevronRight className="size-4 flex-none text-subtle" />
          </Link>
        </li>
      ))}
    </ul>
  );
}
