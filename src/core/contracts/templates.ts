/**
 * The two ready-made contracts, in plain English. General wording to start from, not legal advice.
 *
 * Homeowner: the Consumer Rights Act 2015 (care and skill, information given is binding, fair terms) and the
 * Consumer Contracts Regulations 2013 (what must be in writing, 14 days to cancel).
 * Business: Part II of the Construction Act 1996 (ss.108 to 113): when payments fall due and their final date,
 * payment and pay less notices, suspension, adjudication. It doesn't apply to someone's own home (s.106).
 *
 * `{key}` is a detail filled in for them, `**text**` is bold, and [square brackets] are for the builder to
 * fill in: a contract can't be sent while any are left.
 */
import { isFieldKey } from "./fields";
import type { Block, ContractDoc, ContractKind, Inline } from "./doc";

export const LEGAL_NOTE = "We're not solicitors, and this isn't legal advice. It's general wording to start from. Read it all, change what doesn't fit your job, and ask a solicitor if you're unsure or the job is large or unusual.";

export function inline(text: string): Inline[] {
  return text.split(/(\{[a-z.]+\}|\*\*.+?\*\*)/).flatMap((part): Inline[] => {
    if (!part) return [];
    const key = part.startsWith("{") ? part.slice(1, -1) : null;
    if (isFieldKey(key)) return [{ type: "field", attrs: { key } }];
    return part.startsWith("**") ? [{ type: "text", text: part.slice(2, -2), marks: [{ type: "bold" }] }] : [{ type: "text", text: part }];
  });
}
const h = (text: string): Block => ({ type: "heading", attrs: { level: 2 }, content: inline(text) });
const p = (text: string): Block => ({ type: "paragraph", content: inline(text) });
const ul = (...items: string[]): Block => ({ type: "bulletList", content: items.map((t) => ({ type: "listItem", content: [{ type: "paragraph", content: inline(t) }] })) });
const fromQuote = (key: "scope" | "payments" | "cancellation"): Block => ({ type: "quoteBlock", attrs: { key } });

