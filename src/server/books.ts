/** The company's accounts package, whichever it uses. Call this when an invoice is raised, paid, reopened or voided. */
import "server-only";
import { quickBooksLater } from "./quickbooks/sync";
import { xeroLater } from "./xero/sync";

export function booksLater(orgId: string, invoiceId: string) {
  xeroLater(orgId, invoiceId);
  quickBooksLater(orgId, invoiceId);
}
