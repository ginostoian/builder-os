/** What to tell someone when a quote can't be changed or sent. */
import { MAX_PLANS_PER_QUOTE } from "@/core/limits";
import type { QuoteErrorReason } from "@/db/quotes";

export const QUOTE_MESSAGES: Record<QuoteErrorReason, string> = {
  conflict: "This quote was changed somewhere else, maybe in another tab. Reload to see the latest version.",
  not_editable: "This quote has been sent, so it can't be changed.",
  not_found: "This quote no longer exists.",
  unknown_client: "That client no longer exists or has been archived.",
  unknown_section: "Part of this quote was removed somewhere else. Reload to see the latest version.",
  unknown_line: "Part of this quote was removed somewhere else. Reload to see the latest version.",
  unknown_service: "A service you added is no longer in the library.",
  too_many_lines: "A quote can have up to 2,000 lines.",
  empty: "Add at least one line before sending.",
  not_sent: "This quote hasn't been sent yet.",
  bad_plan: "The payment plan doesn't add up to the quote total. Check the Payment plan tab.",
  no_vat_number: "A reverse charge quote must show your VAT number. Add it in Settings, then send again.",
  unknown_floor_plan: "A floor plan on this quote was deleted somewhere else. Reload to see the latest version.",
  floor_plan_client: "A floor plan on this quote belongs to another client. Remove it, or change who the plan is for.",
  takeoff_client: "A drawing on this quote is from another client's takeoff. Take it off, or change who the takeoff is for.",
  too_many_floor_plans: `A quote can have up to ${MAX_PLANS_PER_QUOTE} floor plans. Remove one first.`,
};
