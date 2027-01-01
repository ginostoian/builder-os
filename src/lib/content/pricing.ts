/**
 * Plans are per company, not per seat. Amounts must match src/core/plans.ts.
 */
import { QUICKBOOKS_LIVE } from "@/core/quickbooks-live";

const BOOKS = QUICKBOOKS_LIVE ? "Xero or QuickBooks" : "Xero";

export type Plan = {
  id: "free" | "essentials" | "pro";
  name: string;
  price: string;
  /** The launch price, said plainly: who gets it and what it is afterwards. */
  launch?: string;
  launchYearly?: string;
  featured?: boolean;
  /** Home page card */
  homeTag: string;
  homeDesc: string;
  homeCta: string;
  /** Pricing page card */
  tag: string;
  vat: string;
  desc: string;
  cta: string;
  includesLabel: string;
  includes: string[];
};

export const plans: Plan[] = [
  {
    id: "free",
    name: "Free",
    price: "£0",
    homeTag: "Try it out",
    homeDesc: "Send 3 quotes a month and see if clients sign faster. No card, no time limit.",
    homeCta: "Start free",
    tag: "Forever",
    vat: "No card needed",
    desc: "Try it on a real quote before you change anything about how you work.",
    cta: "Start free",
    includesLabel: "Includes",
    includes: ["3 quotes a month", "Spreadsheet quote builder", "Service library (up to 25 items)", "Product catalogue (up to 10 products)", "Client quote links & PDF", "1 user"],
  },
  {
    id: "essentials",
    name: "Essentials",
    price: "£49",
    featured: true,
    homeTag: "Get paid properly",
    homeDesc: "Get extras signed, stages invoiced and late payers chased, and run 2 jobs at a time.",
    homeCta: "Start 14-day trial",
    tag: "Get paid properly",
    vat: "+ VAT · 14-day free trial",
    desc: "For firms with a job or two on, losing money between the quote and the final payment.",
    cta: "Start free trial",
    includesLabel: "Everything in Free, plus",
    includes: [
      "Unlimited quotes",
      "2 ongoing projects at a time",
      "Contracts, site app, RAMS, snags & job costs for those projects",
      "CIS deductions & statements",
      "Floor plans that measure up for your quotes",
      "Kitchen planner in 3D, priced and sent to your quotes",
      "A full product catalogue to share",
      "Variations with client sign-off",
      "Payment plans & stage payments",
      "Invoices with automatic reminders",
      "Retention tracked until it's paid",
      `Invoices & payments synced to ${BOOKS}`,
      "Unlimited service library & bundles",
      "Your branding on quotes & invoices",
    ],
  },
  {
    id: "pro",
    name: "Pro",
    price: "£89",
    launch: "For our first 100 companies. £119 a month after that.",
    launchYearly: "For our first 100 companies. £1,190 a year after that.",
    homeTag: "Launch price",
    homeDesc: "Run as many jobs as you like, and know what each one is making, from enquiry to final invoice.",
    homeCta: "Start 14-day trial",
    tag: "Launch price",
    vat: "+ VAT · 14-day free trial",
    desc: "For firms with several jobs on at once and nobody who can see all of them.",
    cta: "Start free trial",
    includesLabel: "Everything in Essentials, plus",
    includes: [
      "Unlimited ongoing projects",
      "Takeoffs from architects' PDFs, sent to your quotes",
      "CRM & enquiry pipeline",
      "Online survey booking",
      "One calendar for every job & visit",
      "Email automations",
      "Margins across every job & win rate",
      `Profit per job from your ${BOOKS}`,
      "Priority support & free data import",
    ],
  },
];

/** true = included, false = not included, string = shown as text. Columns: Free, Essentials, Pro. */
export type Cell = boolean | string;

