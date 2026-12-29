import { BookmarkPlus, Check, ChevronLeft, Printer, Send } from "lucide-react";
import { ContractBody } from "@/components/contracts/contract-view";
import { LegalNote } from "@/components/contracts/legal-note";
import { Button } from "@/components/ui/button";
import { blockData, contractValues, type ContractFacts } from "@/core/contracts/contract";
import { READY_MADE } from "@/core/contracts/templates";

const line = (id: string, name: string, pounds: number) => ({ id, name, kind: "normal", qty: 1, unit: "job", unitPrice: pounds * 100, total: pounds * 100, note: null });
const facts: ContractFacts = {
  company: { name: "Hale & Sons Ltd", tradingName: null, logoUrl: null, brandColour: null, address: "Unit 4, Mill Yard, Bristol BS5 9QX", email: "office@haleandsons.example", phone: "0117 496 0142", vatNumber: null, termsDays: 14 },
  client: { id: "c", name: "Sarah Okafor", kind: "homeowner", email: null, phone: null, address: { line1: "14 Elm Road", town: "Bristol", postcode: "BS6 7QT" } },
  project: { id: "p", name: "14 Elm Road", siteAddress: null, startDate: "2027-02-08", endDate: "2027-04-30" },
  quote: {
    versionId: "v",
    acceptedAt: new Date("2027-01-12T10:00:00Z"),
    snapshot: {
      sections: [
        { id: "1", name: "Demolition & prep", total: 420_000, lines: [line("a", "Strip out existing kitchen", 1_450), line("b", "Remove rear wall, prop and make safe", 2_750)] },
        { id: "2", name: "Structure", total: 890_000, lines: [line("c", "Steel frame, supply and fit", 5_400), line("d", "Foundations and slab", 3_500)] },
      ],
      totals: { net: 1_310_000, vat: 262_000, total: 1_572_000 },
      paymentPlan: [],
      quote: { number: 142, ref: "Q-0142", title: "Kitchen extension", siteAddress: null },
    } as unknown as NonNullable<ContractFacts["quote"]>["snapshot"],
  },
};
const doc = READY_MADE.homeowner.build();

/** A contract being checked before it's sent, in product shots: the real wording, filled in from an example job. */
export function ContractScreen() {
  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <header className="flex h-[52px] flex-none items-center gap-2 border-b border-hairline px-4">
        <ChevronLeft className="size-4 text-ink-2" />
        <div className="text-[14px] font-semibold tracking-[-0.01em]">{READY_MADE.homeowner.title}</div>
        <span className="px-1.5 text-[12.5px] text-subtle">14 Elm Road · Sarah Okafor</span>
        <span className="flex items-center gap-1 text-[12px] text-subtle">
          <Check className="size-3.5" />
          Saved
        </span>
        <span className="flex-1" />
        <Button variant="secondary">
          <BookmarkPlus />
          Save as template
        </Button>
        <Button variant="secondary">
          <Printer />
          Print
        </Button>
        <Button>
          <Send />
          Send to sign
        </Button>
      </header>
      <div className="flex min-h-0 flex-1 gap-5 overflow-hidden bg-surface-2 px-6 pt-5">
        <div className="light min-w-0 flex-1 overflow-hidden rounded-t-[14px] bg-card px-12 pt-9 text-ink shadow-ring">
          <ContractBody doc={doc} values={contractValues(facts)} data={{ company: facts.company, client: facts.client, project: facts.project, quote: facts.quote!.snapshot.quote, blocks: blockData(facts) }} />
        </div>
        <div className="flex w-[270px] flex-none flex-col gap-3">
          <div className="rounded-[14px] bg-card px-4 py-3.5 shadow-ring">
            <div className="flex items-center gap-2 font-semibold">
              <Check className="size-4 text-success" />
              Ready to send
            </div>
            <p className="mt-1 text-ink-2">Read it through once more, then send it to Sarah Okafor to sign.</p>
          </div>
          <div className="rounded-[14px] bg-card px-4 py-3.5 shadow-ring">
            <div className="text-[12.5px] font-medium">Quote</div>
            <div className="mt-1.5 rounded-md px-2.5 py-1.5 shadow-ring">Q-0142 · Kitchen extension</div>
            <p className="mt-1.5 text-[12px] text-subtle">The work, prices and payment stages come from it.</p>
          </div>
          <LegalNote />
        </div>
      </div>
    </div>
  );
}
