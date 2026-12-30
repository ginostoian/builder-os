import type { Metadata } from "next";
import { BadgeCheck, BookCheck, ChartColumn, Landmark, ReceiptText, ShieldCheck } from "lucide-react";
import { QUICKBOOKS_LIVE } from "@/core/quickbooks-live";
import { Eyebrow } from "@/components/brand";
import { BooksFlow, ReverseChargeInvoice } from "@/components/marketing/books";
import { siteLinks } from "@/components/marketing/links";
import { Container, DarkCtaBand, H1, H2, PrimaryCta, SecondaryCta } from "@/components/marketing/pieces";
import { JsonLd } from "@/components/seo/json-ld";
import { breadcrumbSchema, faqSchema, graph, pageMetadata, softwareSchema, webPageSchema } from "@/lib/seo";

const PATH = "/integrations/quickbooks";
const TITLE = QUICKBOOKS_LIVE ? "QuickBooks integration for builders: invoices, synced" : "QuickBooks integration for builders: coming soon";
const DESCRIPTION = QUICKBOOKS_LIVE
  ? "Builder OS sends every invoice and payment to QuickBooks with the right VAT codes, the reverse charge included, and marks invoices paid when they're matched."
  : "Coming soon: every invoice and payment sent to QuickBooks with the right VAT codes, the reverse charge included, and marked paid when it's matched there.";

export const metadata: Metadata = pageMetadata({ title: TITLE, description: DESCRIPTION, path: PATH });

const outcomes = [
  {
    icon: ReceiptText,
    title: "Get the evening back",
    body: "Raise an invoice and it's in QuickBooks seconds later: the client, every line, the VAT and the due date. Customers you already have are reused, not duplicated.",
  },
  {
    icon: Landmark,
    title: "Match your bank in minutes",
    body: "Mark an invoice paid here and the payment is recorded in QuickBooks against your bank account, ready to match to the line in your bank feed.",
  },
  {
    icon: BadgeCheck,
    title: "Know the moment you're paid",
    body: "When you or your bookkeeper match a bank transfer in QuickBooks, the invoice is marked paid in Builder OS and the payment reminders stop on their own.",
  },
  {
    icon: BookCheck,
    title: "The reverse charge, right first time",
    body: "Work for main contractors goes across with QuickBooks' RC CIS VAT codes, and your invoice carries HMRC's wording, so there's no reason to send it back.",
  },
  {
    icon: ChartColumn,
    title: "Profit per job you can trust",
    body: "Each job sits under its client in QuickBooks. Put supplier bills against it too and see real profit for each job, alongside cash in the bank and what you're owed.",
  },
  {
    icon: ShieldCheck,
    title: "No nasty surprises for your accountant",
    body: "Closing dates are respected, your records in QuickBooks are never deleted, and every invoice sent is logged with a plain-English fix if something needs you.",
  },
];

const steps = [
  ["Click Connect to QuickBooks", "In Settings, sign in to QuickBooks and pick your company."],
  ["Check the choices", "We suggest your bank account and add a Building work service on your sales account."],
  ["Carry on as normal", "From then on, invoices and payments look after themselves. Send older invoices across in one click if you like."],
];

const faqs = [
  ...(QUICKBOOKS_LIVE
    ? []
    : [
        {
          q: "When can I connect QuickBooks?",
          a: "Soon. The connection is built, and we're finishing the last checks with QuickBooks. When they're done, a Connect button appears in Settings, QuickBooks. Until then, everything else in Builder OS works as normal.",
        },
      ]),
  {
    q: "Which plans include QuickBooks?",
    a: "Essentials and Pro, the same as Xero. Profit per job, cash and money owed from QuickBooks appear on the Reports page, which is part of Pro. Every plan starts with a 14-day free trial of Pro.",
  },
  {
    q: "Which version of QuickBooks do I need?",
    a: "QuickBooks Online for the UK, working in pounds. QuickBooks Desktop won't connect. If you charge VAT, it needs to be switched on in QuickBooks too.",
  },
  {
    q: "Will it duplicate anything in my QuickBooks?",
    a: "It's built not to. Builder OS checks QuickBooks before every step. Customers are matched by email or name, an invoice that's already there is linked rather than created again, and a payment is only recorded if the invoice still has money owing.",
  },
  {
    q: "What about the VAT domestic reverse charge?",
    a: "Mark the client as a reverse charge contractor in Builder OS and their invoices go to QuickBooks with its RC CIS codes, which come with UK VAT. Builder OS tells you if it can't find them.",
  },
  {
    q: "Can I use QuickBooks and Xero together?",
    a: "Not in the same company. You connect one or the other, so a payment is never recorded twice.",
  },
  {
    q: "Do my old invoices go across?",
    a: "Only from the date you choose. Set an earlier date and press Send invoices from, and earlier invoices go across too. Anything already in QuickBooks is matched, not copied.",
  },
  { q: "Can I disconnect?", a: "Any time, in Settings. Everything already in QuickBooks stays there." },
];

