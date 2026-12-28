import { QUICKBOOKS_LIVE } from "@/core/quickbooks-live";

/** The help centre article for each getting-started step (src/core/onboarding.ts). */
export const STEP_GUIDES: Record<string, string> = {
  tour: "finding-your-way-around",
  company_details: "setting-up-your-company",
  logo: "setting-up-your-company",
  bank_details: "bank-details-and-payment-terms",
  team: "logins-and-roles",
  library: "service-library",
  bundle: "bundles",
  floor_plan: "floor-plans",
  catalogue: "product-catalogue",
  quote_created: "building-a-quote",
  quote_sent: "sending-a-quote",
  quote_accepted: "accepted-quotes-and-signatures",
  payment_plan: "payment-plans",
  invoice: "raising-invoices",
  books: QUICKBOOKS_LIVE ? "quickbooks" : "xero",
  project: "projects",
  contract: "contracts",
  site_app: "site-app",
  variation: "variations",
  costs: "expenses-and-receipts",
  lead: "leads",
  enquiry_form: "web-enquiry-form",
  online_booking: "online-survey-booking",
  automation: "automations",
};
