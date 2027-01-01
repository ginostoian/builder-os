import { MagnetCard } from "@/components/magnets/magnet-card";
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

const article = blogArticle("how-to-quote-a-kitchen-extension");
const img = (file: string) => `/blog/images/${article.slug}/${file}`;

export default function HowToQuoteAKitchenExtension() {
  return (
    <>
      <AnswerCapsule>
        To quote a kitchen extension, price it in build order: site running costs, groundworks, structure, internal work, then the kitchen. Add contingency, overheads and
        profit, show PC and provisional sums clearly, and attach a payment plan. In our worked example, £47,022 of direct costs becomes a quote of £65,831 plus VAT.
      </AnswerCapsule>

      <TakeawayList
        title="Key takeaways"
        items={[
          "Price in the order you’ll build. Each section can then become a payment stage.",
          "Skips, scaffold, supervision and a temporary kitchen came to £4,552 in our example. They’re the lines people leave out.",
          "A flat 15% on the same job would lose £5,173 once contingency and overheads are paid for.",
          "Write down what isn’t included: building control, drawings, party wall costs and the kitchen units.",
          "Agree the payment stages before the client signs, not after.",
        ]}
      />

      <TocGrid items={article.toc} />

      <h2 id="before-you-price" className={styles.h2}>
        What to find out before you price an extension
      </h2>
      <p className={styles.lead}>
        You can’t price what you haven’t been told. Before you open a quote, get the drawings, find out who’s buying the kitchen, check access, and ask what the client expects to
        spend. An hour here saves you pricing the job twice.
      </p>
      <p className={styles.p}>
        Start with the paperwork. Extensions are covered by <Cite href="https://www.gov.uk/building-regulations-approval">building regulations</Cite>, so ask who’s applying and
        who’s paying. If you’re digging near next door’s foundations or building on the boundary, your client may also have to{" "}
        <Cite href="https://www.gov.uk/party-walls-building-works">tell the neighbours between two months and a year before you start</Cite> in England and Wales. That can move a
        start date more than anything on site.
      </p>
      <p className={styles.p}>
        Then walk the route from the road to the back garden. Can a digger get through? If the answer is a 900mm side gate, your groundworks price just changed. Look for drains,
        trees and the consumer unit, and take photos of all of it.
      </p>

      <MagnetCard guide="first-call-guide" from={`blog/${article.slug}`} title="Is this job worth quoting at all?" body="What to ask on the first call, how to bring up the budget, and a call sheet to print." />

      <h2 id="structure" className={styles.h2}>
        Lay the quote out in the order you’ll build it
      </h2>
      <p className={styles.lead}>
        Group your lines into the sections you’ll work through on site. The client can follow it, you’re less likely to miss something, and each section can become a payment stage
        later without any rework.
      </p>
      <p className={styles.p}>For a rear kitchen extension, five sections cover it:</p>
      <DataTable
        head={["Section", "What goes in it"]}
        rows={[
          ["1. Site running costs", "Scaffold, skips, protection, temporary kitchen, supervision"],
          ["2. Groundworks", "Dig, muck away, foundations, drainage, insulated slab"],
          ["3. Structure and roof", "Walls, steel, flat roof, lantern, doors"],
          ["4. Internal work", "Knock-through, first fix, plaster, electrics, heating"],
          ["5. Kitchen and finishes", "Fitting units, worktops, splashback, decorating"],
        ]}
      />
      <p className={styles.p}>
        Give the client a price for each section and a plain list of what’s in it. Keep your own rates, overheads and profit to yourself.
      </p>

      <h2 id="worked-example" className={styles.h2}>
        A kitchen extension quote, line by line
      </h2>
      <p className={styles.lead}>
        The example is a 22m² single-storey rear extension with a warm flat roof, a lantern and a knock-through to the old kitchen. The client supplies the units and appliances.
        Direct costs come to £47,022, and the quote is £65,831 plus VAT.
      </p>
      <p className={styles.p}>
        The figures are made up to show the method, so use your own rates. The first column is what the work costs you. The second is what goes on the quote, which we’ll explain
        further down.
      </p>
      <DataTable
        caption="Worked example, before VAT. Your costs will be different."
        head={["Line", "Your cost", "On the quote"]}
        rows={[
          [<strong key="n">1. Site running costs</strong>, <strong key="a">£4,552</strong>, <strong key="b">£6,372.80</strong>],
          ["Scaffold", "£950", ""],
          ["Three skips at £320", "£960", ""],
          ["Temporary kitchen, dust screens and floor protection", "£450", ""],
          ["Supervision, 8 days at £274", "£2,192", ""],
          [<strong key="n">2. Groundworks</strong>, <strong key="a">£8,100</strong>, <strong key="b">£11,340.00</strong>],
          ["Excavate foundations and remove spoil", "£2,400", ""],
          ["Concrete foundations", "£1,450", ""],
          ["Blockwork to damp-proof course", "£1,100", ""],
          ["Insulated slab", "£2,250", ""],
          ["Move and connect drainage", "£900", ""],
          [<strong key="n">3. Structure and roof</strong>, <strong key="a">£17,450</strong>, <strong key="b">£24,430.00</strong>],
          ["Cavity walls, brick to match", "£5,900", ""],
          ["Steel beam with propping and padstones", "£2,650", ""],
          ["Warm flat roof, 22m²", "£3,300", ""],
          ["Roof lantern (PC sum, plus fitting)", "£2,400", ""],
          ["Rear doors (PC sum, plus fitting)", "£3,200", ""],
          [<strong key="n">4. Internal work</strong>, <strong key="a">£10,150</strong>, <strong key="b">£14,210.00</strong>],
          ["Knock-through and making good", "£1,350", ""],
          ["First fix carpentry, boarding and skim", "£3,400", ""],
          ["Electrics, 14 points", "£2,100", ""],
          ["Plumbing and underfloor heating", "£3,300", ""],
          [<strong key="n">5. Kitchen and finishes</strong>, <strong key="a">£6,770</strong>, <strong key="b">£9,478.00</strong>],
          ["Fit kitchen units (client supplies)", "£2,200", ""],
          ["Worktops, templated and fitted (provisional sum)", "£2,850", ""],
          ["Tiled splashback", "£420", ""],
          ["Decorating", "£1,300", ""],
          [<strong key="n">Total before VAT</strong>, <strong key="a">£47,022</strong>, <strong key="b">£65,830.80</strong>],
        ]}
      />
      <p className={styles.p}>
        If you’re VAT registered, 20% adds £13,166.16, so the client pays <strong>£78,996.96</strong>. Homeowners think in totals, so show that figure as clearly as the one before
        VAT.
      </p>
      <Figure
        src={img("kitchen-extension-quote-breakdown-example.png")}
        height={777}
        alt="Bar chart of a £65,831 kitchen extension quote before VAT: site running costs £6,373, groundworks £11,340, structure and roof £24,430, internal work £14,210, kitchen and finishes £9,478."
        caption="The example quote by section, before VAT."
      />

      <h2 id="forgotten-costs" className={styles.h2}>
        The costs builders forget on extension quotes
      </h2>
      <p className={styles.lead}>
        It’s rarely the steel or the brickwork that sinks an extension quote. It’s what happens around them: an extra grab lorry, a second skip, making good where new meets old. Go
        through this list before you send anything.
      </p>
      <DataTable
        head={["Often missed", "What to write in the quote"]}
        rows={[
          ["Muck away", "How many loads you’ve allowed, and the price for each extra one"],
          ["Building control fees", "Included, or paid by the client"],
          ["Making good the old house", "Which walls and floors you’ll patch, and which you won’t"],
          ["Temporary kitchen", "What you’ll set up, and for how long"],
          ["Skip permits and parking", "Included, or charged at cost"],
          ["Protection and cleaning", "Dust screens, floor covering and a final clean"],
          ["Your time running the job", "Days of supervision, priced like any other labour"],
        ]}
      />
      <p className={styles.p}>
        Each one is small. Leave out one £320 skip, two days of supervision at £274 and the £450 temporary kitchen, and you’ve given away £1,318 before anything goes wrong.
      </p>

      <h2 id="allowances" className={styles.h2}>
        Be honest about PC and provisional sums
      </h2>
      <p className={styles.lead}>
        If the client hasn’t chosen the worktop, don’t guess and swallow the difference. Put in a clearly labelled allowance, say what it covers, and say when you’ll confirm the
        price.
      </p>
      <p className={styles.p}>
        In the example, the lantern and the doors are PC sums, because you know what’s being fitted but not which one. The worktop is a provisional sum, because the slab, the
        cut-outs and the edges aren’t decided yet. If you’re not sure which to use, we’ve explained the difference in{" "}
        <In href="/blog/provisional-sum-vs-pc-sum">provisional sum vs PC sum</In>, with wording you can copy.
      </p>
      <p className={styles.p}>
        Keep them to the things that really are undecided. A quote where half the money is an allowance isn’t a price. It’s a guess the client will hold you to.
      </p>

      <h2 id="overheads-profit" className={styles.h2}>
        Add contingency, overheads and profit
      </h2>
      <p className={styles.lead}>
        Multiply your direct costs by 1.05 for contingency, then by 1.2 for overheads, then divide by 0.9 to keep a 10% profit margin. That works out at 1.4 times cost, which is
        how £47,022 becomes £65,831.
      </p>
      <p className={styles.p}>
        Those percentages are examples. Yours depend on what it costs to run your company, and <In href="/blog/how-to-price-building-work">how to price building work</In> shows you
        how to find them. The <In href="/tools/markup-margin-calculator">markup vs margin calculator</In> does the last step for you.
      </p>
      <h3 id="flat-markup" className={styles.h3}>
        Why a flat 15% loses money here
      </h3>
      <p className={styles.p}>
        Add 15% to £47,022 and you’d quote £54,075. It looks like £7,053 of profit. But with 5% contingency and 20% overheads, the job costs you £59,248 to deliver. You’d be{" "}
        <strong>£5,173 down</strong>, on a job that ran exactly to plan.
      </p>

      <h2 id="sense-check" className={styles.h2}>
        Check the price per square metre
      </h2>
      <p className={styles.lead}>
        Use price per square metre to check your quote, never to build it. Take the kitchen section out first, because fitting a kitchen has little to do with floor area. Price it from a list of units instead, which our <In href="/features/kitchen-design-software">kitchen design software</In> makes for you.
      </p>
      <p className={styles.p}>
        Without section 5, the example is £56,353 for 22m², or about £2,561 per m². Our <In href="/tools/renovation-cost-calculator">renovation cost calculator</In> gives £45,000 to
        £57,000 for the same extension in a mid-priced area, before VAT. So this one sits near the top of the range. That isn’t wrong, but you should know why: here it’s the
        matching brick, the lantern and the underfloor heating.
      </p>
      <p className={styles.p}>
        If yours comes out far below, look for a missing section before you congratulate yourself.
      </p>

      <h2 id="payment-plan" className={styles.h2}>
        Attach the payment plan to the quote
      </h2>
      <p className={styles.lead}>
        Agree how you’ll get paid before the client signs. Tie each payment to something they can walk outside and look at, so nobody can argue about whether you’ve reached it.
      </p>
      <DataTable
        caption="Example payment plan for the same quote, including VAT, rounded to the nearest pound."
        head={["Stage", "Share", "Amount"]}
        rows={[
          ["Deposit to book the start date", "10%", "£7,900"],
          ["Slab down", "20%", "£15,799"],
          ["Roof on and watertight", "30%", "£23,699"],
          ["First fix done and plastered", "20%", "£15,799"],
          ["Kitchen fitted", "15%", "£11,850"],
          ["Snag list finished", "5%", "£3,950"],
        ]}
      />
      <p className={styles.p}>
        Check the plan against your own spending. If the steel, lantern and doors all have to be paid for before “watertight”, you may want a stage for ordering them. There are
        more examples in our <In href="/blog/stage-payments-for-building-work">guide to stage payments</In>.
      </p>

      <h2 id="send" className={styles.h2}>
        Send it quickly, then follow up
      </h2>
      <p className={styles.lead}>
        Send the quote while the visit is still fresh, say how long the price stands, and agree when you’ll talk about it. Then ring when you said you would.
      </p>
      <p className={styles.p}>
        Put the drawing number and date on it, list what isn’t included, and give a start window rather than a date you can’t keep. When the client asks for something extra halfway
        through, price it and get it approved before you do it. There’s a <In href="/blog/variation-order-template-uk">variation order template</In> for that.
      </p>
      <Callout title="In Builder OS:">
        build the quote in sections from your own saved rates and see your margin before you send it. The client reads and signs it on their phone, you can see when they’ve opened
        it, and each payment stage becomes an invoice. See our <In href="/features/quoting-software">quoting software for builders</In>.
      </Callout>

      <ArticleCta title="Price your next extension in Builder OS" body="Three quotes a month are free, with no card. See your margin before the client sees the price." />

      <FaqList faqs={article.faqs} />
      <References items={article.references} />
      <AuthorBio author={article.author} />
    </>
  );
}
