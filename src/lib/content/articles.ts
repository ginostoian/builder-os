/**
 * Long-form blog articles that have a real body. This file is plain data (titles, dates, contents, FAQs,
 * sources), so the blog index, the sitemap and structured data can use it without pulling in the article
 * bodies, which live in src/components/blog/articles/{slug}.tsx.
 */
import type { BlogCategory } from "./blog";
import { FOUNDER } from "./founder";

export type BlogAuthor = {
  name: string;
  initials: string;
  role: string;
  /** Follows the name in the byline at the end of an article. */
  bio: string;
  /** One sentence for structured data. */
  description: string;
};

export type BlogArticle = {
  slug: string;
  /** The H1. */
  title: string;
  /** The <title>; " · Builder OS" is added, so keep this under about 47 characters. */
  seoTitle: string;
  /** Meta description, about 150–155 characters. */
  description: string;
  /** One or two sentences under the H1 and on cards. */
  excerpt: string;
  category: BlogCategory;
  /** Primary keyword first, then secondary keywords. */
  keywords: string[];
  author: BlogAuthor;
  /** ISO dates. */
  published: string;
  modified: string;
  readMins: number;
  /** The first infographic doubles as the card and social image. */
  hero: { src: string; alt: string; width: number; height: number };
  toc: { id: string; label: string }[];
  faqs: { q: string; a: string }[];
  references: { title: string; url: string; publisher?: string }[];
};

const GINO: BlogAuthor = {
  name: FOUNDER.name,
  initials: FOUNDER.initials,
  role: FOUNDER.role,
  bio: FOUNDER.bio + " Writes about quoting, pricing and getting paid.",
  description: "Founder of Builder OS and co-owner of a UK renovation company, with a background in software engineering.",
};

