/**
 * A homeowner's right to cancel: the Consumer Contracts (Information, Cancellation and Additional Charges)
 * Regulations 2013. A contract made at someone's home, or online without meeting, can usually be cancelled
 * within 14 days. If the trader doesn't say so in writing the period grows by up to a year, and work done
 * in those 14 days without the customer asking for it in writing can't be charged for.
 *
 * It doesn't cover business customers, urgent repairs someone called you out for, or building a new home
 * (including converting a building into what's effectively a new one).
 */
import { addDays, ukToday } from "./payment-plan";
import { longDate } from "./quote-snapshot";

export const CANCEL_DAYS = 14;

/** Who the client writes to. Frozen with the quote. */
export type Contact = { address: string | null; email: string | null; phone: string | null };

/** The last day they can cancel (a UK date): 14 days after the day they signed. */
export const cancelBy = (acceptedAt: Date): string => addDays(ukToday(acceptedAt), CANCEL_DAYS);
/** The first day work can start without them having asked for it sooner. */
export const startFrom = (acceptedAt: Date): string => addDays(cancelBy(acceptedAt), 1);
export const canStillCancel = (acceptedAt: Date, now = new Date()): boolean => ukToday(now) <= cancelBy(acceptedAt);

/** Money already paid has to go back within 14 days of being told. */
export const refundBy = (cancelledAt: Date): string => addDays(ukToday(cancelledAt), CANCEL_DAYS);

export const contactLine = (company: string, c: Contact): string => [company, c.address?.replace(/\s*\n\s*/g, ", "), c.phone, c.email].filter(Boolean).join(", ");

/** What they ask for when they tick "start sooner". The words are kept with the signature. */
export const START_EARLY = "Please start the work before the 14-day cancellation period ends. I understand that if I cancel, I'll pay for what's been done up to then, and that once all the work is finished I can't cancel.";

/** The notice, following the model wording in Schedule 3 of the Regulations. */
export function cancellationNotice(
  company: string,
  contact: Contact,
  acceptedAt?: Date,
  /** `signing`: for a separate contract, which they sign rather than accept. `online`: there's a button to cancel. */
  { signing = false, online = true }: { signing?: boolean; online?: boolean } = {},
): { heading: string; body: string }[] {
  return [
    {
      heading: "Your right to cancel",
      body: `You can cancel this contract within 14 days without giving any reason. The cancellation period ends 14 days after the day you ${signing ? "sign" : "accept"}${acceptedAt ? `, which is the end of ${longDate(cancelBy(acceptedAt))}` : ""}.\nTo cancel, tell us clearly, for example ${online ? "with the button on this page, " : ""}by email or by letter: ${contactLine(company, contact)}. You can use the form below, but you don't have to. It's enough to send your message before the period ends.`,
    },
    {
      heading: "If you cancel",
      body: "We'll pay back everything you've paid us under this contract, without delay and within 14 days of you telling us. We'll use the way you paid, and it won't cost you anything.\nIf you asked us to start during the cancellation period, you'll pay for the work done up to when you told us, in proportion to the full price. If you asked us to start and all the work was finished within the period, you can no longer cancel.",
    },
  ];
}

/** The model cancellation form, filled in as far as it can be. */
export function cancellationForm(company: string, contact: Contact, q: { ref: string; title: string }, client: string): string {
  return [`To: ${contactLine(company, contact)}`, `I hereby give notice that I cancel my contract for the supply of the following service: ${q.title} (${q.ref}).`, "Ordered on:", `Name: ${client}`, "Address:", "Signature (only if this form is on paper):", "Date:"].join("\n");
}
