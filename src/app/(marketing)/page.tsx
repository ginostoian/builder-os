import type { Metadata } from "next";
import Link from "next/link";
import {
  ArrowRight,
  ArrowUpRight,
  Calendar,
  CalendarRange,
  ChartColumn,
  Check,
  Contact,
  FileDiff,
  Globe,
  HardHat,
  Library,
  Link as LinkIcon,
  PenLine,
  Receipt,
  SquareKanban,
} from "lucide-react";
import { Avatar, Eyebrow } from "@/components/brand";
import { Screenshot } from "@/components/app/screenshot";
import { siteLinks } from "@/components/marketing/links";
import { ArrowLink, Container, DarkCtaBand, H1, H2, PrimaryCta } from "@/components/marketing/pieces";
import { PlanToQuote } from "@/components/marketing/plan-to-quote";
import { ProductTour } from "@/components/marketing/product-tour";
import { BOOKS_NAMES, BooksFlow, QuickBooksNote, ReverseChargeInvoice } from "@/components/marketing/books";
import { Button } from "@/components/ui/button";
import { FOUNDER } from "@/lib/content/founder";
import { plans } from "@/lib/content/pricing";
import { priceFor } from "@/lib/plan-price";
import { cn } from "@/lib/utils";
import { JsonLd } from "@/components/seo/json-ld";
import { graph, organizationSchema, pageMetadata, softwareSchema, webPageSchema, websiteSchema } from "@/lib/seo";

const library = [
  { name: "Plaster skim, walls", unit: "m²", rate: "£14.00", selected: true },
  { name: "Standard bathroom refit", unit: "bundle", rate: "£6,850" },
  { name: "Double socket, new circuit", unit: "point", rate: "£145" },
];

const activity = [
  { text: "Sarah signed the quote", when: "Just now", dot: "bg-success" },
  { text: "Ben commented on 3.2 Worktops", when: "2h ago", dot: "bg-brand" },
  { text: "Opened for the third time", when: "Yesterday", dot: "bg-faint" },
];

const pdfPlan = [
  ["Deposit", "£6,970"],
  ["Groundworks", "£10,455"],
  ["Watertight", "£10,455"],
  ["Completion", "£6,970"],
];

const variationFlow = [
  "Log the change on site, with photos",
  "Client sees the price and signs on their phone",
  "Nobody starts until it's signed",
  "Tick it onto the next invoice",
];

const leaks = [
  { said: "“While you’re here, could you just…”", cost: "You say yes, because you’re decent. A few of those a job, never written down, is a week’s work you did for nothing." },
  { said: "“We’ll pay the last bit once we’ve lived in it.”", cost: "The final payment is often your profit. Until it lands, you’ve worked for wages." },
  { said: "“We went with someone else in the end.”", cost: "Not always cheaper. Sometimes they just got their price across while yours was still on a scrap of plasterboard." },
];

const modules = [
  { icon: FileDiff, name: "Variations", desc: "Extras priced and signed before anyone picks up a tool, so you're paid for all of them.", href: "/features#variations" },
  { icon: Globe, name: "Client portal", desc: "Clients check progress themselves, so your phone stops ringing for updates.", href: "/features#portal" },
  { icon: CalendarRange, name: "Payment plans", desc: "Deposit and stages agreed before you start, so you're not funding the job.", href: "/features#payments" },
  { icon: Receipt, name: "Invoicing", desc: "Late payers get reminded without you making the awkward call.", href: "/features#payments" },
  { icon: SquareKanban, name: "Projects", desc: "Know what's late on every job without driving round to find out.", href: "/features#projects" },
  { icon: HardHat, name: "Team & employee app", desc: "The right people on the right site, with their hours and tickets on record.", href: "/features#team" },
  { icon: ChartColumn, name: "Reporting", desc: "Spot the job that's losing money while you can still do something about it.", href: "/features#crm" },
  { icon: Contact, name: "CRM", desc: "Every enquiry followed up, so work doesn't go to whoever rang back first.", href: "/features#crm" },
];