export const comparison: { group: string; rows: [string, Cell, Cell, Cell][] }[] = [
  {
    group: "Quoting",
    rows: [
      ["Quotes per month", "3", "Unlimited", "Unlimited"],
      ["Spreadsheet quote builder", true, true, true],
      ["Service library", "25 items", "Unlimited", "Unlimited"],
      ["Bundles & templates", false, true, true],
      ["Floor plans, with sizes sent to the quote", false, true, true],
      ["Kitchen planner in 3D, with every item priced", false, true, true],
      ["Takeoffs from PDF drawings", false, false, true],
      ["Product catalogue with saved baskets", "10 products", "Up to 1,000 products", "Up to 1,000 products"],
      ["Client links, comments & e-signature", true, true, true],
      ["14-day right-to-cancel notice for homeowners", true, true, true],
      ["Custom branding", false, true, true],
    ],
  },
  {
    group: "Getting paid",
    rows: [
      ["Variations", false, true, true],
      ["Payment plans & stage payments", false, true, true],
      ["Invoicing", false, true, true],
      ["Automatic reminders", false, true, true],
      ["Retention held & released", false, true, true],
      ["Aged debt, statements & letters before action", false, true, true],
      ["VAT reverse charge", "On quotes", true, true],
      ["Xero: invoices & payments synced", false, true, true],
      ["QuickBooks: invoices & payments synced", false, ...(QUICKBOOKS_LIVE ? ([true, true] as const) : (["Coming soon", "Coming soon"] as const))],
    ],
  },
  {
    group: "Running jobs",
    rows: [
      ["Ongoing projects at once", false, "2", "Unlimited"],
      ["Project boards & timeline", false, true, true],
      ["Contracts written for you & signed online", false, true, true],
      ["Client portal & progress photos", false, true, true],
      ["RAMS & construction phase plans", false, true, true],
      ["Snag lists & signed handover", false, true, true],
      ["Employees tab", false, true, true],
      ["Employee app", false, true, true],
      ["Job costs, receipts & purchase orders", false, true, true],
      ["CIS deductions & statements", false, true, true],
    ],
  },
  {
    group: "Growing",
    rows: [
      ["CRM & pipeline", false, false, true],
      ["Online survey booking", false, false, true],
      ["Calendar", false, false, true],
      ["Email automations", false, false, true],
      ["Reporting", "Basic", "Basic", "Full"],
      ["Support", "Email", "Email", "Priority + import"],
    ],
  },
];

export const faqs: [string, string][] = [
  ["Is it really per company?", "Yes. Take on two more lads and the bill stays the same. On Essentials and Pro, everyone in the office and on site is included."],
  ["Why is Pro £89?", "Builder OS is new and we want 100 good firms using it. The first 100 companies pay £89 a month plus VAT instead of £119. In return we'd like you to tell us what's missing."],
  ["Can I pay yearly?", "Yes. A year costs the same as 10 months, so 2 are free: £490 for Essentials, or £890 for Pro while you're one of our first 100 companies, plus VAT. You can cancel at any time and keep your plan until the year you've paid for ends."],
  ["What counts as an ongoing project?", "Any job you haven't marked as complete. Essentials runs 2 at a time, with everything you need for them: contracts, the site app, RAMS, snags and job costs. Finish one and you can start the next, and your finished jobs stay in the app. On Pro there's no limit."],
  ["I haven't got time to set up new software.", "Then don't. Price one real quote in it, the one you've been putting off. If you want a hand, book a call and we'll build it with you. Leave everything else as it is until you're sure."],
  ["Will my lads actually use it?", "They check in, tick off a job and take a photo. It works without signal and never shows them your prices."],
  ["Can I switch plans later?", "Any time. Changes apply straight away, and what you've already paid counts towards the new plan. Your data stays put."],
  ["Do you handle VAT?", "Yes. Quotes and invoices use standard, reduced or zero rates, and the domestic reverse charge for main contractor work, with HMRC's wording on the invoice. Our prices shown exclude VAT."],
  QUICKBOOKS_LIVE
    ? ["Does it work with Xero or QuickBooks?", "Yes, both, on Essentials and Pro. Invoices and payments go across automatically with the right VAT codes, and invoices paid there are marked paid here. Pro adds profit per job from their figures."]
    : ["Does it work with Xero or QuickBooks?", "Xero, yes, on Essentials and Pro. Invoices and payments go to Xero automatically with the right VAT codes, and invoices paid in Xero are marked paid here. Pro adds profit per job from your Xero figures. QuickBooks is coming soon, on the same plans."],
  ["How do clients pay invoices?", "By bank transfer, to the account details on your invoice. The money goes straight to you. We don't handle it or take a cut."],
  ["Can you move my clients and price list across?", "Yes. You can upload both yourself from a spreadsheet, in a few minutes. Or on any paid plan, send us your files and allow us into your account for up to 7 days, and we'll do it for you. We never ask for your password, we can't send anything to your clients, and you can see what we did."],
  ["What happens if I cancel?", "An Admin can export everything (every client, quote, invoice and job) in one download from Settings, as spreadsheets. No exit fee, no notice period, and we won't ring you to talk you out of it."],
];
