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

const article = blogArticle("provisional-sum-vs-pc-sum");
const img = (file: string) => `/blog/images/${article.slug}/${file}`;

export default function ProvisionalSumVsPcSum() {
  return (
    <>
      <AnswerCapsule>
        A PC sum (prime cost sum) is an allowance for an item you know you’ll need but the client hasn’t chosen, such as tiles. It covers supply only. A provisional sum is an
        allowance for work you can’t price yet, such as groundworks, and covers labour and materials. Both are swapped for the real cost later.
      </AnswerCapsule>

      <TakeawayList
        title="Key takeaways"
        items={[
          "Use a PC sum when the choice is missing, and a provisional sum when the scope is missing.",
          "Say what each allowance includes. Most disputes are about delivery, fitting, waste and VAT, not the item itself.",
          "Agree your percentage for overheads and profit in the quote, before anyone picks a tile.",
          "In our example, a £4,000 groundworks allowance becomes £5,218.67 before VAT once overheads and profit are counted.",
          "A quote with £21,000 of allowances can look £4,000 cheaper and still finish dearer.",
        ]}
      />

      <TocGrid items={article.toc} />

      <h2 id="difference" className={styles.h2}>
        What’s the difference between a provisional sum and a PC sum?
      </h2>
      <p className={styles.lead}>
        Ask yourself what’s missing. If you know the work and only the product is undecided, it’s a PC sum. If you don’t know how much work there is, it’s a provisional sum.
        One waits for the client to choose. The other waits for you to find out.
      </p>
      <Figure
        src={img("provisional-sum-vs-pc-sum-comparison.png")}
        height={849}
        alt="Provisional sum compared with PC sum. A PC sum covers the supply of an item the client hasn’t chosen, such as tiles, taps or a kitchen, with fitting priced in the quote. A provisional sum covers labour and materials for work that can’t be measured yet, such as foundations, drains or hidden repairs."
      />
      <p className={styles.p}>
        In the industry’s own definition, a prime cost sum is <Cite href="https://www.designingbuildings.co.uk/wiki/Prime_cost_sum">a supply-only rate for materials or goods</Cite>{" "}
        where the exact quality isn’t known. It leaves out fixing, sundries, overheads and profit. On big contracts the term also covers suppliers the client has picked. On a
        house extension it nearly always means the things people choose in showrooms.
      </p>
      <p className={styles.p}>
        A provisional sum is looser. In a 2006 Court of Appeal case, Lord Justice May described it as{" "}
        <Cite href="https://www.designingbuildings.co.uk/wiki/Provisional_sum">usually a round figure guess</Cite>, put in the contract price although “the parties do not expect
        the initial round figure to be paid without adjustment”. He added that the exact meaning depends on the contract. That’s the bit to remember. The words alone don’t
        protect you. What you write next to them does.
      </p>
      <DataTable
        head={["", "PC sum", "Provisional sum"]}
        rows={[
          ["What’s missing", "The client’s choice", "The amount or type of work"],
          ["Usually covers", "Supply of the item only", "Labour, materials and plant"],
          ["Fitting", "Priced separately in your quote", "Part of the allowance"],
          ["Settled by", "The supplier’s invoice", "Measuring the work or keeping time and material records"],
          ["Typical example", "£36 per m² for wall tiles", "£4,000 for deeper foundations"],
        ]}
      />

      <h2 id="which-to-use" className={styles.h2}>
        Which one should you use? Examples from a house extension
      </h2>
      <p className={styles.lead}>
        Price it as a fixed item whenever you can. Use a PC sum for showroom choices and a provisional sum for what’s underground, behind a wall or not designed yet. If you
        could measure it with another hour’s work, do that before you reach for an allowance.
      </p>
      <DataTable
        caption="A single-storey rear extension with a new kitchen"
        head={["Item", "Use", "Why"]}
        rows={[
          ["Blockwork, roof, plastering", "Fixed price", "It’s drawn, so you can measure it"],
          ["Wall and floor tiles", "PC sum per m²", "You know the area, not the tile"],
          ["Taps, basin, shower", "PC sum per item", "You know the number, not the model"],
          ["Kitchen units and appliances", "PC sum", "Fitting can be priced once the layout’s agreed"],
          ["Foundations deeper than drawn", "Provisional sum", "Depends on the ground and the inspector"],
          ["Moving a drain", "Provisional sum", "You don’t know the route until you dig"],
          ["Repairs to old joists or lintels", "Provisional sum", "Hidden until the ceiling’s down"],
          ["Painting", "Fixed price", "Measure it. An allowance here just looks lazy"],
        ]}
      />
      <p className={styles.p}>
        The last row makes a point. Every allowance asks the client to trust you, and they only have so much trust to give a builder they’ve met twice. Spend it on the ground
        conditions, not on the skirting.
      </p>
      <h3 id="defined-undefined" className={styles.h3}>
        Defined and undefined provisional sums
      </h3>
      <p className={styles.p}>
        You’ll meet these terms if you work under an architect or quantity surveyor. A <strong>defined</strong> provisional sum describes the work well enough for you to plan it.
        You’re expected to have allowed for the time and site costs already. An <strong>undefined</strong> one doesn’t, so{" "}
        <Cite href="https://www.designingbuildings.co.uk/wiki/Provisional_sum">you can’t be expected to have allowed for either</Cite>.
      </p>
      <p className={styles.p}>
        “Form a new manhole, 1.2m deep, by the rear door” is close to defined. “Drainage works, £2,500” is undefined. The difference decides whether you can ask for extra days,
        so check it before you sign up to a finish date.
      </p>

      <h2 id="pc-example" className={styles.h2}>
        PC sum example: the client picks dearer tiles
      </h2>
      <p className={styles.lead}>
        You allow £36 per m² for 20m² of wall tiles, so £720. The client falls for a tile at £52. The tiles now cost £1,040, which is £320 more. With 15% for overheads and
        profit, the extra on the bill is £368 plus VAT.
      </p>
      <DataTable
        caption="Supply only. Fitting was already in the fixed price"
        head={["Step", "Dearer tile (£52)", "Cheaper tile (£28)"]}
        rows={[
          ["Allowance in the quote", "£720.00", "£720.00"],
          ["What the tiles really cost", "£1,040.00", "£560.00"],
          ["Difference", "+£320.00", "−£160.00"],
          ["Your 15% on the difference", "+£48.00", "−£24.00"],
          ["Change before VAT", "+£368.00", "−£184.00"],
          ["Change with 20% VAT", "+£441.60", "−£220.80"],
        ]}
      />
      <p className={styles.p}>
        Look at the right-hand column. If the percentage goes on when the price rises, it should come off when the price falls. Clients check this. Giving back £24 you
        could have kept quiet about does more for your next variation than any amount of small print.
      </p>
      <p className={styles.p}>
        Watch for choices that change the work as well. A 1200mm porcelain tile isn’t a £52 version of a 200mm ceramic one. It needs a flatter wall, a different adhesive, more
        cuts and probably two people. The tile is a PC adjustment. The extra labour is a{" "}
        <In href="/blog/variation-order-template-uk">variation</In>, and you should price it before you order.
      </p>

      <h2 id="provisional-example" className={styles.h2}>
        Provisional sum example: the foundations go deeper
      </h2>
      <p className={styles.lead}>
        You allow £4,000 for extra depth. The inspector wants another 600mm. The direct cost comes to £3,914, which looks like it fits. Add overheads at 20% and a 10% profit
        margin and the proper price is £5,218.67, so the client owes £1,218.67 more, plus VAT.
      </p>
      <Figure
        src={img("provisional-sum-example-foundations.png")}
        height={973}
        alt="Worked provisional sum example for deeper foundations: labour £1,644, digger and muck away £1,150, concrete £1,120, direct cost £3,914, overheads £782.80, profit £521.87, actual price £5,218.67. Less the £4,000 allowance leaves £1,218.67 extra, or £1,462.40 with VAT."
        caption="Example figures. Use your own rates and percentages."
      />
      <p className={styles.p}>
        This is where money goes missing. The direct cost came in under the allowance, so it’s tempting to call it even. Do that and you’ve given away{" "}
        <strong>£1,218.67</strong> on one trench. Whether you can charge it depends on one line in your quote: does the £4,000 include your overheads and profit, and will the
        final figure? Our guide to <In href="/blog/how-to-price-building-work">pricing building work</In> shows where those percentages come from.
      </p>
      <h3 id="records" className={styles.h3}>
        Keep records the client can follow
      </h3>
      <p className={styles.p}>
        Nobody argues with a photo of a tape measure in a trench. For each provisional sum, keep four things: photos with something for scale, the hours worked and by whom,
        delivery tickets, and hire invoices. Send them with the adjustment, not after someone asks.
      </p>

      <h2 id="how-to-write" className={styles.h2}>
        How to write allowances in a quote
      </h2>
      <p className={styles.lead}>
        Give every allowance five things: what it covers, what it leaves out, the figure, how the final cost will be worked out, and when you need a decision. Two sentences is
        usually enough. “Kitchen: £12,000 PC” isn’t.
      </p>
      <p className={styles.p}>Here’s wording you can copy and change:</p>
      <div className="mb-6 rounded-2xl bg-surface p-6 text-[16px] leading-[1.6] shadow-ring">
        <p className="mb-3">
          <strong>PC sum, wall tiles: £720 + VAT.</strong> Supply of 20m² of tiles at £36 per m², delivered. Adhesive, grout, trims and fitting are included in our fixed price,
          based on tiles up to 600mm. If the tiles you choose cost more or less, we’ll adjust the price by the difference plus 15%, up or down. Please choose by 6 March.
        </p>
        <p>
          <strong>Provisional sum, extra foundation depth: £4,000 + VAT.</strong> For digging, removing soil and concrete below 1m, if building control asks for it. We’ll charge the actual
          labour, plant and materials, add 20% for overheads, and set profit at 10% of the price, with photos and tickets. If it isn’t needed, you won’t pay it. We’ll speak to you before going over £4,000.
        </p>
      </div>
      <p className={styles.p}>
        That last sentence costs you a phone call and saves you an argument. A client who’s told at £3,600 that it’s heading for £5,200 can make a decision. A client who finds
        out from the invoice can only react.
      </p>
      <h3 id="consumer-law" className={styles.h3}>
        What the law asks for when your client is a homeowner
      </h3>
      <p className={styles.p}>
        For contracts agreed at the client’s home or at a distance, you have to give the total price including tax before they’re bound. Where the price can’t reasonably be
        worked out in advance, you have to explain{" "}
        <Cite href="https://www.legislation.gov.uk/uksi/2013/3134/schedule/2">how it will be calculated</Cite>. An allowance with no method next to it struggles to do that. This is
        general information, not legal advice.
      </p>
      <Callout title="Show the VAT.">
        A homeowner reads £4,000 as £4,000. If it’s plus VAT, write “£4,000 + VAT (£4,800)”. It’s the easiest shock to prevent.
      </Callout>

      <h2 id="cheap-quote-trap" className={styles.h2}>
        Why the cheaper quote can cost more
      </h2>
      <p className={styles.lead}>
        A low total can hide a lot of guessing. In our example, Quote A is £58,000 with £21,000 of allowances. Quote B is £62,000 with £6,000. If every allowance runs 30% over,
        Quote A finishes at £64,300 and Quote B at £63,800.
      </p>
      <Figure
        src={img("provisional-sums-cheaper-quote-trap.png")}
        height={860}
        alt="Two example quotes compared. Quote A: £37,000 fixed plus £21,000 of allowances, £58,000 total, rising to £64,300 if allowances run 30% over. Quote B: £56,000 fixed plus £6,000 of allowances, £62,000 total, rising to £63,800."
        caption="An illustration, not a forecast. Allowances can come in under as well as over."
      />
      <p className={styles.p}>
        If you’re Quote B, this is how you win without dropping your price. Ask the client to add up the allowances in each quote. Then ask what the other builder has
        allowed for the kitchen, and whether they could buy the one they want for that.
      </p>
      <blockquote className="my-9 pl-6 text-2xl leading-[1.4] font-medium tracking-[-0.02em] text-ink shadow-[inset_2px_0_0_var(--ink)]">
        “90% of our price is fixed. It’s worth asking how much of theirs is.”
      </blockquote>
      <p className={styles.p}>
        And if you’re Quote A by accident, fix it before it goes out. Setting a £4,000 kitchen allowance for a client with a £15,000 Pinterest board isn’t being
        competitive. It’s booking an argument for week nine.
      </p>

      <h2 id="contingency-variation" className={styles.h2}>
        Provisional sum vs contingency vs variation
      </h2>
      <p className={styles.lead}>
        A provisional sum is for something you expect but can’t price. A contingency is for things nobody expects. A variation is a change to what was agreed. They get mixed up
        because all three move the final bill.
      </p>
      <DataTable
        head={["", "When it’s set", "Who holds it", "What triggers it"]}
        rows={[
          ["Provisional sum", "In the quote", "It’s in the contract price", "The work gets done and measured"],
          ["Client’s contingency", "Before the job starts", "The client, in their own budget", "A surprise nobody listed"],
          ["Your contingency", "Inside your pricing", "You, as part of the cost", "Your own risk on fixed-price work"],
          ["Variation", "During the job", "Agreed when it comes up", "A change to the scope or the spec"],
        ]}
      />
      <p className={styles.p}>
        Don’t use a provisional sum as a hidden contingency. “Sundries, £3,000 provisional” tells the client you’ve padded the price and would like them not to ask. If the job is
        risky, say what the risk is and put a figure on that.
      </p>

      <MagnetCard guide="pricing-guide" from={`blog/${article.slug}`} />

      <h2 id="managing" className={styles.h2}>
        How to keep allowances under control on site
      </h2>
      <p className={styles.lead}>
        Keep one list of every allowance, with the figure, the decision date and the actual cost. Settle each one as it’s finished and put it on the next stage invoice. Leave
        them all to the end and you’ll be adding up six months of choices in one difficult meeting.
      </p>
      <p className={styles.p}>
        Work the decision dates backwards from the programme. If tiling starts in week eight and the tiles take three weeks, the client chooses by week four, which leaves a
        week for changing their mind. Put those dates in the quote, then remind them. A late choice is a common reason a finished-looking bathroom sits waiting.
      </p>
      <DataTable
        caption="A simple allowance log for the same example job"
        head={["Allowance", "Allowed", "Actual", "Change", "Status"]}
        rows={[
          ["Wall tiles (PC)", "£720.00", "£1,040.00 + 15% on the extra", "+£368.00", "Invoiced, stage 4"],
          ["Extra foundations (provisional)", "£4,000.00", "£5,218.67", "+£1,218.67", "Invoiced, stage 2"],
          ["Joist repairs (provisional)", "£900.00", "£0.00", "−£900.00", "Not needed, credited"],
          ["Running total before VAT", "£5,620.00", "", "+£686.67", ""],
        ]}
      />
      <p className={styles.p}>
        That third row is the one clients remember. The joists were sound, so the £900 came off. Put credits on the invoice in the same size type as the extras.
      </p>
      <p className={styles.p}>
        In Builder OS you can mark any quote line as a <strong>PC sum</strong> or a <strong>provisional sum</strong>, and the client sees that label on their copy. When the real
        cost is known, you send the difference as a <In href="/features/variation-orders">variation</In> for them to approve on their phone. PC and provisional lines are on the Free
        plan. Variations start on Essentials, at £49 a month plus VAT for the whole company.
      </p>

      <TakeawayList
        title="Quick takeaways"
        items={[
          "Choice missing: PC sum. Scope missing: provisional sum.",
          "Write down what’s included, what isn’t, and how the final cost is worked out.",
          "Apply your percentage both ways, up and down.",
          "Warn the client before you pass the allowance, not after.",
          "Settle each one on the next stage invoice.",
        ]}
      />

      <h2 id="conclusion" className={styles.h2}>
        The bottom line
      </h2>
      <p className={styles.p}>
        Allowances aren’t a weakness in a quote. Pretending to know what’s under a 1930s patio would be. Clients can live with “we don’t know yet” as long as it comes with a
        sensible figure, a reason and a promise to talk before it goes over.
      </p>
      <p className={styles.p}>
        So open your last quote and count them. For each one, could you have measured it? If yes, price it next time. If no, check it has the five things above. Then make sure
        your <In href="/blog/stage-payments-for-building-work">stage payments</In> give each adjustment somewhere to land. If you don’t have a layout you like, start with the free{" "}
        <In href="/tools/builders-quote-template">builder’s quote template</In>.
      </p>

      <ArticleCta title="Label every allowance clearly" body="Mark PC and provisional sums in your next quote, and let the client sign it on their phone. Free for 3 quotes a month." label="Start free" />

      <FaqList faqs={article.faqs} />

      <References items={article.references} />

      <AuthorBio author={article.author} />
    </>
  );
}
