import Link from "next/link";
import { ESSENTIALS_ONGOING_PROJECTS } from "@/core/plans";

/** On Essentials: how many ongoing projects are used, and what to do at the limit. */
export function ProjectAllowance({ used, limit }: { used: number; limit: number }) {
  const full = used >= limit;
  return (
    <p className="text-ink-2">
      <span className={full ? "font-medium text-ink" : undefined}>
        {used} of {ESSENTIALS_ONGOING_PROJECTS} ongoing projects on Essentials.
      </span>{" "}
      {full && "Mark one as complete to make room for the next, or "}
      <Link href="/app/settings/billing" className="font-medium text-ink underline underline-offset-2">
        {full ? "go to Pro for as many as you like" : "Pro has no limit"}
      </Link>
      {full && "."}
    </p>
  );
}