function FeatureCard({ title, body, children }: { title: string; body: string; children: React.ReactNode }) {
  return (
    <div className="flex flex-col gap-[22px] overflow-hidden rounded-[18px] bg-card p-7 shadow-card-soft">
      <div>
        <h3 className="text-lg font-semibold tracking-[-0.015em]">{title}</h3>
        <p className="mt-1.5 text-[15px] leading-[1.55] text-ink-2">{body}</p>
      </div>
      {children}
    </div>
  );
}

function MiniGridRow({ code, item, qty, rate, total, selected }: { code: string; item: string; qty: string; rate: string; total: string; selected?: boolean }) {
  return (
    <div className={cn("grid grid-cols-[40px_1fr_54px_76px_84px] border-b border-line px-3 py-[9px] last:border-0", selected && "bg-brand-tint")}>
      <span className="font-mono text-[11.5px] text-subtle">{code}</span>
      <span>{item}</span>
      <span className={cn("text-right", selected && "rounded-[3px] bg-card shadow-[0_0_0_2px_var(--brand)]")}>{qty}</span>
      <span className="text-right">{rate}</span>
      <span className="text-right font-medium">{total}</span>
    </div>
  );
}

const HOME_TITLE = "Builder OS: quoting and job software for UK builders";
const HOME_DESCRIPTION =
  "Stop losing money on unsigned extras, slow quotes and late payments. Quotes, variations, stage invoices and jobs in one place for UK renovation firms. Start free.";

export const metadata: Metadata = pageMetadata({ title: HOME_TITLE, description: HOME_DESCRIPTION, path: "/", absoluteTitle: true });

