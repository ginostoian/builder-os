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

const article = blogArticle("variation-order-template-uk");
const img = (file: string) => `/blog/images/${article.slug}/${file}`;
const WORD = "/blog/downloads/variation-order-template-uk.docx";
const PDF = "/blog/downloads/variation-order-template-uk.pdf";

function Downloads() {
  return (
    <div className="my-10 rounded-2xl bg-card p-6 shadow-ring">
      <div className="text-lg font-semibold tracking-[-0.015em] text-ink">Download the variation order template</div>
      <p className="mt-1.5 text-[15px] leading-normal text-ink-2">One A4 page, free, no email needed. Add your logo to the Word version, or print the PDF and keep a few in the van.</p>
      <div className="mt-4 flex flex-wrap gap-3 text-[15px] font-medium">
        <a href={WORD} download className="rounded-[10px] bg-ink px-4 py-2 text-on-ink hover:text-on-ink">
          Word (.docx)
        </a>
        <a href={PDF} download className="rounded-[10px] bg-card px-4 py-2 text-ink shadow-ring-input hover:bg-hover hover:text-ink">
          PDF
        </a>
      </div>
    </div>
  );
}

export default function VariationOrderTemplateUk() {
  return (
    <>
      <AnswerCapsule>
        A variation order is a written record of a change to an agreed building job. It says what’s changing, what it costs, how many days it adds and who approved it. The
        client should sign it before the work starts. A good variation order template fits on one page and covers nine things, from the job reference to the signature.
      </AnswerCapsule>

      <Downloads />

      <TakeawayList
        title="Key takeaways"
        items={[
          "Price it, get a yes, then do the work. Most arguments about extras start when that order gets swapped.",
          "Always show the new contract total and the new finish date, not only the price of the extra.",
          "Price a variation the way you priced the job: true labour cost, overheads and profit, not materials plus a bit.",
          "A verbal agreement can count, but you’ll be the one trying to prove what was said and what it cost.",
          "Invoice each variation with the next stage payment. Extras saved up for the final bill are the ones that get disputed.",
        ]}
      />

      <TocGrid items={article.toc} />

      <h2 id="what-is-a-variation-order" className={styles.h2}>
        What is a variation order?
      </h2>
      <p className={styles.lead}>
        A variation order is a document that changes a building contract after it’s been agreed. It can add work, remove work, swap a material or move a date. Once both sides
        approve it, it becomes part of the deal, and your original quote no longer tells the whole story.
      </p>
      <p className={styles.p}>
        You’ll hear it called a variation, a VO, a contract variation or an extra. American software calls it a change order. On a commercial job the contract sets out who can
        give an instruction and how it gets valued. On a house extension it’s usually a client in the kitchen doorway asking, “While you’re here, could we…?”
      </p>
      <p className={styles.p}>Four things tend to cause them:</p>
      <DataTable
        head={["Cause", "Example", "Who normally pays"]}
        rows={[
          ["Client changes their mind", "Moves a doorway after first fix", "The client"],
          ["Something hidden turns up", "Rotten joists under the old floor", "The client, if your quote says what you assumed"],
          ["Drawings or rules change", "Building control asks for deeper foundations", "Depends what your quote allowed for"],
          ["You missed it", "You forgot to price the making good", "You. This isn’t a variation"],
        ]}
      />
      <p className={styles.p}>
        That last row matters. Clients put up with extras when they can see something has changed. They stop trusting you the first time a variation covers something they
        reasonably thought was in the price. If you made the mistake, own it and keep the goodwill for the next real one.
      </p>

      <h2 id="what-to-include" className={styles.h2}>
        What to include in a variation order template
      </h2>
      <p className={styles.lead}>
        Include nine things: a reference, who asked and when, the work added, the work removed, the price with VAT, the extra time, the new contract total, when it’s paid, and
        a signature with a date. Leave any of them out and you’ve left something open to argue about.
      </p>
      <Figure
        src={img("variation-order-template-what-to-include.png")}
        height={850}
        alt="The nine things every variation order needs: reference, who asked and when, what changes, what comes out, price, time, new contract total, when it’s paid, and signature and date."
      />
      <p className={styles.p}>Three of these get skipped more than the rest.</p>
      <h3 id="work-removed" className={styles.h3}>
        The work that comes out
      </h3>
      <p className={styles.p}>
        If a client swaps the laminate worktop in your quote for stone, the laminate comes off as the stone goes on. Show both. “Stone worktop £3,200, less laminate allowance
        £640, extra £2,560” is easy to agree to. A bare £2,560 invites a phone call.
      </p>
      <h3 id="extra-time" className={styles.h3}>
        The extra time
      </h3>
      <p className={styles.p}>
        Write down the working days and the new finish date, even when the answer is none. If a variation says nothing about time, you’ve agreed the money and left yourself
        with the original deadline. That hurts when the client has already booked their carpets.
      </p>
      <h3 id="running-total" className={styles.h3}>
        The new contract total
      </h3>
      <p className={styles.p}>
        Six variations at £400 feel like nothing one by one. Together they’re £2,400 the client didn’t plan for. Put the running total on every form and there’s no shock at the
        end, because they watched it move.
      </p>

      <h2 id="example" className={styles.h2}>
        Variation order example: moving a doorway
      </h2>
      <p className={styles.lead}>
        Here’s a filled-in example. The client asks you to move an internal doorway 600mm after first fix. It’s two days’ work. The direct cost is £933, but once overheads,
        profit and VAT are in, the right price to the client is £1,492.80.
      </p>
      <Figure
        src={img("variation-order-example-price-uk.png")}
        height={1013}
        alt="Worked example of pricing a variation order for moving a doorway: labour £548, materials £185, electrician £160, waste £40, direct cost £933, overheads £186.60, profit £124.40, price before VAT £1,244, VAT £248.80, total £1,492.80, plus two working days on the finish date."
        caption="Example figures. Use your own day costs, overheads and profit."
      />
      <DataTable
        caption="How the same example reads on the form"
        head={["Field", "What you write"]}
        rows={[
          ["Reference", "Variation 03 to quote Q-1058, 14 Example Road"],
          ["Requested by", "The client, on site, Tuesday 3 March, confirmed by text the same day"],
          ["Work added", "Move utility room doorway 600mm left. New lining, make good both sides, move one light switch"],
          ["Work removed", "None. The original door and handles are reused"],
          ["Price", "£1,244.00 + £248.80 VAT = £1,492.80"],
          ["Time", "2 working days. Finish date moves from Friday 24 April to Tuesday 28 April"],
          ["Contract total", "Was £42,000.00, now £43,492.80 including VAT"],
          ["Payment", "Added to the next stage invoice"],
        ]}
      />
      <p className={styles.p}>
        Look at the description. “Alter doorway” would have been quicker to write. But it doesn’t say which doorway, who paints it, or whether the switch is included. Write it so
        that someone who’s never been in the house could tell whether you’d finished.
      </p>

      <h2 id="how-to-price" className={styles.h2}>
        How to price a variation without losing money
      </h2>
      <p className={styles.lead}>
        Price a variation with the same method as the main quote: true labour cost, materials, subcontractors and waste, then overheads, then profit. In the example above,
        charging only the £933 direct cost would have meant doing two days’ work for nothing.
      </p>
      <p className={styles.p}>
        Extras usually cost more to do than the same work in the original quote. You’re breaking the flow of the job, making another trip to the merchant and sometimes undoing
        finished work. These are the costs builders forget:
      </p>
      <DataTable
        head={["Easy to forget", "Why it’s real"]}
        rows={[
          ["Undoing finished work", "Taking out a stud wall you’ve just boarded takes time too"],
          ["A return visit", "Your electrician may charge a minimum half day for one socket"],
          ["Restocking", "Merchants may charge to take back what you no longer need"],
          ["Your own time", "Measuring, pricing and ordering the change is work"],
          ["The knock-on", "The plasterer you’ve booked for Monday may need moving"],
        ]}
      />
      <p className={styles.p}>
        The day cost matters most. In our example an employee on £200 a day costs £274 for each day they’re on site, once employer National Insurance, pension and holidays are
        counted. We show the full sum in <In href="/blog/how-to-price-building-work">how to price building work</In>. To turn your own costs into a price, use the free{" "}
        <In href="/tools/markup-margin-calculator">markup and margin calculator</In>.
      </p>
      <Callout title="Agree the rate up front.">
        Put your day rate for extra work in the original quote. When a client asks “roughly how much?”, you’re both working from a number they’ve already seen.
      </Callout>

      <MagnetCard guide="get-paid-pack" from={`blog/${article.slug}`} title="Get paid for the extras, and everything else" body="Add a stage payment plan and ready-written messages to your variation form, from the first bill to pausing the work." />

      <h2 id="process" className={styles.h2}>
        The six-step process, from “while you’re here” to paid
      </h2>
      <p className={styles.lead}>
        Spot it, price it, send it, get a yes, do the work, invoice it. The template is only half the job. What protects your profit is doing those steps in that order, every
        time, including for the small ones and the clients you like.
      </p>
      <Figure
        src={img("variation-order-process-builders.png")}
        height={780}
        alt="Six-step variation process for builders: spot it, price it, send it, get a yes, do the work, invoice it with the next stage. Without approval, carry on with the original job and leave the extra alone."
      />
      <p className={styles.p}>
        The awkward moment is step one. The client is excited, your team is standing there, and stopping to do paperwork feels petty. So have a sentence ready:
      </p>
      <blockquote className="my-9 pl-6 text-2xl leading-[1.4] font-medium tracking-[-0.02em] text-ink shadow-[inset_2px_0_0_var(--ink)]">
        “Yes, we can do that. I’ll send you a price tonight so you can decide, and we’ll fit it in once you’ve said yes.”
      </blockquote>
      <p className={styles.p}>
        It says yes. It gives a time. And it makes clear that nothing happens until they approve it. For very small things, set a limit you’re happy to do for free, such as
        anything under half an hour with no materials, and tell the client you’re doing it as a favour. A favour they know about is worth something.
      </p>
      <p className={styles.p}>If the client asks by message, reply with something like this and follow up with the form:</p>
      <div className="mb-6 rounded-2xl bg-surface p-6 text-[16px] leading-[1.6] shadow-ring">
        Hi Sam, to confirm what we discussed today: move the utility doorway 600mm to the left, including making good and moving the light switch. The price is £1,244 + VAT
        (£1,492.80) and it adds 2 working days, so we’d finish on Tuesday 28 April. We won’t start this part until you approve it. If you’re happy, please sign the attached
        variation by Thursday, so it doesn’t hold up the plasterer.
      </div>
      <p className={styles.p}>
        Giving a reply date helps you both. It tells the client when their decision starts to cost money, and it stops a price from March being accepted in June.
      </p>

      <h2 id="verbal-variations" className={styles.h2}>
        Is a verbal variation binding in the UK?
      </h2>
      <p className={styles.lead}>
        It can be. Most contracts don’t have to be in writing, so a spoken agreement to do extra work may count. The trouble is proving it. If you never agreed a price, you may
        only be entitled to a reasonable one, and a court would have to decide what that is.
      </p>
      <p className={styles.p}>
        For consumer work, <Cite href="https://www.legislation.gov.uk/ukpga/2015/15/section/51">section 51 of the Consumer Rights Act 2015</Cite> covers services where no price
        was fixed: the customer must pay a reasonable price “and no more”. That gives you something to stand on. It also means your £1,244 is now up for debate, months later,
        with someone who’s unhappy.
      </p>
      <h3 id="in-writing-clause" className={styles.h3}>
        Check whether your own contract says “in writing only”
      </h3>
      <p className={styles.p}>
        Many building contracts say changes only count if they’re written and signed. In 2018 the Supreme Court confirmed that this kind of clause can work, in{" "}
        <Cite href="https://caselaw.nationalarchives.gov.uk/uksc/2018/24">Rock Advertising v MWB</Cite>. Builders tend to read that as protection from the client. It cuts both
        ways. If your terms say “written variations only” and you do £3,000 of extras on a nod, you may be the one your own clause catches.
      </p>
      <p className={styles.p}>
        The Federation of Master Builders gives its members the same advice in plainer words: its guide to{" "}
        <Cite href="https://www.fmb.org.uk/resource/how-to-get-paid-as-a-builder-dealing-with-late-and-non-paying-clients.html">getting paid as a builder</Cite> says to get
        written approval of the price for every variation. This is general information about England and Wales, not legal advice. Contract law differs in Scotland, so for a real dispute speak
        to a solicitor.
      </p>

      <h2 id="client-refuses" className={styles.h2}>
        What if the client won’t sign or pay for a variation?
      </h2>
      <p className={styles.lead}>
        If they haven’t approved it, don’t do it. Carry on with the original job. If you’ve already done the work, gather your evidence, send the variation now with the dates
        and photos, and keep it separate from the stage payments they aren’t disputing.
      </p>
      <p className={styles.p}>Which situation you’re in changes what you do next:</p>
      <DataTable
        head={["Situation", "What to do"]}
        rows={[
          ["They say it should be included", "Show them the line in the quote, or the assumption that covers it. If it isn’t there, consider splitting the cost and fix your quote wording"],
          ["They think it’s too expensive", "Offer a cheaper way to do it or leave it out. Don’t discount without taking something out"],
          ["They’re not replying", "Say what you’ll do next: “Without a decision by Thursday we’ll build it as drawn”"],
          ["The work is done and there’s no paperwork", "Send a written summary with messages, photos, dates and receipts. Ask them to confirm it"],
          ["It’s a safety problem", "Make it safe first, photograph it, and message them the same day with what you found"],
        ]}
      />
      <p className={styles.p}>
        Keep the undisputed money moving. If you roll a £600 argument into a £9,000 stage invoice, you’ve given the client a
        reason to sit on £9,600. If it does reach the stage of formal letters and it’s a business that owes you, our{" "}
        <In href="/tools/late-payment-interest-calculator">late payment interest calculator</In> shows what you can add. Homeowners aren’t covered by those rules.
      </p>

      <ProfitCheckCard from={`blog/${article.slug}`} title="What are unbilled extras costing you?" />

      <h2 id="fewer-variations" className={styles.h2}>
        How to cut down on variations before you start
      </h2>
      <p className={styles.lead}>
        You can’t stop clients changing their minds, but you can stop the arguments. State your assumptions, put allowances in for what isn’t decided, and explain on day one
        how changes will work. Then the first variation isn’t a surprise.
      </p>
      <p className={styles.p}>
        Write assumptions as things that can be checked. “Foundations priced at 1m deep. Any extra depth is charged at £X per metre” settles an argument before it starts. So does
        “Existing joists assumed sound.” If you can’t see it, say so.
      </p>
      <p className={styles.p}>
        Use a <In href="/blog/provisional-sum-vs-pc-sum">PC sum</In> when the client hasn’t chosen an item yet. If the quote allows £1,500 for tiles and they pick £2,100, the £600 is a simple adjustment rather than a dispute.
        We cover how to lay these out in <In href="/blog/how-to-quote-a-kitchen-extension">how to quote a kitchen extension</In>.
      </p>
      <p className={styles.p}>
        Then say it out loud at the first site meeting: “Things will change. When they do, you’ll get a price and a date in writing before we touch anything.” Nobody objects to
        that on day one. In week seven, it sounds like you’re being difficult.
      </p>

      <h2 id="template-or-software" className={styles.h2}>
        When a template stops being enough
      </h2>
      <p className={styles.lead}>
        A Word template works well for one or two jobs at a time. It starts to struggle when several jobs are live, more than one person can agree extras, or nobody’s sure which
        variations were signed, which were invoiced and which got forgotten.
      </p>
      <p className={styles.p}>
        If you stick with the template, keep a simple log for each job: number, description, price, date sent, date signed, date invoiced. Check it before every stage invoice.
        Any row with a signature and no invoice is money you’ve earned and haven’t asked for.
      </p>
      <p className={styles.p}>
        In Builder OS, <In href="/features/variation-orders">variations</In> are priced with photos, sent to the client’s phone and signed there, and the new total carries through to
        the job. It’s on the Essentials plan, which is £49 a month plus VAT for the whole company.
      </p>

      <TakeawayList
        title="Quick takeaways"
        items={[
          "One page, nine fields, signed before the work starts.",
          "Show what comes out as well as what goes in.",
          "Never leave the time box blank, even if it’s zero days.",
          "Keep a disputed extra off the invoice for undisputed work.",
          "Keep a log, and check it before each stage invoice.",
        ]}
      />

      <h2 id="conclusion" className={styles.h2}>
        The bottom line
      </h2>
      <p className={styles.p}>
        Variations aren’t a sign that a job’s gone wrong. They’re normal, and priced properly they’re decent work. They go bad when the price comes after the work, because by then
        the client has what they wanted and you have a conversation to win.
      </p>
      <p className={styles.p}>
        So keep it dull. Same form, same order, every time, for the £90 extra as well as the £4,000 one. Download the template, put your logo on it, and use it on the next “while
        you’re here”. Then get your <In href="/blog/stage-payments-for-building-work">stage payments</In> set up so that each signed variation has an invoice to go on.
      </p>

      <ArticleCta title="Get the next extra signed on their phone" body="Price a variation on site, add photos and get it approved before you start. Try Essentials free for 14 days." label="Start free" />

      <FaqList faqs={article.faqs} />
      <References items={article.references} />
      <AuthorBio author={article.author} />
    </>
  );
}
