import { MagnetCard, ProfitCheckCard } from "@/components/magnets/magnet-card";
import { blogArticle } from "@/lib/content/articles";
import {
  AnswerCapsule,
  ArticleCta,
  AuthorBio,
  Callout,
  Cite,
  DataTable,
  FaqList,
  Figure,
  In,
  References,
  TakeawayList,
  TocGrid,
  styles,
} from "@/components/blog/article-kit";

const article = blogArticle("stage-payments-for-building-work");
const img = (file: string) => `/blog/images/${article.slug}/${file}`;

export default function StagePaymentsForBuildingWork() {
  return (
    <>
      <AnswerCapsule>
        Stage payments split the price of a building job into parts, each due when a piece of work is finished. A common plan for a UK extension is a 10% deposit, five payments
        at visible milestones such as foundations and weathertight, and a final 5% once snags are done. Set the stages to follow your costs, not the calendar.
      </AnswerCapsule>

      <TakeawayList
        title="Key takeaways"
        items={[
          "In our example £60,000 job, a seven-stage plan ties up £14,000 of your own money. Leaving half until the end ties up £32,000, for the same profit.",
          "Tie every stage to something you and the client can both see. “Halfway through” isn’t a stage.",
          "Around 10% is a common deposit on larger jobs. If you ask for a lot more, expect to explain why.",
          "The Construction Act’s right to stage payments doesn’t cover someone having work done on their own home. Your contract has to say it.",
          "Keep the final payment small, and define exactly what triggers it.",
        ]}
      />

      <TocGrid items={article.toc} />

      <h2 id="what-are-stage-payments" className={styles.h2}>
        What are stage payments in building work?
      </h2>
      <p className={styles.lead}>
        Stage payments are agreed amounts the client pays as each part of the job is completed. They replace one large bill at the end. You get paid for work you’ve done, and the
        client only pays for work they can see, so neither side is badly exposed if something goes wrong.
      </p>
      <p className={styles.p}>
        Most advice on this topic is written for homeowners, and it’s mostly about not getting ripped off. Fair enough. But the builder carries risk too: you buy the steel, pay
        your team every week and settle with subcontractors, often well before the client’s money arrives. This guide looks at it from your side, using a plan a careful client will still
        be happy to sign.
      </p>
      <p className={styles.p}>You’ll come across three ways to split the money:</p>
      <DataTable
        head={["Method", "How it works", "Best for"]}
        rows={[
          ["Milestone stages", "A fixed amount when each named stage is finished", "Extensions, lofts, kitchens, whole-house jobs"],
          ["Regular valuations", "You bill for the work done every two weeks or month", "Longer or less predictable jobs"],
          ["Deposit and balance", "Part up front, the rest when done", "Jobs under about two weeks"],
        ]}
      />

      <h2 id="example-schedule" className={styles.h2}>
        A stage payment schedule for a £60,000 extension
      </h2>
      <p className={styles.lead}>
        For a £60,000 extension over 12 weeks, seven payments work well: 10% deposit, 15% at foundations, 20% at wall plate, 25% when weathertight, 15% after first fix and
        plaster, 10% after second fix and 5% on completion. By the time it’s weathertight, 70% has been billed.
      </p>
      <Figure
        src={img("stage-payments-schedule-extension-uk.png")}
        height={944}
        alt="Example stage payment schedule for a £60,000 extension before VAT: deposit 10% £6,000, foundations 15% £9,000, wall plate 20% £12,000, weathertight 25% £15,000, first fix and plaster 15% £9,000, second fix 10% £6,000, completion 5% £3,000."
        caption="An example, not a legal standard. All figures before VAT."
      />
      <p className={styles.p}>
        The big payments sit in the middle because that’s where the money goes: groundworks, blockwork, steel, roof, glazing. If your job has a £14,000 set of doors on a six-week
        lead time, move the schedule to match. Add a stage called “doors ordered”, and send the client the order confirmation with the invoice.
      </p>
      <p className={styles.p}>Different jobs need different shapes. These are starting points to adjust, not rules:</p>
      <DataTable
        caption="Example payment schedules by type of job"
        head={["Job", "Example stages"]}
        rows={[
          ["Bathroom, 2 weeks", "25% to book and order the suite, 50% when tiling starts, 25% on completion"],
          ["Kitchen, 3–4 weeks", "20% to book, 30% at first fix, 40% when units are in, 10% on completion"],
          ["Loft conversion, 8 weeks", "10% to book, 25% steels and floor in, 30% weathertight, 25% plastered, 10% on completion"],
          ["Extension, 12 weeks", "10%, 15%, 20%, 25%, 15%, 10%, 5% as above"],
          ["Whole-house refurb", "10% to book, then a valuation every two weeks for work done"],
        ]}
      />
      <p className={styles.p}>
        Small jobs have a larger share up front because materials make up more of the price and you buy them before you start. Explain that to the client in one sentence and
        they’ll usually see the sense in it.
      </p>

      <h2 id="cash-flow" className={styles.h2}>
        How your payment plan changes your cash flow
      </h2>
      <p className={styles.lead}>
        The payment plan decides how much of your own money is stuck in a job. We ran the same £60,000 extension three ways. Every version makes £6,000 profit. But the lowest
        point in the bank goes from £14,000 down to £32,000 down, purely because of when the client pays.
      </p>
      <Figure
        src={img("stage-payments-cash-flow-comparison.png")}
        height={1093}
        alt="Three line charts of a builder’s bank balance on the same £60,000 job over 12 weeks. Seven stages: lowest point minus £14,000. Four equal payments with no deposit: lowest point minus £23,000. 10% deposit, 40% halfway and 50% on completion: lowest point minus £32,000. All finish £6,000 in profit."
        caption="Our own simplified model, before VAT: £54,000 of costs spread over 12 weeks and paid as they arise, with clients paying 7 days after each invoice."
      />
      <p className={styles.p}>Now change one thing. Give the client 14 days to pay instead of 7:</p>
      <DataTable
        caption="Lowest bank balance on the same £60,000 job"
        head={["Payment plan", "7-day terms", "14-day terms", "Cost of the extra week"]}
        rows={[
          ["Seven stages", "−£14,000", "−£19,000", "£5,000"],
          ["Four equal payments", "−£23,000", "−£29,000", "£6,000"],
          ["10%, 40%, 50%", "−£32,000", "−£36,000", "£4,000"],
        ]}
      />
      <p className={styles.p}>
        One extra week costs you £4,000 to £6,000 of working cash on one job. Run three jobs at once and that’s the van, the wages or the VAT bill. So “14 days or 7?” isn’t small
        print. The FMB suggests{" "}
        <Cite href="https://www.fmb.org.uk/resource/why-builders-run-into-cashflow-trouble-and-how-to-avoid-it.html">invoicing every fortnight rather than monthly</Cite> and
        keeping terms to seven or 14 days for the same reason.
      </p>
      <p className={styles.p}>
        Late payment makes the hole deeper. In the State of Trade Survey for the second half of 2025, from the FMB and the Chartered Institute of Building,{" "}
        <Cite href="https://newsblogs.ihbc.org.uk/?p=46254">57% of firms said invoices were paid within agreed terms</Cite>. Another 29% said it varied and 13% reported
        frequent late payment. If your plan only works when everyone pays on the day, it doesn’t work.
      </p>
      <Callout title="Try this on your next quote.">
        List what you’ll spend each week, then mark when each payment would land. If the running total drops below what you can comfortably cover, move a stage earlier or split
        it in two before you send the quote.
      </Callout>

      <MagnetCard guide="get-paid-pack" from={`blog/${article.slug}`} title="Get the payment plan, ready to fill in" body="A stage payment plan in Word and PDF, a form for extras, and the messages to send when a payment is late." />

      <h2 id="deposit" className={styles.h2}>
        How much deposit should a builder ask for?
      </h2>
      <p className={styles.lead}>
        Around 10% is a common guide for larger jobs, and the Federation of Master Builders (FMB) tells homeowners that a small deposit is common. Ask for more when you have to buy made-to-order items early, and
        show what it’s for. A big deposit with no reason is one of the first warning signs clients are told to look for.
      </p>
      <p className={styles.p}>
        The FMB’s guide to{" "}
        <Cite href="https://www.fmb.org.uk/find-a-builder/ultimate-guides-to-home-renovation/how-to-choose-a-builder.html">choosing a trusted builder</Cite> says a small deposit is
        common on larger projects, particularly where materials need buying in advance. Your client may well have read it. If you need 25% because the kitchen has to be paid for
        in full, split it in two: “10% to book your start date” and “kitchen order, £8,400, payable when we place it”. It’s the same money and much easier to agree to.
      </p>
      <h3 id="cooling-off" className={styles.h3}>
        Watch the 14-day cancellation period
      </h3>
      <p className={styles.p}>
        When a homeowner signs at home, or without ever meeting you, they may have 14 days to cancel. It depends how the contract was made, so the cautious choice is to give them the notice every time. If they want you to start sooner, get that request in writing. Under{" "}
        <Cite href="https://www.legislation.gov.uk/uksi/2013/3134/regulation/36">regulation 36 of the Consumer Contracts Regulations</Cite>, a client who asked you to start
        and then cancels pays for what you’ve done so far. If you skipped the paperwork, they may owe nothing for it. So don’t spend the deposit on special orders until the 14
        days are up or you have that request.
      </p>

      <h2 id="triggers" className={styles.h2}>
        How to word each stage so it can’t be argued with
      </h2>
      <p className={styles.lead}>
        Name a finished thing, not a date or a feeling. “Roof covering on, windows and external doors fitted” can be checked by walking outside. “Halfway through” can’t.
        If two reasonable people could disagree about whether a stage has been reached, rewrite it.
      </p>
      <Figure
        src={img("stage-payment-triggers-good-vs-vague.png")}
        height={744}
        alt="Vague and clear stage payment triggers compared. Instead of start of week 4, foundations poured and inspection passed. Instead of halfway through, roof on, windows and doors fitted. Instead of when the electrics are done, first fix complete before plastering. Instead of on completion, snag list signed off. Instead of when the client is happy, listed items finished with photos."
      />
      <p className={styles.p}>
        Be careful about stages that rely on someone else. If your weathertight payment needs the bifold doors and the supplier is three weeks late, you’ve finished your work and
        can’t bill it. Add a line to cover it: “If an item supplied by others is delayed, the stage is due less the value of that item.”
      </p>
      <p className={styles.p}>
        Avoid tying your final payment to a certificate you don’t control, for the same reason. Building control can take time to issue paperwork after passing the work. Tie the
        payment to the final inspection being passed, then send the certificate when it arrives.
      </p>
      <p className={styles.p}>Here’s wording you can adapt for your quote:</p>
      <div className="mb-6 rounded-2xl bg-surface p-6 text-[16px] leading-[1.6] shadow-ring">
        <strong>Payment.</strong> The price is payable in the stages shown. We’ll invoice each stage when it’s complete and send photos with the invoice. Payment is due within 7
        days. If a payment is more than 7 days late, we may pause work after giving you 7 days’ written notice, and the finish date will move by the length of the pause. Agreed
        variations are added to the next stage invoice.
      </div>
      <p className={styles.p}>Ask a solicitor to check your standard terms once. It’s a small cost, and you’ll use them on every job.</p>

      <h2 id="legal-position" className={styles.h2}>
        Do you have a legal right to stage payments?
      </h2>
      <p className={styles.lead}>
        For business clients, usually yes on jobs of 45 days or more. For a homeowner having work done on their own home, no: the Construction Act doesn’t apply to them. Your right to be paid
        in stages, or to stop work if you aren’t, comes only from what your contract says.
      </p>
      <p className={styles.p}>
        This catches people out, because the Act sounds as if it covers every job.{" "}
        <Cite href="https://www.legislation.gov.uk/ukpga/1996/53/section/109">Section 109</Cite> of the Housing Grants, Construction and Regeneration Act 1996 gives a right to
        payment by instalments. But <Cite href="https://www.legislation.gov.uk/ukpga/1996/53/section/106">section 106</Cite> takes out contracts with a “residential occupier”,
        meaning work mainly on a home that the client lives in or plans to live in.
      </p>
      <DataTable
        head={["Your client", "Right to stage payments", "Right to pause for non-payment"]}
        rows={[
          ["Homeowner, own home", "Only if your contract says so", "Only if your contract says so"],
          ["Landlord or developer", "Yes, if the job is 45 days or more", "Yes, after at least 7 days’ written notice"],
          ["Main contractor", "Yes, if the job is 45 days or more", "Yes, after at least 7 days’ written notice"],
        ]}
      />
      <p className={styles.p}>
        The right to pause comes from{" "}
        <Cite href="https://www.legislation.gov.uk/ukpga/1996/53/section/112">section 112</Cite> of the same Act. For homeowners you need to write it in. The FMB’s{" "}
        <Cite href="https://www.fmb.org.uk/static/12434329-de16-450f-b784c0f413b4fe08/0bcc0652-424b-494b-be1544f5696c92a1/Building-contract-for-domestic-work-England-and-Wales.pdf">
          domestic building contract
        </Cite>{" "}
        does exactly that, letting the builder suspend work seven days after a written demand goes unpaid. This is a summary for England, Wales and Scotland, not legal advice.
      </p>

      <h2 id="vat-retention" className={styles.h2}>
        VAT, retention and the final payment
      </h2>
      <p className={styles.lead}>
        If you’re VAT registered, each stage usually has its own VAT date: when you’re paid or when you issue the VAT invoice, whichever comes first. Deposits count too. Set
        that VAT aside as each payment lands, because it was never yours to spend.
      </p>
      <p className={styles.p}>
        HMRC sets out the rule for{" "}
        <Cite href="https://www.gov.uk/hmrc-internal-manuals/vat-time-of-supply/vattos9110">construction contracts with periodic payments</Cite>. The trap is billing early.
        Raise a £15,000 + VAT invoice on the last day of your VAT quarter, and £3,000 could be due to HMRC before the client has paid you a penny. If that keeps happening, ask your
        accountant whether the Cash Accounting Scheme would suit you.
      </p>
      <h3 id="retention" className={styles.h3}>
        Should homeowners hold a retention?
      </h3>
      <p className={styles.p}>
        Some clients will ask to keep back 2.5% to 5% for a few months after you finish. You can agree to it, but a small final stage tied to the snag list often does the same job.
        What you want to avoid is both: 5% held for snags and another 5% held for six months is £6,000 on this job, which is all your profit. If you do agree a
        retention, write down the amount and the release date. Our <In href="/tools/retention-calculator">retention calculator</In> works out both halves.
      </p>
      <h3 id="last-five-percent" className={styles.h3}>
        Collecting the last 5%
      </h3>
      <p className={styles.p}>
        The final payment is the hardest to collect, because you’ve got nothing left to do. Walk round with the client before you leave, write one list, and agree that the payment
        is due when that list is done. New items after that go under your guarantee. A list with an end is what turns “we’re nearly there” into a paid invoice.
      </p>

      <h2 id="late-stage" className={styles.h2}>
        What to do when a stage payment is late
      </h2>
      <p className={styles.lead}>
        Act on the first day it’s late. Send a friendly reminder, call two days later, then give written notice that work will pause if your contract allows it. The longer you
        carry on working, the more the client owes and the less say you have.
      </p>
      <DataTable
        head={["When", "What to do"]}
        rows={[
          ["Invoice day", "Send it the day the stage is finished, with photos"],
          ["Due date", "A short reminder: “Stage 3 is due today. Here are the bank details again”"],
          ["2 days late", "Phone. Ask whether there’s a problem with the work or the money"],
          ["7 days late", "Written notice that work will pause on a named date, if your contract allows it"],
          ["After the notice", "Pause, make the site safe, and confirm the finish date is moving"],
        ]}
      />
      <p className={styles.p}>
        The phone call matters most. If they’re worried about the work, you want to know in week five. And be careful with interest: the statutory late payment rate{" "}
        <Cite href="https://www.gov.uk/late-commercial-payments-interest-debt-recovery/charging-interest-commercial-debt">applies between businesses</Cite>, not to homeowners.
        For business clients, the <In href="/tools/late-payment-interest-calculator">late payment interest calculator</In> gives you the figure.
      </p>
      <p className={styles.p}>
        In Builder OS you attach the <In href="/features/invoicing-and-stage-payments">payment plan</In> to the quote, so the client agrees to both with one signature. Each stage becomes an invoice,
        with automatic reminders if it runs late. That’s on the Essentials plan, at £49 a month plus VAT per company.
      </p>

      <TakeawayList
        title="Quick takeaways"
        items={[
          "Put the payment plan in the quote, not in a later email.",
          "Match the stages to when you spend money.",
          "Bill on the day a stage is finished, with photos.",
          "Seven-day terms are worth thousands in working cash.",
          "For homeowners, write in your right to pause. The law won’t add it for you.",
        ]}
      />

      <ProfitCheckCard from={`blog/${article.slug}`} />

      <h2 id="conclusion" className={styles.h2}>
        The bottom line
      </h2>
      <p className={styles.p}>
        A payment schedule looks like admin. It’s really a decision about who funds the job. Leave half the money until the end and it’s you, for up to £32,000 on a £60,000
        extension. Split it into clear stages and that more than halves, for the same work and the same profit.
      </p>
      <p className={styles.p}>
        Before you send your next quote, write down what you’ll spend each week and set the stages to follow it. Give every stage a trigger you could photograph. Use seven-day terms, a
        modest deposit and a small final payment with a clear end. And when the client asks for something extra, put it through as a{" "}
        <In href="/blog/variation-order-template-uk">signed variation</In> on the next stage, not as a surprise at the end.
      </p>

      <ArticleCta title="Put the payment plan in your next quote" body="The client signs the price and the stages together, and each stage turns into an invoice. Try Essentials free for 14 days." label="Start free" />

      <FaqList faqs={article.faqs} />
      <References items={article.references} />
      <AuthorBio author={article.author} />
    </>
  );
}