export default function HomePage() {
  return (
    <>
      <JsonLd data={graph(organizationSchema(), websiteSchema(), softwareSchema(), webPageSchema({ path: "/", name: HOME_TITLE, description: HOME_DESCRIPTION }))} />
      {/* Hero */}
      <section className="relative px-6 pt-[88px]">
        <div
          aria-hidden
          className="pointer-events-none absolute inset-x-0 top-0 h-[720px] bg-[linear-gradient(var(--hairline)_1px,transparent_1px),linear-gradient(90deg,var(--hairline)_1px,transparent_1px)] bg-[size:56px_56px] bg-[position:center_-1px] opacity-70 [mask-image:radial-gradient(ellipse_60%_70%_at_50%_0%,#000_30%,transparent_75%)]"
        />
        <div className="relative mx-auto flex max-w-[900px] flex-col items-center text-center">
          <Link
            href="/features#variations"
            className="inline-flex items-center gap-2 rounded-full bg-card py-[5px] pr-3 pl-1.5 text-[13px] text-ink-3 shadow-[0_0_0_1px_var(--input),0_1px_2px_rgb(16_16_15/0.04)] hover:text-ink"
          >
            <span className="rounded-full bg-ink px-2 py-0.5 text-[11.5px] font-medium text-on-ink">New</span>
            Extras your client signs before you do the work
            <ArrowRight className="size-[13px] text-subtle" />
          </Link>
          <H1 className="mt-7 text-[clamp(42px,6.6vw,78px)]">
            Stop doing work
            <br />
            <span className="text-subtle">you never get paid for.</span>
          </H1>
          <p className="mt-6 max-w-[640px] text-[clamp(17px,1.6vw,19px)] leading-[1.55] text-pretty text-ink-2">
            The extra sockets nobody wrote down. The quote that went out a week late. The final payment you&apos;re still chasing. Builder OS gets the work priced, signed and invoiced, so the money you&apos;ve earned ends up in your bank.
          </p>
          <div className="mt-8 flex flex-wrap justify-center gap-2.5">
            <PrimaryCta href={siteLinks.pricing}>Start free</PrimaryCta>
            <Button asChild variant="outline" size="lg" className="shadow-[0_0_0_1px_var(--input),0_1px_2px_rgb(16_16_15/0.05)]">
              <Link href={siteLinks.demo}>
                <Calendar className="text-ink-2" />
                Book a 20-min demo
              </Link>
            </Button>
          </div>
          <div className="mt-5 flex flex-wrap justify-center gap-x-5 gap-y-2 text-[13px] text-subtle">
            {["Free plan, no card", "One price for the whole firm", "VAT, CIS and reverse charge built in"].map((t) => (
              <span key={t} className="flex items-center gap-1.5">
                <Check className="size-[13px]" />
                {t}
              </span>
            ))}
          </div>
        </div>
        <div className="relative mx-auto mt-16 max-w-[1200px]">
          <div className="rounded-[22px] bg-card/60 p-2.5 shadow-[0_0_0_1px_rgb(16_16_15/0.06)]">
            <Screenshot screen="quote" url="app.builder-os.co.uk/quotes/Q-1042" />
          </div>
          <div className="absolute bottom-14 -left-2 flex w-[300px] max-w-[70%] items-start gap-3 rounded-[14px] bg-card px-4 py-3.5 shadow-[0_0_0_1px_var(--border),0_20px_40px_-16px_rgb(16_16_15/0.25)]">
            <span className="flex size-8 flex-none items-center justify-center rounded-full bg-success-soft text-success">
              <PenLine className="size-[15px]" />
            </span>
            <div className="text-[13.5px] leading-[1.45]">
              <div className="font-semibold">Sarah Okafor accepted Q-1042</div>
              <div className="text-subtle">Signed on their phone, 9:42pm</div>
            </div>
          </div>
        </div>
      </section>

      {/* Where it goes */}
      <section className="px-6 pt-28">
        <Container>
          <H2 className="max-w-[720px] text-[clamp(28px,3.4vw,40px)] leading-[1.1]">You can be flat out all year and still wonder where the money went.</H2>
          <div className="mt-10 grid gap-px overflow-hidden rounded-[18px] bg-hairline shadow-ring md:grid-cols-3">
            {leaks.map((l) => (
              <div key={l.said} className="flex flex-col gap-3 bg-card p-7">
                <p className="text-lg leading-[1.35] font-semibold tracking-[-0.015em]">{l.said}</p>
                <p className="text-[15px] leading-[1.6] text-ink-2">{l.cost}</p>
              </div>
            ))}
          </div>
        </Container>
      </section>

      {/* 01 Quoting */}
      <section className="px-6 pt-32">
        <Container>
          <div className="flex max-w-[680px] flex-col gap-4">
            <Eyebrow className="tracking-[0.02em]">01 · Winning the work</Eyebrow>
            <H2 className="text-[clamp(32px,4vw,48px)] leading-[1.05]">The job often goes to whoever quotes first.</H2>
            <p className="text-[17px] leading-[1.6] text-pretty text-ink-2">
              While you&apos;re finding a free Sunday to price it, someone else has already sent theirs. Get yours out the same day, with your margin showing before you press send.
            </p>
          </div>
          <div className="mt-12 grid gap-4 md:grid-cols-2">
            <FeatureCard title="Price it like a spreadsheet, without the broken formula" body="Rows, sections, quantities and rates, and it does the sums. No copied-over VAT, no missed line, no finding out in week six that you priced it wrong.">
              <div className="overflow-hidden rounded-xl text-[13px] shadow-ring tabular">
                <div className="grid grid-cols-[40px_1fr_54px_76px_84px] border-b border-hairline bg-surface px-3 py-2 text-[11.5px] text-subtle">
                  <span>#</span>
                  <span>Item</span>
                  <span className="text-right">Qty</span>
                  <span className="text-right">Rate</span>
                  <span className="text-right">Total</span>
                </div>
                <MiniGridRow code="2.2" item="Cavity wall, facing brick" qty="28" rate="165.00" total="£5,313" />
                <MiniGridRow code="2.3" item="Warm flat roof, EPDM" qty="22" rate="138.00" total="£3,491" selected />
                <MiniGridRow code="2.4" item="Roof lantern 2.5 × 1m" qty="1" rate="2,400.00" total="£2,592" />
              </div>
            </FeatureCard>
            <FeatureCard title="Stop pricing the same bathroom twice" body="Save your rates and whole bundles once, or upload your price list. Next time it's a few clicks and a tweak, not an evening.">
              <div className="flex flex-col gap-2">
                {library.map((l) => (
                  <div
                    key={l.name}
                    className={cn("flex items-center gap-3 rounded-xl bg-card px-3.5 py-[11px] text-sm", l.selected ? "shadow-selected" : "shadow-ring")}
                  >
                    <Library className="size-[15px] text-subtle" />
                    <span className="flex-1 font-medium">{l.name}</span>
                    <span className="text-[12.5px] text-subtle">{l.unit}</span>
                    <span className="w-16 text-right font-medium tabular">{l.rate}</span>
                  </div>
                ))}
              </div>
            </FeatureCard>
            <FeatureCard title="Know whether they've even opened it" body="No more ringing to ask if they got your email. See when they read it, answer their question on the line it's about, and get it signed from their sofa.">
              <div className="flex flex-col gap-2.5">
                <div className="flex items-center gap-2.5 rounded-xl bg-muted px-3 py-2.5 font-mono text-[12.5px] text-ink-3">
                  <LinkIcon className="size-3.5 text-subtle" />
                  <span className="flex-1 truncate">builderos.app/q/hale-sons/1042</span>
                  <span className="font-sans text-[13px] font-medium">Copy</span>
                </div>
                {activity.map((a) => (
                  <div key={a.text} className="flex items-center gap-2.5 p-0.5 text-[13.5px]">
                    <span className={cn("size-2 rounded-full", a.dot)} />
                    <span className="flex-1 text-ink-3">{a.text}</span>
                    <span className="text-[12.5px] text-subtle">{a.when}</span>
                  </div>
                ))}
              </div>
            </FeatureCard>
            <FeatureCard title="Look like the safe choice" body="Homeowners worry about cowboys. A clear quote with your logo, your terms and when each payment falls due answers that worry before they ask.">
              <div className="flex items-end justify-center gap-3.5 pt-1.5" aria-hidden>
                <div className="flex h-[190px] w-[150px] -rotate-3 flex-col gap-[7px] rounded-lg bg-card p-3.5 shadow-[0_0_0_1px_var(--border),0_14px_28px_-14px_rgb(16_16_15/0.25)]">
                  <div className="flex items-center justify-between">
                    <span className="size-[22px] rounded-[5px] bg-[#2B3A33]" />
                    <span className="font-mono text-[8px] text-subtle">Q-1042</span>
                  </div>
                  <div className="mt-1.5 h-1.5 w-4/5 rounded-[3px] bg-ink" />
                  <div className="h-1 w-[55%] rounded-[2px] bg-pebble" />
                  <div className="my-1.5 h-px bg-hairline" />
                  <div className="h-1 rounded-[2px] bg-hairline" />
                  <div className="h-1 rounded-[2px] bg-hairline" />
                  <div className="h-1 w-[70%] rounded-[2px] bg-hairline" />
                  <div className="mt-auto flex items-center justify-between">
                    <span className="h-1 w-[30%] rounded-[2px] bg-pebble" />
                    <span className="text-[10px] font-semibold">£34,851</span>
                  </div>
                </div>
                <div className="flex h-[190px] w-[150px] translate-y-[-8px] rotate-2 flex-col gap-[7px] rounded-lg bg-card p-3.5 shadow-[0_0_0_1px_var(--border),0_14px_28px_-14px_rgb(16_16_15/0.25)]">
                  <div className="text-[9px] font-semibold">Payment schedule</div>
                  {pdfPlan.map(([l, a]) => (
                    <div key={l} className="flex justify-between border-b border-line py-[3px] text-[8.5px] text-ink-2">
                      <span>{l}</span>
                      <span>{a}</span>
                    </div>
                  ))}
                  <div className="mt-auto rounded bg-brand-soft p-1.5 text-[8px] leading-[1.4] text-brand-deep">
                    Note: worktop is a provisional sum until slab is chosen.
                  </div>
                </div>
              </div>
            </FeatureCard>
            <div className="md:col-span-2">
              <FeatureCard title="Draw the room, and the measuring's done" body="Sketch the layout to scale and the floor, wall and ceiling sizes go straight onto the quote. No second visit because you can't read your own numbers. Attach the plan, and your client can see what they're paying for.">
                <PlanToQuote />
              </FeatureCard>
            </div>
            <div className="md:col-span-2">
              <FeatureCard title="Everything you supply, on one link" body="Share your floors, taps, doors or whole kitchens on a page in your own colours. People look through it on their phone, save a basket and give you the code. Type it in and what they picked goes onto the quote, so nobody's scrolling back through messages for the right tap.">
                <Screenshot screen="products" chrome={false} baseHeight={760} className="rounded-xl shadow-ring" />
              </FeatureCard>
            </div>
            <div className="md:col-span-2">
              <FeatureCard title="The contract's written. You just check it" body="The client, the work, the price and the payments come straight from the quote they accepted. Change what you like, sign it, and they sign on their phone. We're not solicitors and it isn't legal advice, so have your version checked once, then use it on every job.">
                <Screenshot screen="contracts" chrome={false} baseHeight={620} className="rounded-xl shadow-ring" />
              </FeatureCard>
            </div>
          </div>
        </Container>
      </section>

      {/* 02 Take a look around */}
      <section className="px-6 pt-32">
        <Container>
          <div className="flex flex-wrap items-end justify-between gap-6">
            <div className="flex max-w-[620px] flex-col gap-4">
              <Eyebrow>02 · See it</Eyebrow>
              <H2 className="text-[clamp(32px,4vw,48px)] leading-[1.05]">One version of the job, not six WhatsApp groups.</H2>
            </div>
            <ArrowLink href={siteLinks.startFree} icon={ArrowUpRight}>
              Try it with example data
            </ArrowLink>
          </div>
          <ProductTour />
        </Container>
      </section>

      {/* 03 After the yes */}
      <section className="mt-32 bg-night px-6 py-28 text-night-ink">
        <Container>
          <div className="grid grid-cols-[repeat(auto-fit,minmax(min(100%,420px),1fr))] items-center gap-14">
            <div className="flex flex-col gap-[18px]">
              <Eyebrow>03 · Getting paid for extras</Eyebrow>
              <H2 className="text-[clamp(32px,4vw,48px)] leading-[1.05] text-white">&ldquo;I never agreed to that.&rdquo;</H2>
              <p className="max-w-[520px] text-[17px] leading-[1.6] text-night-text">
                You did the work. They forgot the conversation. So you knock it off the bill to keep the peace, and the margin goes with it. Price the change while you&apos;re standing in the room, and don&apos;t start until they&apos;ve signed. When the final bill lands, there&apos;s nothing to argue about.
              </p>
              <ol className="mt-2.5 flex flex-col gap-3">
                {variationFlow.map((t, i) => (
                  <li key={t} className="flex items-center gap-3.5">
                    <span className="flex size-7 items-center justify-center rounded-lg bg-night-well font-mono text-xs text-night-text shadow-[inset_0_0_0_1px_#2E2E2B]">{i + 1}</span>
                    <span className="text-[15.5px] text-night-ink">{t}</span>
                  </li>
                ))}
              </ol>
            </div>
            <div className="relative flex min-h-[560px] items-center justify-center">
              <div aria-hidden className="absolute inset-x-0 inset-y-10 rounded-3xl bg-[radial-gradient(ellipse_at_50%_40%,#2A2A27,#111110_70%)]" />
              <div className="relative w-[290px] rounded-[46px] bg-black p-[9px] shadow-[0_0_0_1px_#34342F,0_40px_80px_-30px_rgb(0_0_0/0.8)]">
                <div className="overflow-hidden rounded-[38px]">
                  <Screenshot screen="mobile" chrome={false} baseWidth={390} baseHeight={844} />
                </div>
              </div>
            </div>
          </div>
          <div className="mt-24 mb-16 h-px bg-night-edge" />
          <div className="mb-9 flex flex-wrap items-end justify-between gap-5">
            <h3 className="max-w-[560px] text-[clamp(26px,3vw,36px)] leading-[1.1] font-semibold tracking-[-0.03em] text-white">
              The other places a good job loses money.
            </h3>
            <ArrowLink href={siteLinks.features} className="text-night-ink hover:text-white">
              All features
            </ArrowLink>
          </div>
          <div className="grid grid-cols-[repeat(auto-fit,minmax(min(100%,250px),1fr))] gap-px overflow-hidden rounded-[18px] bg-night-edge shadow-[0_0_0_1px_#262624]">
            {modules.map((m) => (
              <Link
                key={m.name}
                href={m.href}
                className="flex min-h-[170px] flex-col gap-3 bg-night-tile px-6 py-[26px] text-night-ink transition-colors duration-[120ms] hover:bg-night-raised hover:text-night-ink"
              >
                <m.icon className="size-5" strokeWidth={1.5} />
                <div className="mt-auto text-base font-semibold tracking-[-0.01em]">{m.name}</div>
                <div className="text-sm leading-normal text-night-text">{m.desc}</div>
              </Link>
            ))}
          </div>
        </Container>
      </section>

      {/* 04 The paperwork */}
      <section className="px-6 pt-32">
        <Container>
          <div className="mb-10 flex max-w-[720px] flex-col gap-4">
            <Eyebrow>04 · The paperwork</Eyebrow>
            <H2 className="text-[clamp(32px,4vw,48px)] leading-[1.05]">Do the invoice once. Then leave it alone.</H2>
            <p className="text-[17px] leading-[1.6] text-ink-2">
              Typing it into {BOOKS_NAMES} again is an evening you don&apos;t get back. Getting the VAT wrong is worse. Raise it here and both are taken care of.
            </p>
          </div>
          <div className="grid grid-cols-[repeat(auto-fit,minmax(min(100%,420px),1fr))] gap-4">
            <FeatureCard
              title={`Your evenings aren't for typing into ${BOOKS_NAMES}`}
              body={`Every invoice lands in ${BOOKS_NAMES} with the right VAT code and its job. Paid in Builder OS, the payment's there too; matched in your books, it's marked paid here. Nothing typed twice, nothing counted twice.`}
            >
              <BooksFlow />
              <QuickBooksNote className="mt-4 block" />
            </FeatureCard>
            <FeatureCard
              title="Don't have an invoice bounced over VAT"
              body="Tick one box on the client and every quote, variation and invoice uses the VAT reverse charge: the VAT shown but not charged, with HMRC's exact wording. So a main contractor has no reason to send it back and pay you a month later."
            >
              <ReverseChargeInvoice />
            </FeatureCard>
          </div>
          <div className="mt-6">
            <ArrowLink href="/integrations/xero">How Builder OS works with Xero</ArrowLink>
          </div>
        </Container>
      </section>

      {/* Founder note */}
      <section className="px-6 pt-32">
        <div className="mx-auto flex max-w-[780px] flex-col gap-[22px]">
          <Eyebrow>Why this exists</Eyebrow>
          <p className="text-[clamp(22px,2.4vw,28px)] leading-[1.35] font-medium tracking-[-0.02em] text-pretty">
            &ldquo;I co-own a renovation company: 25 employees, around £1.6 million a year. I know what it costs when an extra goes ahead on a handshake, or a quote sits in the van for a week.&rdquo;
          </p>
          <p className="text-base leading-[1.65] text-ink-2">
            My background is software engineering, so I built the system I wanted for a firm like ours. Most tools are made for call-outs and one-day jobs. Renovations run for weeks, change halfway through and get paid in stages. That&apos;s the part Builder OS looks after.
          </p>
          <p className="text-base leading-[1.65] text-ink-2">It&apos;s new, and we&apos;re looking for our first 100 companies. You won&apos;t find a wall of five-star reviews here yet. Try it on one real quote and judge it on that.</p>
          <div className="mt-1.5 flex items-center gap-3.5">
            <Avatar initials={FOUNDER.initials} size={44} className="text-base" />
            <div>
              <div className="font-semibold">{FOUNDER.name}</div>
              <div className="text-sm text-subtle">{FOUNDER.role}</div>
            </div>
          </div>
        </div>
      </section>

      {/* Pricing teaser */}
      <section className="px-6 pt-32">
        <Container>
          <div className="mx-auto mb-11 max-w-[620px] text-center">
            <H2 className="text-[clamp(28px,3.4vw,40px)] leading-[1.1]">Take on another pair of hands. Pay the same.</H2>
            <p className="mt-3.5 text-[16.5px] text-ink-2">One price for the whole company. One extra signed off most months should cover it.</p>
          </div>
          <div className="grid grid-cols-[repeat(auto-fit,minmax(min(100%,300px),1fr))] gap-4">
            {plans.map((p) => (
              <div
                key={p.id}
                className={cn(
                  "flex flex-col gap-[18px] rounded-[18px] p-7",
                  p.featured ? "bg-slab text-white shadow-[0_20px_40px_-20px_rgb(16_16_15/0.45)]" : "bg-card text-ink shadow-ring",
                )}
              >
                <div className="flex items-center justify-between">
                  <span className="text-base font-semibold">{p.name}</span>
                  <span className={cn("rounded-full px-[9px] py-[3px] text-xs font-medium", p.featured ? "bg-white/[0.09] text-night-ink" : "bg-line text-ink-2")}>
                    {p.homeTag}
                  </span>
                </div>
                <div className="flex items-baseline gap-1.5">
                  <span className="text-[44px] font-semibold tracking-[-0.04em]">{p.price}</span>
                  <span className={cn("text-sm", p.featured ? "text-night-text" : "text-ink-2")}>{p.id === "free" ? "forever" : "/ month"}</span>
                </div>
                {p.id !== "free" && <div className={cn("-mt-3 text-[13px]", p.featured ? "text-night-text" : "text-ink-2")}>Or {priceFor(p.id, "year").price} a year, with 2 months free</div>}
                {p.launch && <div className={cn("-mt-3 text-[13px]", p.featured ? "text-night-text" : "text-ink-2")}>{p.launch}</div>}
                <div className={cn("min-h-11 text-[14.5px] leading-[1.55]", p.featured ? "text-night-text" : "text-ink-2")}>{p.homeDesc}</div>
                <Link
                  href={siteLinks.pricing}
                  className={cn(
                    "flex h-[42px] items-center justify-center rounded-[11px] text-[14.5px] font-medium",
                    p.featured ? "bg-white text-night hover:text-night" : "bg-ink text-on-ink hover:text-on-ink",
                  )}
                >
                  {p.homeCta}
                </Link>
              </div>
            ))}
          </div>
        </Container>
      </section>

      <section className="px-6 pt-32 pb-28">
        <DarkCtaBand
          grid
          className="py-[clamp(48px,7vw,88px)]"
          title="There's a quote you still haven't sent."
          body="Do that one in Builder OS. It's free, there's no card, and we'll set up your first quote with you if you'd like a hand."
        />
      </section>
    </>
  );
}