const homeowner = (): Block[] => [
  p("This contract is between {company.name} of {company.address} (“we” and “us”) and {client.name} of {client.address} (“you”). It's for work at {project.address}."),
  h("The work"),
  p("We'll do the work listed here, from quote {quote.ref}. We'll do it with reasonable care and skill, use materials that are of satisfactory quality and right for the job, and follow the Building Regulations and the health and safety law that apply."),
  fromQuote("scope"),
  p("Anything not listed isn't included. A provisional sum or PC sum is an allowance for something not decided yet. The real cost may be higher or lower, and we'll agree it with you before we spend it."),
  h("Dates"),
  p("We plan to start on {project.start} and finish by {project.end}."),
  p("The dates can move for things we can't control, such as bad weather, problems hidden until we open something up, late deliveries, or changes and late decisions on your side. We'll tell you as soon as we know, and agree a fair new date with you."),
  h("The price"),
  p("The price is {price.total}, including any VAT we charge ({price.net} plus {price.vat} VAT)."),
  p("It only changes if we agree a change with you, if an allowance costs more or less than we allowed, or if the rate of VAT changes by law."),
  h("Paying us"),
  p("You'll pay in these stages. We'll send an invoice for each one when it's reached."),
  fromQuote("payments"),
  p("Please pay each invoice within {company.terms} days of its date. If you think something on it isn't right, tell us why as soon as you can and pay the rest on time."),
  p("If a payment is late, we can charge interest at 4% a year above the Bank of England base rate until you pay. If you owe us money that isn't in dispute, we can give you 7 days' notice in writing and then stop work until it's paid. The finish date moves by the time lost."),
  p("Materials belong to you once you've paid for them."),
  h("Changes to the work"),
  p("Either of us can ask for a change. Before we do it, we'll tell you in writing what it costs and how it affects the dates, and we'll only go ahead once you've agreed in writing."),
  p("If we find something nobody could have known about, such as rot, asbestos or poor ground, we'll stop that part of the work, show you, and agree with you what to do and what it costs."),
  h("What we'll do"),
  ul(
    "Have public liability insurance of at least [amount, for example £2 million], and employers' liability insurance if the law says we need it. Ask and we'll show you the certificates.",
    "Look after your home, keep the site safe and tidy, and take our rubbish away.",
    "Manage health and safety on the job, as the Construction (Design and Management) Regulations 2015 ask of us.",
    "Be responsible for the work of any subcontractor we use, as if it were our own.",
    "Give you the certificates, guarantees and instructions for what we've fitted when the job is finished.",
  ),
  h("What you'll do"),
  ul(
    "Let us in to work [working hours, for example 8am to 5pm, Monday to Friday].",
    "Let us use your water, electricity and a toilet, unless we've agreed something else.",
    "Clear the rooms we're working in, and keep children and pets away from the work.",
    "Tell us about anything you know of that could affect the work, such as asbestos, old drains or shared walls.",
    "Tell your home insurer about the work before it starts.",
    "Make decisions and choose materials in time for us to keep to the dates.",
  ),
  h("Permissions and building control"),
  p("You're responsible for planning permission, party wall agreements and any consent you need from a freeholder, lender or neighbour. [We or you] will arrange building control approval and inspections."),
  h("Finishing and putting things right"),
  p("When we think the work is finished, we'll walk round with you and list anything that still needs doing. We'll put those things right within a reasonable time."),
  p("If a fault in our work or materials shows up in the 12 months after we finish, tell us and we'll come back and put it right for free, within a reasonable time. This doesn't cover normal wear and tear, or damage somebody else caused. It's on top of your legal rights, which last longer than 12 months."),
  h("Your legal rights"),
  p("Nothing in this contract takes away your legal rights, including those in the Consumer Rights Act 2015. If we break this contract or don't take reasonable care, we're responsible for the loss or damage that's a foreseeable result. Nothing here limits what we owe you for death or injury caused by our negligence, or for fraud."),
  h("Ending the contract early"),
  p("Apart from your right to cancel in the first 14 days, either of us can end this contract in writing if the other one breaks it seriously and doesn't put that right within 14 days of being asked in writing, or can't pay their debts."),
  p("If that happens, you pay for the work we've properly done and any materials we've bought for you that can't be returned. We'll pay back anything you've paid above that. Either of us can still claim for a loss the other one caused."),
  h("Your right to cancel"),
  fromQuote("cancellation"),
  h("If something goes wrong"),
  p("Please tell us first, at {company.email} or on {company.phone}. We'll reply within 5 working days and do our best to sort it out. If we can't agree, either of us can suggest an independent mediator. You can always go to court."),
  h("About this contract"),
  p("The contract is this document and quote {quote.ref}. If they say different things, this document counts. It doesn't take away anything else we've told you about us or the work that you relied on when you decided to go ahead."),
  p("Changes to the contract need to be agreed in writing, and email is fine. Neither of us can pass it to somebody else without the other's agreement. We'll only use your personal details to run this job and keep the records the law asks us to."),
  p("The law of England and Wales applies. If you live in Scotland or Northern Ireland, you keep the protection of the law there and can use the courts there."),
];