const ALL: BlogArticle[] = [
  {
    slug: "provisional-sum-vs-pc-sum",
    title: "Provisional Sum vs PC Sum: A UK Builder’s Guide",
    seoTitle: "Provisional Sum vs PC Sum: Meaning & Examples",
    description: "Provisional sum vs PC sum explained for UK builders: what each covers, worked examples with overheads and profit, and wording to copy into your quote.",
    excerpt: "What each one covers, two worked examples, and wording you can copy, so allowances don’t turn into arguments.",
    category: "Quoting",
    keywords: ["provisional sum vs pc sum", "provisional sum meaning", "pc sum meaning building", "prime cost sum", "provisional sum example", "provisional sum vs contingency"],
    author: GINO,
    published: "2026-12-23",
    modified: "2026-12-26",
    readMins: 12,
    hero: { src: "/blog/images/provisional-sum-vs-pc-sum/provisional-sum-vs-pc-sum-comparison.png", alt: "Provisional sum and PC sum compared: what each covers, with examples", width: 1200, height: 849 },
    toc: [
      { id: "difference", label: "The difference" },
      { id: "which-to-use", label: "Which one to use" },
      { id: "pc-example", label: "PC sum example" },
      { id: "provisional-example", label: "Provisional sum example" },
      { id: "how-to-write", label: "Wording to copy" },
      { id: "cheap-quote-trap", label: "Why cheaper can cost more" },
      { id: "contingency-variation", label: "Vs contingency and variation" },
      { id: "managing", label: "Keeping control on site" },
      { id: "conclusion", label: "The bottom line" },
      { id: "faqs", label: "FAQs" },
    ],
    faqs: [
      { q: "What does PC sum mean in building?", a: "PC stands for prime cost. A PC sum is an allowance in the price for supplying an item that hasn’t been chosen yet, such as tiles, taps or a kitchen. Fitting, overheads and profit are normally priced separately." },
      { q: "What is an example of a provisional sum?", a: "£4,000 for digging and concreting foundations deeper than drawn, if building control asks for it. Nobody knows the depth until the trench is open, so the allowance is replaced by the real cost of labour, plant and materials." },
      { q: "Does a provisional sum include the builder’s overheads and profit?", a: "Only if the quote or contract says so. There’s no single rule for house jobs. State whether the allowance includes them, and what percentage will apply to the final cost." },
      { q: "Can a builder charge more than the provisional sum?", a: "Usually yes, because it’s an allowance and not a fixed price. What can be charged depends on what was agreed. A clear quote says how the final cost is worked out and promises to speak to the client before going over." },
      { q: "What happens if a provisional sum isn’t used?", a: "It should come off the bill. If part is used, the client pays for that part. On larger contracts, check the terms, because leaving work out can have other effects." },
      { q: "What is the difference between a provisional sum and contingency?", a: "A provisional sum is for a named piece of work you expect but can’t price yet. A contingency is money set aside for surprises nobody has listed, and the client usually holds it in their own budget." },
    ],
    references: [
      { title: "Provisional sum", url: "https://www.designingbuildings.co.uk/wiki/Provisional_sum", publisher: "Designing Buildings" },
      { title: "Prime cost sum", url: "https://www.designingbuildings.co.uk/wiki/Prime_cost_sum", publisher: "Designing Buildings" },
      { title: "Consumer Contracts Regulations 2013, Schedule 2", url: "https://www.legislation.gov.uk/uksi/2013/3134/schedule/2", publisher: "legislation.gov.uk" },
    ],
  },
  {
    slug: "powered-now-alternatives",
    title: "Powered Now Alternatives: 5 Options for UK Builders",
    seoTitle: "5 Powered Now Alternatives for UK Builders",
    description: "Five Powered Now alternatives for UK builders compared on price for 1 to 12 people, stage payments, variations and CIS, plus when it’s better to stay.",
    excerpt: "What Powered Now really costs a team, five alternatives by the problem they fix, and when you should stay put.",
    category: "Choosing software",
    keywords: ["powered now alternatives", "powered now cost", "powered now pricing", "powered now vs tradify", "powered now review"],
    author: GINO,
    published: "2026-12-14",
    modified: "2026-12-26",
    readMins: 12,
    hero: { src: "/blog/images/powered-now-alternatives/powered-now-alternatives-cost-by-team-size.png", alt: "Monthly cost of Powered Now and its alternatives for a six-person building firm", width: 1200, height: 961 },
    toc: [
      { id: "what-it-does-well", label: "What Powered Now does well" },
      { id: "pricing", label: "What it costs" },
      { id: "why-builders-switch", label: "Why builders switch" },
      { id: "cost-by-team-size", label: "Cost by team size" },
      { id: "alternatives", label: "The 5 best alternatives" },
      { id: "compare", label: "Features side by side" },
      { id: "how-to-switch", label: "How to switch" },
      { id: "conclusion", label: "The bottom line" },
      { id: "faqs", label: "FAQs" },
    ],
    faqs: [
      { q: "How much does Powered Now cost?", a: "£28 a month for Business, which is for one user, £32 per user for Professional and £40 per user for Premium, before VAT. Paying yearly gives two months free. Checked on 26 December 2026." },
      { q: "Does Powered Now have a free trial?", a: "Yes. Its pricing page offers 14 days free without a card, and monthly plans have no contract." },
      { q: "What is the cheapest alternative to Powered Now for a team?", a: "Of the per-user tools we compared, YourTradebase: £29 a month plus £15 for each extra user, so £104 for six people. Builder OS Essentials is £49 for the whole company, whatever its size." },
      { q: "Is Powered Now or Tradify better?", a: "Powered Now costs less per person and has VAT returns built in. Tradify has a larger number of reviews. They cover similar ground, so run the same real job through both free trials." },
      { q: "Is Powered Now good for builders doing extensions and renovations?", a: "It can handle projects, deposits and part payments. If your jobs change a lot, check how it deals with variations, because we didn’t find that described on the feature pages we read." },
      { q: "Can I get a refund if I leave Powered Now early?", a: "Its terms say customers who cancel have no right to a pro-rated refund on payments made in advance. Paying monthly avoids the problem while you’re deciding." },
    ],
    references: [
      { title: "Powered Now pricing", url: "https://powerednow.com/pricing/", publisher: "Powered Now" },
      { title: "Powered Now terms and conditions", url: "https://powerednow.com/terms-conditions/", publisher: "Powered Now" },
      { title: "Tradify UK pricing", url: "https://www.tradifyhq.com/uk/pricing", publisher: "Tradify" },
      { title: "Fergus UK pricing", url: "https://fergus.com/uk/pricing/", publisher: "Fergus" },
      { title: "YourTradebase pricing", url: "https://www.yourtradebase.com/pricing", publisher: "YourTradebase" },
      { title: "Keeping VAT records", url: "https://www.gov.uk/charge-reclaim-record-vat/keeping-vat-records", publisher: "GOV.UK" },
    ],
  },
  {
    slug: "buildxact-uk",
    title: "Buildxact UK: Pricing, Plans and Best Alternatives",
    seoTitle: "Buildxact UK: Pricing, Plans & Alternatives",
    description: "Buildxact UK pricing explained: what each plan costs with VAT, the add-on trap, cost per quote, what to ask about CIS, and four alternatives for builders.",
    excerpt: "What each plan really costs, when an add-on is dearer than the next plan up, and what to ask before you commit.",
    category: "Choosing software",
    keywords: ["buildxact uk", "buildxact uk pricing", "buildxact cost per month", "buildxact alternatives", "buildxact vs houzz pro", "buildxact vs buildertrend"],
    author: GINO,
    published: "2026-12-05",
    modified: "2026-12-26",
    readMins: 12,
    hero: { src: "/blog/images/buildxact-uk/buildxact-uk-pricing-monthly-vs-annual.png", alt: "Buildxact UK yearly cost by plan, monthly billing against annual billing", width: 1200, height: 767 },
    toc: [
      { id: "what-is-buildxact", label: "What Buildxact is" },
      { id: "pricing", label: "What it costs a month" },
      { id: "plans", label: "Which plan you need" },
      { id: "add-ons", label: "The add-on trap" },
      { id: "worth-it", label: "Is it worth it?" },
      { id: "uk-gaps", label: "CIS, VAT and variations" },
      { id: "alternatives", label: "Alternatives" },
      { id: "trial", label: "Testing it in 14 days" },
      { id: "conclusion", label: "The bottom line" },
      { id: "faqs", label: "FAQs" },
    ],
    faqs: [
      { q: "How much does Buildxact cost per month in the UK?", a: "£119 for Foundation, £209 for Pro and £349 for Master, before VAT. Paid yearly, that’s £1,060, £1,917 or £3,141. We checked its UK pricing page on 26 December 2026." },
      { q: "Does Buildxact charge per user?", a: "No. All three UK plans include unlimited users, so the price stays the same as your team grows. The AI tools are paid add-ons unless your plan includes them." },
      { q: "Does Buildxact have a free trial?", a: "Yes, 14 days. Test it on a job you’ve already finished, so you can compare its estimate with what the job really cost." },
      { q: "Does Buildxact handle CIS?", a: "We found no mention of CIS or the VAT reverse charge on the six UK pages we read. Ask Buildxact to show you, and check whether your accounting software will cover it." },
      { q: "Does Buildxact work with Xero and QuickBooks?", a: "Yes. Its UK accounting page lists Xero, QuickBooks and MYOB. Ask which plan includes the connection you need." },
      { q: "What is the best alternative to Buildxact in the UK?", a: "For takeoffs, HBXL’s Take-off and Estimate Kit, from £109 a month plus VAT. For stage payments and signed variations, Builder OS, from £49, with takeoffs on Pro at £89. For design-led firms, Houzz Pro, from £89." },
    ],
    references: [
      { title: "Buildxact UK pricing", url: "https://www.buildxact.com/uk/pricing/", publisher: "Buildxact" },
      { title: "Construction invoicing software", url: "https://www.buildxact.com/uk/features/construction-invoicing-software/", publisher: "Buildxact" },
      { title: "HBXL software pricing", url: "https://hbxl.co.uk/pricing/", publisher: "HBXL" },
      { title: "Houzz Pro UK pricing", url: "https://www.houzz.co.uk/houzz-pro/pricing", publisher: "Houzz" },
      { title: "What is the Construction Industry Scheme", url: "https://www.gov.uk/what-is-the-construction-industry-scheme", publisher: "GOV.UK" },
      { title: "VAT reverse charge for building and construction services", url: "https://www.gov.uk/guidance/vat-domestic-reverse-charge-for-building-and-construction-services", publisher: "GOV.UK" },
    ],
  },
    {
    slug: "how-to-quote-a-kitchen-extension",
    title: "How to Quote a Kitchen Extension: A Line-by-Line Example",
    seoTitle: "How to Quote a Kitchen Extension (Example)",
    description: "How to quote a kitchen extension, line by line: a worked example for a 22m² extension, the costs builders forget, PC sums and a payment plan to copy.",
    excerpt: "A worked example for a 22m² rear extension: every line, the costs that get forgotten, and why a flat 15% on top would lose money.",
    category: "Quoting",
    keywords: ["how to quote a kitchen extension", "kitchen extension quote example", "kitchen extension quote breakdown", "building extension quote example", "how to price an extension"],
    author: GINO,
    published: "2026-09-24",
    modified: "2026-12-29",
    readMins: 9,
    hero: { src: "/blog/images/how-to-quote-a-kitchen-extension/kitchen-extension-quote-breakdown-example.png", alt: "Example £65,831 kitchen extension quote before VAT, split into site running costs, groundworks, structure, internal works and kitchen", width: 1200, height: 777 },
    toc: [
      { id: "before-you-price", label: "Before you price it" },
      { id: "structure", label: "Lay it out in build order" },
      { id: "worked-example", label: "The worked example" },
      { id: "forgotten-costs", label: "Costs that get forgotten" },
      { id: "allowances", label: "PC and provisional sums" },
      { id: "overheads-profit", label: "Overheads and profit" },
      { id: "sense-check", label: "Check the price per m²" },
      { id: "payment-plan", label: "Add the payment plan" },
      { id: "send", label: "Send it and follow up" },
      { id: "faqs", label: "FAQs" },
    ],
    faqs: [
      { q: "What should a kitchen extension quote include?", a: "The price for each section of work, what’s included, what isn’t, any PC or provisional sums, VAT, a payment plan, how long the price stands and roughly how long the job takes. Say which drawings you priced from, with their date or revision." },
      { q: "How much does a 22m² kitchen extension cost to build?", a: "Our worked example comes to £65,831 plus VAT, including fitting a kitchen the client supplies. The figures are made up to show the method. Prices change a lot with area, ground and finish, so build yours from your own costs." },
      { q: "How much profit should I add to an extension quote?", a: "Cover contingency and your overheads first, then add profit as a share of the price. The example uses 5% contingency, 20% overheads and a 10% profit margin, which works out at 1.4 times the direct costs. Work out your own overhead figure before copying that." },
      { q: "Should the kitchen itself be in the builder’s quote?", a: "Either way works, as long as the quote says so. If the client buys the kitchen, price the fitting, worktops, plumbing and electrics, and list the units and appliances as not included. If you supply it, make the kitchen order its own payment stage." },
      { q: "Who pays for building control on an extension?", a: "Usually the client, but it’s a common argument. Say in the quote whether the application and inspection fees are included. The same goes for drawings, the structural engineer and any party wall costs." },
    ],
    references: [
      { title: "Party walls and building work", url: "https://www.gov.uk/party-walls-building-works", publisher: "GOV.UK" },
      { title: "Building regulations approval", url: "https://www.gov.uk/building-regulations-approval", publisher: "GOV.UK" },
    ],
  },
  {
    slug: "how-to-price-building-work",
    title: "How to Price Building Work: A UK Builder’s Guide",
    seoTitle: "How to Price Building Work UK (2026 Guide)",
    description: "How to price building work in 7 steps, with a full worked example: true labour cost, prelims, overheads, contingency and the markup vs margin mistake.",
    excerpt: "Seven steps from day cost to final price, worked through on one example job, and why the quick way loses £3,511 on it.",
    category: "Quoting",
    keywords: ["how to price building work", "how to price a building job", "builders overheads and profit", "markup vs margin builders", "how much profit should a builder make"],
    author: GINO,
    published: "2026-12-19",
    modified: "2026-12-26",
    readMins: 13,
    hero: { src: "/blog/images/how-to-price-building-work/how-to-price-building-work-example-uk.png", alt: "How a £23,551 building price is made up, from labour and materials to overheads and profit", width: 1200, height: 941 },
    toc: [
      { id: "formula", label: "The pricing formula" },
      { id: "labour", label: "What a day of labour costs" },
      { id: "materials", label: "Pricing materials" },
      { id: "subcontractors-prelims", label: "Subcontractors and site costs" },
      { id: "contingency-overheads", label: "Contingency and overheads" },
      { id: "profit-margin", label: "Profit: markup vs margin" },
      { id: "worked-example", label: "The full worked example" },
      { id: "square-metre", label: "Pricing per square metre" },
      { id: "too-expensive", label: "When it’s “too expensive”" },
      { id: "check-after", label: "Check it after the job" },
      { id: "conclusion", label: "The bottom line" },
      { id: "faqs", label: "FAQs" },
    ],
    faqs: [
      { q: "How do you price a building job in the UK?", a: "Add labour at its true daily cost, materials with waste, subcontractor quotes and site running costs. Add contingency and a share of your yearly overheads, then divide by one minus your profit margin. Add VAT at the end if you’re registered." },
      { q: "What percentage should a builder add for overheads and profit?", a: "Work out your own overhead figure: yearly overheads divided by yearly direct job costs. £60,000 of overheads on £300,000 of job costs is 20%. Profit goes on after that. On the Federation of Master Builders’ podcast, a business coach called 10% to 15% net profit okay and over 15% really good." },
      { q: "What is the difference between markup and margin?", a: "Markup is a percentage of cost and margin is a percentage of price. A 25% markup gives a 20% margin. To hit a margin, divide your cost by one minus the margin, so £10,000 ÷ 0.8 = £12,500." },
      { q: "How much does an employee on £200 a day really cost a builder?", a: "About £274 for each day on site in 2026/27, assuming 260 paid days, 28 days of holiday and 12 days of sickness, training and gaps. That includes employer National Insurance and a 3% pension contribution, before any Employment Allowance, van or tools." },
      { q: "How much contingency should I add to a building quote?", a: "Published guides range from 5% to 20%. Use the low end for simple work you can fully see, and more for older houses or uncertain ground. List your assumptions too, so anything outside them can be priced as a variation." },
      { q: "Should I show my profit margin on a quote?", a: "No. Show the client the price for each section of work and what it includes. Your costs, overheads and margin are for your own records." },
    ],
    references: [
      { title: "Rates and thresholds for employers 2026 to 2027", url: "https://www.gov.uk/guidance/rates-and-thresholds-for-employers-2026-to-2027", publisher: "GOV.UK" },
      { title: "Holiday entitlement", url: "https://www.gov.uk/holiday-entitlement-rights", publisher: "GOV.UK" },
      { title: "Building business profitability (Build Up podcast)", url: "https://www.fmb.org.uk/resource/building-business-profitability-how-to-protect-your-profits-and-improve-financial-resilience.html", publisher: "Federation of Master Builders" },
      { title: "How builders can raise prices without losing work", url: "https://www.fmb.org.uk/resource/how-builders-can-raise-prices-without-losing-work.html", publisher: "Federation of Master Builders" },
    ],
  },
  {
    slug: "stage-payments-for-building-work",
    title: "Stage Payments for Building Work: A Builder’s Guide",
    seoTitle: "Stage Payments for Building Work: UK Guide",
    description: "How to set up stage payments for building work: example schedules by job, how much deposit to ask for, wording to copy and the effect on your cash.",
    excerpt: "Example schedules for five kinds of job, wording you can copy, and why the wrong plan ties up £32,000 of your own money.",
    category: "Getting paid",
    keywords: ["stage payments building work", "builder payment schedule", "how much deposit should a builder ask for", "stage payments extension", "payment schedule template builder"],
    author: GINO,
    published: "2026-12-10",
    modified: "2026-12-26",
    readMins: 13,
    hero: { src: "/blog/images/stage-payments-for-building-work/stage-payments-schedule-extension-uk.png", alt: "Example stage payment schedule for a £60,000 extension, from 10% deposit to 5% on completion", width: 1200, height: 944 },
    toc: [
      { id: "what-are-stage-payments", label: "What stage payments are" },
      { id: "example-schedule", label: "Example payment schedules" },
      { id: "cash-flow", label: "What it does to your cash" },
      { id: "deposit", label: "How much deposit to ask for" },
      { id: "triggers", label: "Wording each stage" },
      { id: "legal-position", label: "Your legal position" },
      { id: "vat-retention", label: "VAT, retention, final payment" },
      { id: "late-stage", label: "When a payment is late" },
      { id: "conclusion", label: "The bottom line" },
      { id: "faqs", label: "FAQs" },
    ],
    faqs: [
      { q: "What is a normal payment schedule for an extension?", a: "A common pattern is a 10% deposit, then payments at foundations, wall plate, weathertight, first fix and plaster, and second fix, with around 5% to 10% left for completion. Percentages should follow where the costs fall on that job." },
      { q: "How much deposit should a builder ask for in the UK?", a: "Around 10% is a common guide on larger jobs. Smaller jobs with costly materials may need 20% to 25%. If you’re asking for more than that, link it to a named item such as a kitchen order and show the client the cost." },
      { q: "Do builders have a legal right to stage payments?", a: "With business clients, usually yes on jobs of 45 days or more, under the Housing Grants, Construction and Regeneration Act 1996. The Act doesn’t cover a homeowner’s contract for work on their own home, so put the stages in your quote or contract." },
      { q: "Can a builder stop work if a stage payment is late?", a: "With business clients there’s a statutory right to suspend after at least 7 days’ written notice. With homeowners you need a clause in your contract. Without one, stopping work could put you in breach, so get advice first." },
      { q: "When is VAT due on stage payments?", a: "For most VAT-registered builders, when the client pays or when you issue the VAT invoice, whichever comes first. A deposit that counts towards the price is treated the same way. The Cash Accounting Scheme works differently." },
      { q: "What if a stage is held up by something I don’t control?", a: "Write it into the contract: if an item supplied by others is delayed, the stage is still due, less the value of that item. Otherwise one late door can hold back a payment for work you’ve finished." },
    ],
    references: [
      { title: "Housing Grants, Construction and Regeneration Act 1996, section 106", url: "https://www.legislation.gov.uk/ukpga/1996/53/section/106", publisher: "legislation.gov.uk" },
      { title: "Housing Grants, Construction and Regeneration Act 1996, section 109", url: "https://www.legislation.gov.uk/ukpga/1996/53/section/109", publisher: "legislation.gov.uk" },
      { title: "Consumer Contracts Regulations 2013, regulation 36", url: "https://www.legislation.gov.uk/uksi/2013/3134/regulation/36", publisher: "legislation.gov.uk" },
      { title: "Tax points for construction contracts with periodic payments (VATTOS9110)", url: "https://www.gov.uk/hmrc-internal-manuals/vat-time-of-supply/vattos9110", publisher: "HMRC" },
      { title: "Why builders run into cashflow trouble", url: "https://www.fmb.org.uk/resource/why-builders-run-into-cashflow-trouble-and-how-to-avoid-it.html", publisher: "Federation of Master Builders" },
    ],
  },
  {
    slug: "variation-order-template-uk",
    title: "Variation Order Template for UK Builders (Free)",
    seoTitle: "Variation Order Template UK (Free Word & PDF)",
    description: "Free variation order template for UK builders in Word and PDF, plus a filled-in example, how to price extras, and what to do if the client won’t sign.",
    excerpt: "A free one-page template in Word and PDF, a filled-in example, and the six steps that get extras paid without an argument.",
    category: "Getting paid",
    keywords: ["variation order template", "variation order template uk", "variation order construction", "building work variations", "variation order example"],
    author: GINO,
    published: "2026-12-01",
    modified: "2026-12-26",
    readMins: 13,
    hero: { src: "/blog/images/variation-order-template-uk/variation-order-template-what-to-include.png", alt: "The nine things every variation order needs, from reference to signature", width: 1200, height: 850 },
    toc: [
      { id: "what-is-a-variation-order", label: "What a variation order is" },
      { id: "what-to-include", label: "What to include" },
      { id: "example", label: "A filled-in example" },
      { id: "how-to-price", label: "How to price a variation" },
      { id: "process", label: "The six-step process" },
      { id: "verbal-variations", label: "Are verbal variations binding?" },
      { id: "client-refuses", label: "If the client won’t sign or pay" },
      { id: "fewer-variations", label: "How to have fewer arguments" },
      { id: "template-or-software", label: "Template or software?" },
      { id: "conclusion", label: "The bottom line" },
      { id: "faqs", label: "FAQs" },
    ],
    faqs: [
      { q: "What should a variation order include?", a: "A reference number, who asked and when, the work added, the work removed, the price with VAT, the extra time, the new contract total, when it’s paid, and a signature with a date." },
      { q: "Does a variation order have to be in writing in the UK?", a: "Not always. A spoken agreement can count, but it’s hard to prove. If your contract says changes must be in writing, an unwritten one may not count at all, so write it down and get it approved before you start." },
      { q: "What is the difference between a variation order and a change order?", a: "They’re the same idea. Variation order is the usual UK term, and change order is the American one you’ll see in US software." },
      { q: "Can a client refuse to pay for extra work?", a: "They can dispute it, especially if they never approved a price. For consumer work where no price was agreed, the law says they must pay a reasonable price. Messages, photos, dates and receipts help you show what was asked for and done." },
      { q: "Can a variation order reduce the price?", a: "Yes. If work is taken out or a cheaper material is used, record it the same way with a minus figure and a new contract total." },
      { q: "When should I invoice for a variation?", a: "With the next stage payment, or straight away for a large one. Avoid saving them all up for the final bill." },
      { q: "Is an email or text enough to approve a variation?", a: "It’s far better than nothing, as long as it shows what was agreed, the price and a clear yes. Check that your contract doesn’t ask for a signed form." },
    ],
    references: [
      { title: "Consumer Rights Act 2015, section 51: reasonable price to be paid for a service", url: "https://www.legislation.gov.uk/ukpga/2015/15/section/51", publisher: "legislation.gov.uk" },
      { title: "Rock Advertising Ltd v MWB Business Exchange Centres Ltd [2018] UKSC 24", url: "https://caselaw.nationalarchives.gov.uk/uksc/2018/24", publisher: "The National Archives" },
      { title: "How to get paid as a builder: dealing with late and non-paying clients", url: "https://www.fmb.org.uk/resource/how-to-get-paid-as-a-builder-dealing-with-late-and-non-paying-clients.html", publisher: "Federation of Master Builders" },
      { title: "Variations in construction contracts", url: "https://www.designingbuildings.co.uk/wiki/Variations_in_construction_contracts", publisher: "Designing Buildings" },
    ],
  },
  {
    slug: "best-quoting-software-for-builders-uk",
    title: "Best Quoting Software for UK Builders (2026)",
    seoTitle: "Best Quoting Software for Builders UK (2026)",
    description: "Nine quoting tools for UK builders compared on real costs for a 6-person team, e-signatures, variations, stage payments, CIS and VAT. Checked December 2026.",
    excerpt: "Nine tools compared on what a 3–15 person renovation firm actually needs, with what each one costs your whole team, not just one login.",
    category: "Choosing software",
    keywords: ["best quoting software for builders uk", "builders quoting software", "quoting app for builders", "estimating software uk"],
    author: GINO,
    published: "2026-10-12",
    modified: "2026-12-26",
    readMins: 17,
    hero: {
      src: "/blog/images/best-quoting-software-for-builders-uk/quoting-software-monthly-cost-6-person-firm.png",
      alt: "Monthly cost of quoting software for a six-person UK building firm, from £49 to about £845 before VAT",
      width: 1200,
      height: 908,
    },
    toc: [
      { id: "how-we-compared", label: "How we compared nine tools" },
      { id: "what-to-look-for", label: "What quoting software must do" },
      { id: "real-cost", label: "What it really costs" },
      { id: "the-tools", label: "The 9 best quoting tools" },
      { id: "comparison-table", label: "Side-by-side comparison" },
      { id: "which-fits", label: "Which one fits your firm" },
      { id: "cancellation-rule", label: "The 14-day cancellation rule" },
      { id: "trial-script", label: "Test it on one real job" },
      { id: "switching-mistakes", label: "Five switching mistakes" },
      { id: "conclusion", label: "The bottom line" },
      { id: "faqs", label: "FAQs" },
    ],
    faqs: [
      {
        q: "What is the best quoting app for builders in the UK?",
        a: "It depends on your work. Tradify and Powered Now suit reactive trade jobs, Buildxact and EstimatorXpress suit estimating from drawings, and Builder OS suits renovation firms of 3 to 15 people whose jobs run for weeks and are paid in stages.",
      },
      {
        q: "Is there free quoting software for builders?",
        a: "Builder OS has a Free plan with 3 quotes a month, the spreadsheet quote builder, a 25-item service library and client quote links, with no card needed. Most other tools offer a 14-day free trial rather than a free plan.",
      },
      {
        q: "How much does quoting software for builders cost in the UK?",
        a: "Per-user tools such as Tradify, Powered Now and Fergus cost £32 to £45 per user a month for a team, so about £190 to £270 for six people. Builder OS costs £49 or, on Pro, £89 per company for the first 100 companies (£119 after that). Buildxact is £119 to £349 a month, and Buildertrend is estimated at £230 to £845 a month. All prices are before VAT.",
      },
      {
        q: "Can I import my Excel price list into quoting software?",
        a: "Most tools import a CSV file, which Excel and Google Sheets can save. Import your 50 most-used rates first and add the rest as they come up on real quotes. Ask the vendor to do the import for you during the trial.",
      },
      {
        q: "Are quotes signed online legally binding in the UK?",
        a: "Yes. In 2019 the Law Commission confirmed that electronic signatures, including a typed name or a click to accept, can validly sign a contract in England and Wales when the person intends to sign. Keep a record of who signed, when, and which version they accepted.",
      },
      {
        q: "Do builders need a cancellation notice on quotes?",
        a: "It’s the cautious choice for homeowners. Contracts agreed at the client’s home, or entirely at a distance, usually give them a 14-day right to cancel under the Consumer Contracts Regulations 2013. Whether it applies depends how the contract was made. If it does and you gave no notice, it can last up to 12 months longer.",
      },
      {
        q: "What is the difference between quoting software and estimating software?",
        a: "Estimating software works out quantities and costs, often from drawings. Quoting software turns those costs into a priced document the client accepts, then usually handles what follows: variations, payment plans and invoices.",
      },
    ],
    references: [
      { title: "Electronic execution of documents", url: "https://lawcom.gov.uk/project/electronic-execution-of-documents/", publisher: "Law Commission" },
      { title: "The Consumer Contracts (Information, Cancellation and Additional Charges) Regulations 2013", url: "https://www.legislation.gov.uk/uksi/2013/3134/contents", publisher: "legislation.gov.uk" },
      { title: "Cancelling building or decorating work", url: "https://www.citizensadvice.org.uk/consumer/getting-home-improvements-done/cancelling-building-or-decorating-work/", publisher: "Citizens Advice" },
      { title: "Tradify reviews", url: "https://www.capterra.co.uk/reviews/152413/tradify", publisher: "Capterra UK" },
      { title: "Buildxact UK pricing", url: "https://www.buildxact.com/uk/pricing/", publisher: "Buildxact" },
      { title: "Powered Now pricing", url: "https://powerednow.com/pricing/", publisher: "Powered Now" },
      { title: "Fergus UK pricing", url: "https://fergus.com/uk/pricing/", publisher: "Fergus" },
    ],
  },
  {
    slug: "tradify-alternatives-for-builders",
    title: "Tradify Alternatives for UK Builders (2026)",
    seoTitle: "Tradify Alternatives for UK Builders (2026)",
    description: "Six Tradify alternatives for UK builders, with costs at 2, 6 and 12 users, when to stay, and a four-week plan to switch without losing a job.",
    excerpt: "Why builders leave Tradify, when they shouldn’t, and six alternatives priced for real team sizes, plus a four-week plan to switch safely.",
    category: "Choosing software",
    keywords: ["tradify alternative", "tradify pricing", "tradify vs powered now"],
    author: GINO,
    published: "2026-10-12",
    modified: "2026-12-26",
    readMins: 13,
    hero: {
      src: "/blog/images/tradify-alternatives-for-builders/tradify-vs-alternatives-cost-by-team-size.png",
      alt: "Tradify vs alternatives: monthly cost at 2, 6 and 12 users before VAT",
      width: 1200,
      height: 910,
    },
    toc: [
      { id: "why-leave", label: "Why builders look for an alternative" },
      { id: "when-to-stay", label: "When Tradify is still right" },
      { id: "cost-by-team-size", label: "Cost at 2, 6 and 12 users" },
      { id: "alternatives", label: "The 6 best alternatives" },
      { id: "at-a-glance", label: "At a glance" },
      { id: "how-to-choose", label: "How to choose" },
      { id: "switching", label: "Switching in four weeks" },
      { id: "questions", label: "Five questions before you cancel" },
      { id: "conclusion", label: "The bottom line" },
      { id: "faqs", label: "FAQs" },
    ],
    faqs: [
      {
        q: "What is the cheapest alternative to Tradify in the UK?",
        a: "For one person, Powered Now (£28 a month) and YourTradebase (£29) cost less, though Tradify Lite is only £34. For a team, YourTradebase is the cheapest per-user tool at £15 for each extra person. Builder OS Essentials is £49 for the whole company, so it’s cheaper than Tradify from two users up.",
      },
      {
        q: "How much does Tradify cost per user in the UK?",
        a: "Tradify’s UK pricing page shows £34 per user a month for Lite, £37 for Pro and £44 for Plus, with custom pricing for large teams. We checked on 26 December 2026.",
      },
      {
        q: "Can I export my data from Tradify?",
        a: "Yes. Tradify’s help centre explains how to export all price list items as a CSV and download reports as CSV files. Export your price list and customers, and save PDFs of open quotes and unpaid invoices, before you cancel.",
      },
      {
        q: "Is there a Tradify alternative without per-user pricing?",
        a: "Yes. Builder OS charges one price per company: £49 a month on Essentials or £89 on Pro (£119 after the first 100 companies), plus VAT, whatever the size of your team. Buildxact also charges per company, from £119 a month.",
      },
      {
        q: "Does Tradify work for building and renovation companies?",
        a: "It works, especially for short jobs invoiced once. It can invoice a percentage of an accepted quote and take deposits. Firms doing long, multi-stage renovations often want faster spreadsheet-style quoting, client-signed variations and per-company pricing.",
      },
      {
        q: "Who owns Tradify?",
        a: "The Access Group, a UK business software company, agreed to buy Tradify in October 2024. At the time Tradify had around 20,000 trade customers across the UK, New Zealand and Australia.",
      },
    ],
    references: [
      {
        title: "The Access Group has entered into an agreement to acquire Tradify",
        url: "https://www.theaccessgroup.com/en-gb/about/news/the-access-group-has-entered-into-an-agreement-to-acquire-best-in-class-job-management-platform-tradify/",
        publisher: "The Access Group",
      },
      { title: "Tradify reviews", url: "https://www.capterra.co.uk/reviews/152413/tradify", publisher: "Capterra UK" },
      { title: "Invoicing software", url: "https://tradifyhq.com/uk/features/invoicing-software", publisher: "Tradify" },
      { title: "Price lists (help centre)", url: "https://help.tradifyhq.com/hc/en-us/sections/360002650893-Price-Lists", publisher: "Tradify" },
    ],
  },
  {
    slug: "buildertrend-uk",
    title: "Buildertrend UK: Is It Worth It for British Builders?",
    seoTitle: "Buildertrend UK: Pricing, Fit and Alternatives",
    description: "Can UK builders use Buildertrend? Estimated pricing in pounds, VAT on a US subscription, the CIS and reverse charge gap, who it suits, and UK alternatives.",
    excerpt: "Buildertrend’s pricing converted to pounds, what it does brilliantly, where it falls short on UK tax and terms, and which British firms it actually suits.",
    category: "Choosing software",
    keywords: ["buildertrend uk", "buildertrend alternative", "buildertrend pricing"],
    author: GINO,
    published: "2026-10-12",
    modified: "2026-12-26",
    readMins: 13,
    hero: {
      src: "/blog/images/buildertrend-uk/buildertrend-pricing-in-pounds.png",
      alt: "Buildertrend pricing converted to pounds at $1.30 per £1, from about £230 to £845 a month",
      width: 1200,
      height: 680,
    },
    toc: [
      { id: "what-it-is", label: "What Buildertrend is" },
      { id: "uk-availability", label: "Can you use it in the UK?" },
      { id: "pricing", label: "Pricing in pounds" },
      { id: "strengths", label: "What it does brilliantly" },
      { id: "uk-gaps", label: "Where it falls short in the UK" },
      { id: "who-fits", label: "Who it actually suits" },
      { id: "alternatives", label: "UK alternatives" },
      { id: "checklist", label: "UK compliance checklist" },
      { id: "conclusion", label: "The bottom line" },
      { id: "faqs", label: "FAQs" },
    ],
    faqs: [
      {
        q: "Is Buildertrend available in the UK?",
        a: "Yes, UK firms can sign up, but there is no separate UK edition. Pricing is agreed on a sales call and billed in US dollars, and the product uses US construction terms and tax assumptions.",
      },
      {
        q: "How much does Buildertrend cost in pounds?",
        a: "Buildertrend doesn’t publish prices. Third-party trackers put its plans at $299 to $1,099 a month, about £230 to £845 at $1.30 to the pound, plus reported onboarding fees of $400 to $1,500. That’s roughly £2,800 to £10,100 a year.",
      },
      {
        q: "Does Buildertrend handle CIS for UK subcontractors?",
        a: "CIS isn’t part of Buildertrend’s published feature set, so UK firms usually work out CIS deductions, monthly CIS300 returns and subcontractor statements in separate software or with their accountant.",
      },
      {
        q: "What is the best Buildertrend alternative for UK builders?",
        a: "For renovation firms of 3 to 15 people, a UK tool such as Builder OS (£49 a month, or £89 on Pro for the first 100 companies and £119 after) covers quoting, variations, stage payments and CIS. Buildxact suits estimating from drawings, and Archdesk suits larger main contractors.",
      },
      {
        q: "Do I pay VAT on a Buildertrend subscription?",
        a: "A US supplier won’t charge UK VAT. If you’re VAT-registered, you account for it under the reverse charge, usually at no net cost. If you aren’t registered, the subscription counts towards the £90,000 registration threshold.",
      },
      {
        q: "What do UK builders call a change order?",
        a: "A variation. Other US terms map across too: a punch list is a snagging list, allowances are PC or provisional sums, and draws or progress billing are stage payments.",
      },
    ],
    references: [
      { title: "Buildertrend reviews", url: "https://www.capterra.co.uk/reviews/70092/buildertrend", publisher: "Capterra UK" },
      { title: "Buildertrend pricing, features and reviews", url: "https://www.getapp.co.uk/software/90403/buildertrend", publisher: "GetApp UK" },
      { title: "Place of supply of services (VAT Notice 741A)", url: "https://www.gov.uk/guidance/vat-place-of-supply-of-services-notice-741a", publisher: "HMRC" },
      { title: "VAT domestic reverse charge technical guide", url: "https://www.gov.uk/guidance/vat-reverse-charge-technical-guide", publisher: "HMRC" },
      { title: "The Consumer Contracts (Information, Cancellation and Additional Charges) Regulations 2013", url: "https://www.legislation.gov.uk/uksi/2013/3134/contents", publisher: "legislation.gov.uk" },
    ],
  },
];

/** Every article, newest first. */
export const BLOG_ARTICLES: BlogArticle[] = [...ALL].sort((a, b) => b.published.localeCompare(a.published));

export const blogArticlePath = (slug: string) => `/blog/${slug}`;

export function findBlogArticle(slug: string): BlogArticle | undefined {
  return BLOG_ARTICLES.find((a) => a.slug === slug);
}

/** For article bodies, which always exist in the list. */
export function blogArticle(slug: string): BlogArticle {
  const article = findBlogArticle(slug);
  if (!article) throw new Error(`Unknown blog article: ${slug}`);
  return article;
}

/** What to read next: the same category first, newest first. */
export function relatedArticles(article: BlogArticle, count = 3): BlogArticle[] {
  const others = BLOG_ARTICLES.filter((a) => a.slug !== article.slug);
  return [...others.filter((a) => a.category === article.category), ...others.filter((a) => a.category !== article.category)].slice(0, count);
}
