import { Badge } from "@/components/ui/badge";
import type { NewsStatus } from "@/core/newsletter";

const LOOK = { draft: ["grey", "Draft"], sending: ["amber", "Sending"], scheduled: ["amber", "Scheduled"], sent: ["green", "Sent"] } as const;

export function NewsStatusBadge({ status }: { status: NewsStatus }) {
  const [tone, label] = LOOK[status];
  return <Badge tone={tone}>{label}</Badge>;
}

/** "Tue 6 January 2027 at 08:30", UK time. */
export const ukWhen = (d: Date) =>
  `${new Intl.DateTimeFormat("en-GB", { weekday: "short", day: "numeric", month: "long", year: "numeric", timeZone: "Europe/London" }).format(d).replace(",", "")} at ${new Intl.DateTimeFormat("en-GB", { hour: "2-digit", minute: "2-digit", timeZone: "Europe/London" }).format(d)}`;