const business = (): Block[] => [
  p("This contract is between {company.name} of {company.address} (“we” and “us”) and {client.name} of {client.address} (“you”). It's for work at {project.address}."),
  h("The work"),
  p("We'll carry out the work listed here, from quote {quote.ref}, with reasonable care and skill, using materials of satisfactory quality, and in line with the laws and regulations that apply to it."),
  fromQuote("scope"),
  p("Anything not listed isn't included. A provisional sum or PC sum is an allowance. It will be adjusted to the real cost, which we'll agree with you before we spend it."),
  h("Dates"),
  p("We plan to start on {project.start} and finish by {project.end}."),
  p("You'll give us a fair extension of time, and our reasonable extra costs, if we're delayed by you, by other people working for you, or by a change you ask for. For bad weather, or anything else neither of us can control, we'll have extra time but not extra money. We'll tell you about a delay as soon as we know."),
  h("The price"),
  p("The price is {price.net} plus VAT of {price.vat}, a total of {price.total}. If the domestic reverse charge applies, we don't add VAT to our invoices and you account for it to HMRC."),
  p("The price only changes if we agree a change, or an allowance costs more or less than we allowed."),
  h("Payment"),
  p("You'll pay in these stages. Each payment becomes due on the date shown or, if there's no date, on the day we reach that stage."),
  fromQuote("payments"),
  ul(
    "We'll send you a payment notice within 5 days after a payment becomes due, saying how much it is and how we worked it out. Our invoice can be that notice.",
    "The final date for payment is {company.terms} days after the payment becomes due.",
    "If you plan to pay less than the amount in our notice, you must send us a pay less notice at least 3 days before the final date for payment. It must say how much you think is due and how you worked it out. Otherwise you must pay the full amount by the final date.",
    "If a payment is late, we can charge interest and costs under the Late Payment of Commercial Debts (Interest) Act 1998.",
    "If you haven't paid by the final date, we can give you at least 7 days' notice in writing, saying why, and then stop some or all of the work until you pay. You'll cover our reasonable costs of stopping, and the finish date moves by the time lost.",
    "You won't hold back any retention unless it's shown in the payment stages.",
  ),
  p("Materials belong to us until you've paid for them. The risk of loss or damage passes to you when they're delivered to the site, except where we cause it."),
  h("Changes to the work"),
  p("Changes must be agreed in writing, with their price and any effect on the dates, before we do them. If we find something that couldn't reasonably have been known about, we'll stop that part of the work, tell you, and agree the cost and extra time with you."),
  h("What we'll do"),
  ul(
    "Have public liability insurance of at least [amount, for example £5 million], and employers' liability insurance if the law says we need it, and show you the certificates if you ask.",
    "Keep our part of the site safe and tidy, and take our waste away.",
    "Be responsible for the work of our subcontractors.",
    "Give you the certificates, guarantees and instructions for our work when it's finished.",
  ),
  h("What you'll do"),
  ul(
    "Give us access to the site [working hours, for example 7.30am to 5pm, Monday to Friday].",
    "Give us the information, decisions and drawings we need in time to keep to the dates.",
    "Get the permissions and consents the work needs, including planning permission and any landlord's consent, unless they're listed in the work.",
    "Tell us about known risks, and give us any asbestos survey for the building.",
    "Insure the existing building and its contents.",
  ),
  h("Health and safety"),
  p("Both of us will follow the Construction (Design and Management) Regulations 2015. You're the client under those Regulations. For this job, we're the [contractor or principal contractor]."),
  h("Finishing and putting things right"),
  p("When we think the work is finished, we'll inspect it with you and agree a list of anything still to do. We'll put right any fault in our work or materials you tell us about in the 12 months after it's finished, within a reasonable time and at our cost. This doesn't cover wear and tear, or damage somebody else caused."),
  h("Our liability"),
  p("Neither of us is responsible to the other for loss of profit or other indirect loss. The most we'll have to pay for everything under this contract is [amount, for example the amount of our insurance]. Nothing here limits what either of us owes for death or injury caused by negligence, for fraud, or for anything else the law doesn't allow us to limit. It doesn't limit the price you owe us."),
  h("Ending the contract early"),
  p("Either of us can end this contract in writing if the other one breaks it seriously and doesn't put that right within 14 days of being asked in writing, or becomes insolvent. You'll then pay for the work done and for materials we've ordered that can't be returned. Either of us can still claim for a loss the other one caused."),
  h("Disputes"),
  p("We'll both try to settle any dispute by talking first. Either of us can refer a dispute to adjudication at any time. The Scheme for Construction Contracts applies to the adjudication. If we can't agree who the adjudicator should be, either of us can ask the Royal Institution of Chartered Surveyors to choose."),
  h("About this contract"),
  p("The contract is this document and quote {quote.ref}. If they say different things, this document counts. It replaces any other terms, including any printed on your orders. Changes need to be agreed in writing, and email is fine."),
  p("Neither of us can pass this contract to somebody else without the other's agreement. Nobody else has a right to enforce it. The law of England and Wales applies, and disputes that aren't settled can go to the courts there."),
];

export const READY_MADE: Record<ContractKind, { title: string; name: string; description: string; build: () => ContractDoc }> = {
  homeowner: { title: "Building contract", name: "Homeowner contract", description: "For work on someone's own home. Includes their 14 days to cancel.", build: () => ({ v: 1, numbered: true, content: homeowner() }) },
  business: { title: "Building contract", name: "Business contract", description: "For landlords, developers, shops and offices. Includes payment notices and adjudication.", build: () => ({ v: 1, numbered: true, content: business() }) },
};