export default function QuickBooksIntegrationPage() {
  return (
    <>
      <JsonLd
        data={graph(
          webPageSchema({ path: PATH, name: TITLE, description: DESCRIPTION }),
          breadcrumbSchema([
            { name: "Home", path: "/" },
            { name: "Features", path: "/features" },
            { name: "QuickBooks integration", path: PATH },
          ]),
          faqSchema(faqs),
          softwareSchema(),
        )}
      />
      <section className="px-6 pt-[88px] pb-12">
        <Container className="grid grid-cols-[repeat(auto-fit,minmax(min(100%,420px),1fr))] items-center gap-12">
          <div className="flex flex-col gap-5">
            <div className="flex flex-wrap items-center gap-2.5">
              <Eyebrow>Builder OS + QuickBooks</Eyebrow>
              {!QUICKBOOKS_LIVE && <span className="rounded-full bg-brand/10 px-2.5 py-0.5 text-[12px] font-medium text-brand-ink">Coming soon</span>}
            </div>
            <H1 className="text-[clamp(40px,5.2vw,64px)]">QuickBooks integration for builders: stop typing invoices twice</H1>
            <p className="max-w-[560px] text-lg leading-[1.55] text-ink-2">
              Raise an invoice in Builder OS and it&apos;s in QuickBooks seconds later, with the right VAT and the job it belongs to. Payments follow, and anything paid in QuickBooks
              is marked paid here.{QUICKBOOKS_LIVE ? " You don't sit down to do it on Sunday." : " It's built, and we're finishing the last checks before opening it up."}
            </p>
            <div className="flex flex-wrap gap-2.5">
              <PrimaryCta href={siteLinks.pricing}>Start free</PrimaryCta>
              <SecondaryCta href={siteLinks.demo}>Book a demo</SecondaryCta>
            </div>
          </div>
          <div className="rounded-[22px] bg-line p-[clamp(16px,3vw,28px)] shadow-[inset_0_0_0_1px_var(--border)]">
            <BooksFlow system="quickbooks" />
          </div>
        </Container>
      </section>

      <section className="px-6 pt-20">
        <Container>
          <H2 className="mb-10 max-w-[640px] text-[clamp(28px,3.4vw,40px)] leading-[1.1]">Every invoice you retype is another chance to get it wrong.</H2>
          <div className="grid grid-cols-[repeat(auto-fit,minmax(min(100%,300px),1fr))] gap-4">
            {outcomes.map((o) => (
              <div key={o.title} className="flex flex-col gap-2 rounded-[18px] bg-card p-6 shadow-ring">
                <o.icon className="size-[19px]" strokeWidth={1.5} />
                <h3 className="mt-1.5 text-[16.5px] font-semibold tracking-[-0.01em]">{o.title}</h3>
                <p className="text-[14.5px] leading-[1.55] text-ink-2">{o.body}</p>
              </div>
            ))}
          </div>
        </Container>
      </section>

      <section className="px-6 pt-24">
        <Container className="grid grid-cols-[repeat(auto-fit,minmax(min(100%,420px),1fr))] items-center gap-12">
          <div className="flex flex-col gap-4">
            <Eyebrow>For main contractor work</Eyebrow>
            <H2 className="text-[clamp(28px,3.4vw,40px)] leading-[1.1]">The VAT reverse charge, without looking anything up.</H2>
            <p className="text-[17px] leading-[1.6] text-ink-2">
              Tick one box on the client. Every quote, variation and invoice then shows the VAT without charging it, adds the wording HMRC expects, and goes to QuickBooks with the
              construction reverse charge codes. Your customer pays the VAT to HMRC, exactly as the rules say.
            </p>
          </div>
          <ReverseChargeInvoice className="max-w-[460px] justify-self-center" />
        </Container>
      </section>

      <section className="px-6 pt-24">
        <Container>
          <H2 className="mb-8 text-[clamp(28px,3.4vw,40px)] leading-[1.1]">Set up in about a minute.</H2>
          <ol className="grid grid-cols-[repeat(auto-fit,minmax(min(100%,280px),1fr))] gap-4">
            {steps.map(([title, body], i) => (
              <li key={title} className="flex flex-col gap-2 rounded-[18px] bg-card p-6 shadow-ring">
                <span className="flex size-7 items-center justify-center rounded-lg bg-muted font-mono text-xs text-ink-2">{i + 1}</span>
                <h3 className="mt-1 text-[16.5px] font-semibold">{title}</h3>
                <p className="text-[14.5px] leading-[1.55] text-ink-2">{body}</p>
              </li>
            ))}
          </ol>
        </Container>
      </section>

      <section className="px-6 pt-24">
        <Container className="max-w-[820px]">
          <H2 className="mb-6 text-[clamp(28px,3.4vw,40px)] leading-[1.1]">Questions builders ask</H2>
          <div className="flex flex-col divide-y divide-hairline rounded-[18px] bg-card shadow-ring">
            {faqs.map((f) => (
              <details key={f.q} className="group px-6 py-4">
                <summary className="cursor-pointer list-none text-[16px] font-semibold">{f.q}</summary>
                <p className="mt-2 text-[15px] leading-[1.6] text-ink-2">{f.a}</p>
              </details>
            ))}
          </div>
        </Container>
      </section>

      <section className="px-6 pt-28 pb-28">
        <DarkCtaBand className="py-[clamp(56px,8vw,96px)]" title="Type it once." body="Quote, invoice and get paid in Builder OS. Your QuickBooks keeps itself up to date." />
      </section>
    </>
  );
}
