import { Badge, type BadgeTone } from "@/components/ui/badge";
import type { ContractStatus } from "@/db/contracts";

const STATUS: Record<ContractStatus, { label: string; tone: BadgeTone }> = {
  draft: { label: "Draft", tone: "grey" },
  sent: { label: "Waiting for signature", tone: "blue" },
  change_asked: { label: "Change asked for", tone: "amber" },
  signed: { label: "Signed", tone: "green" },
};
export const ContractBadge = ({ status }: { status: ContractStatus }) => <Badge tone={STATUS[status].tone}>{STATUS[status].label}</Badge>;
