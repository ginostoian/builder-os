/**
 * The product pages under /features/{slug}: one for each thing builders search for. Plain data, so the
 * sitemap, footer and article links can use it too. Say only what the app does today; plans and prices
 * must match src/core/plans.ts.
 */
import type { ScreenId } from "@/components/app/routes";

export type FeaturePage = {
  slug: string;
  /** Short name for links and breadcrumbs. */
  name: string;
  /** The <title>; " · Builder OS" is added. */
  title: string;
  description: string;
  eyebrow: string;
  h1: string;
  intro: string;
  /** Which plans have it, under the buttons. */
  plans: string;
  /** The product shot at the top: a real screen, or the variation card. */
  screen: ScreenId | "variation";
  url: string;
  /** A kitchen to click through in different finishes, under the outcomes. */
  tryLooks?: { title: string; body: string };
  outcomesTitle: string;
  outcomes: { title: string; body: string }[];
  stepsTitle: string;
  steps: { title: string; body: string }[];
  /** Longer sections: a heading and a paragraph or two each. */
  sections: { title: string; body: string[] }[];
  /** What it doesn't do, said plainly. */
  limits: string[];
  faqs: { q: string; a: string }[];
  related: { label: string; href: string; note: string }[];
  cta: { title: string; body: string };
};

const PLAN_PRICES = "Essentials is £49 a month and Pro is £89 (£119 after our first 100 companies), plus VAT, for your whole company.";

export const FEATURE_PAGES: FeaturePage[] = [
  {
    slug: "quoting-software",
    name: "Quoting software",
    title: "Quoting Software for Builders UK",
    description: "Quoting software for UK builders. Price from your own rates, see your margin before you send, and get quotes signed online. Free for 3 quotes a month.",
    eyebrow: "Quoting software for builders",
    h1: "Quoting software that gets your price out first, with your profit still in it",
    intro:
      "The longer a quote sits in the van, the more time they have to find someone else. Price the job from your own rates, see what you'll make before you send it, and let your client sign on their phone.",
    plans: "Free for 3 quotes a month, with no card. Unlimited on Essentials and Pro.",
    screen: "quote",
    url: "app.builder-os.co.uk/quotes/Q-1042",
    outcomesTitle: "Win the right jobs, at a price that pays you",
    outcomes: [
      {
        title: "Get your evenings back",
        body: "Save your rates and bundles once. The next bathroom starts from the last one, so you're changing a few lines instead of starting from nothing.",
      },
      {
        title: "Know your margin before they see the price",
        body: "Add markup to each line and watch your margin change as you type. If a job isn't worth doing, you find out before you've promised it.",
      },
      {
        title: "Stop leaving things out",
        body: "Work down the job in sections, from strip out to snagging. Skips, making good and building control have a place in your library, so they get priced.",
      },
      { title: "Look like the safe choice", body: "Your logo, a clear breakdown, your terms and when each payment falls due. It answers a homeowner's worries before they ask." },
      {
        title: "No more “did you get my email?”",
        body: "See when they've opened the quote. If something's holding them up, they can ask about that exact line and you reply on the quote.",
      },
      { title: "A signature without another visit", body: "Your client accepts and signs online. You keep a dated record of who signed and exactly which version they agreed to." },
    ],
    stepsTitle: "From site visit to signed quote",
    steps: [
      { title: "Bring in your rates", body: "Upload the price list you already have from Excel or Google Sheets, or add the work you price most." },
      { title: "Build the quote", body: "Add sections and lines, drop in bundles, and set quantities. The sums and the VAT are done for you." },
      { title: "Send a link", body: "By email or WhatsApp. It opens on any phone, with nothing for your client to download." },
      { title: "Get it signed", body: "They accept online, and the same quote becomes your payment plan, your invoices and your project." },
    ],
    sections: [
      {
        title: "Built for building work, not call-outs",
        body: [
          "A renovation quote isn't one line and a price. It has groundworks, first fix, second fix and a worktop nobody has chosen yet. Builder OS lets you group the work the way you'll build it, with notes on what's included and PC or provisional sums clearly labelled.",
          "When something changes after they've signed, you don't edit the quote and hope. You send a variation order, they approve it, and the original stays as it was.",
        ],
      },
      {
        title: "Price from the drawing, not the back of a receipt",
        body: [
          "On Essentials and Pro you can draw the rooms to scale and send the floor, wall and skirting sizes straight to the quote. Your client sees the plan next to the price.",
          "Fitting the kitchen too? Plan it in 3D, and every unit, handle and metre of worktop goes onto the quote.",
          "On Pro you can also measure from the architect's PDF. Trace a room once, and the boarding, skim, paint and skirting go onto the quote at your rates.",
          "If you supply products too, share them on one page. Your client picks what they like, gives you a code, and their choices go onto the quote.",
        ],
      },
      {
        title: "The VAT and the small print looked after",
        body: [
          "Quotes work at 20%, 5% or 0%, and the domestic reverse charge is there for main contractors. Quotes to homeowners carry the 14-day cancellation notice and form, so you don't have to remember it.",
        ],
      },
    ],
    limits: [
      "It doesn't measure an architect's PDF for you. On Pro you trace the drawing yourself and the quantities work themselves out.",
      "It doesn't come with a database of building prices. You use your own rates, because those are the ones that make you money.",
    ],
    faqs: [
      {
        q: "Is there free quoting software for builders?",
        a: "Yes. The Free plan lets one person send 3 quotes a month, with up to 25 saved items, online signatures and no card. It doesn't run out after a trial.",
      },
      { q: "How much does the quoting software cost?", a: `Free covers 3 quotes a month. ${PLAN_PRICES} You don't pay for each person.` },
      {
        q: "Can I import my prices from Excel?",
        a: "Yes. Save your spreadsheet as a CSV file and upload it. You see every row before anything's saved, and anything already in your library is skipped.",
      },
      {
        q: "Can my client sign a quote on their phone?",
        a: "Yes. They open the link, read the quote and type their name to accept. You get a record with their name, the date and time, and the exact version they accepted.",
      },
      { q: "Can I hide my markup from the client?", a: "Yes. Your client sees prices with the markup already in them. They never see your costs, your markup or your margin." },
      {
        q: "What's the difference between quoting and estimating software?",
        a: "Estimating software works out quantities and costs, often from drawings. Quoting software turns your costs into a price the client can accept, then carries on into payments and changes. Builder OS is quoting software, and Pro adds takeoffs so you can measure from drawings too.",
      },
    ],
    related: [
      { label: "How to price building work", href: "/blog/how-to-price-building-work", note: "Labour, overheads and profit, with a full example" },
      { label: "How to quote a kitchen extension", href: "/blog/how-to-quote-a-kitchen-extension", note: "A line-by-line example" },
      { label: "Free builder's quote template", href: "/tools/builders-quote-template", note: "Fill it in and print it" },
      { label: "Markup vs margin calculator", href: "/tools/markup-margin-calculator", note: "What to add to keep the profit you want" },
      { label: "Takeoff software", href: "/features/construction-takeoff-software", note: "Measure from an architect's PDF" },
      { label: "Kitchen design software", href: "/features/kitchen-design-software", note: "Plan it in 3D and price every unit" },
      { label: "Variation orders", href: "/features/variation-orders", note: "When the job changes after they've signed" },
    ],
    cta: { title: "Send the quote you've been putting off.", body: "Your first 3 this month are free, with no card. We'll set up the first one with you if you'd like a hand." },
  },
  {
    slug: "construction-takeoff-software",
    name: "Takeoff software",
    title: "Construction Takeoff Software UK",
    description: "Construction takeoff software for UK builders. Trace an architect's PDF once, get areas, walls, roofs and waste, and send it to a quote at your own rates.",
    eyebrow: "Construction takeoff software",
    h1: "Takeoff software that turns the architect's drawing into a priced quote",
    intro:
      "Measuring an extension with a scale ruler and a calculator can eat a whole Sunday, for a job you might not win. Trace the drawing on screen instead. The quantities work themselves out and go straight onto the quote.",
    plans: "Included in Pro, for your whole company. Try it free for 14 days, with no card.",
    screen: "takeoffs",
    url: "app.builder-os.co.uk/takeoffs",
    outcomesTitle: "Price from drawings, without the late night",
    outcomes: [
      { title: "Trace a room once, price every trade", body: "One line around the kitchen walls gives you the boarding, skim, paint and skirting. Each has its own quantity and waste, so you're not measuring the same wall four times." },
      { title: "Know the scale is right", body: "A PDF saved at the wrong paper size makes every measurement wrong. You set the scale from one written size and prove it with another before you trust it." },
      { title: "Stop missing things", body: "Everything you've measured is coloured in on the drawing. Whatever's still white hasn't been priced." },
      { title: "Cope with a new revision", body: "The architect sends revision C on Thursday night. Lay it over the old one, see what moved, and change only the measurements that did." },
      { title: "Order what you need", body: "Waste goes on and doors and windows come off. Send your merchant a spreadsheet of the quantities, with none of your prices on it." },
      { title: "Straight onto the quote", body: "Quantities arrive in sections with the rates from your own library. Nothing gets copied across at 11pm with a digit missing." },
    ],
    stepsTitle: "From PDF to priced",
    steps: [
      { title: "Upload the drawing", body: "Add the architect's PDF and pick the pages you need. A scan or a clear photo works too." },
      { title: "Set the scale", body: "Click both ends of a written size and type it in. Check it against a second one." },
      { title: "Trace the work", body: "Floors, walls, roofs, foundations and counts. Your pointer jumps to the corners on the drawing." },
      { title: "Send it to a quote", body: "Your rates are filled in. Check it, add your markup and send it for signing." },
    ],
    sections: [
      {
        title: "What is a takeoff in construction?",
        body: [
          "A takeoff is the list of quantities you “take off” a drawing before you price a job: so many square metres of plasterboard, so many metres of skirting, so many sockets. Get it right and the quote is mostly multiplication. Get it wrong and you pay for the difference.",
          "On paper it means a scale ruler, a highlighter and a calculator. Takeoff software does the same job on screen: you trace, and it adds up.",
        ],
      },
      {
        title: "Made for extensions, lofts and refurbishments",
        body: [
          "Trace a roof on the plan, type its pitch, and you get the true sloping area to tile. A 30 degree roof is about 15% bigger than it looks on the plan. Cut the stairwell out of a loft floor. Give a trench its width and depth and you have the concrete in cubic metres.",
          "Ready-made sets cover common work such as stud walls, cavity walls, slabs, pitched roofs and wall finishes. Change them to how you build, save your own, and the next takeoff is quicker.",
        ],
      },
      {
        title: "Your measurements stay yours",
        body: [
          "Clients see nothing unless you choose to attach the marked-up drawing to their quote. Even then they see sizes, never your rates or costs. It can help when someone asks what they're paying for.",
        ],
      },
    ],
    limits: [
      "It doesn't measure the drawing for you with AI. You trace it, so you know what's been counted.",
      "It doesn't read CAD or BIM files. Ask the architect for a PDF.",
      "It doesn't come with a price book. You use your own rates.",
    ],
    faqs: [
      { q: "How much does the takeoff software cost?", a: "It's part of Pro, at £89 a month for our first 100 companies and £119 after that, plus VAT. That covers your whole company and everything else in Pro. There's a 14-day free trial, with no card." },
      { q: "Can I do a takeoff from a PDF?", a: "Yes. Upload the architect's PDF, up to 60 MB, and choose the pages. PDFs made from CAD work best, because the pointer can snap to their lines. Scans and photos work, but you place each point by eye." },
      { q: "How accurate is an on-screen takeoff?", a: "It's as accurate as the drawing, the scale and your tracing. That's why we ask you to check the scale against a second written size, and show how far out it is. Always check sizes on site before you order or build." },
      { q: "Does it work out waste?", a: "Yes. Every line has its own waste, so you can add 10% to plasterboard and none to skimming. You can also round up to whole sheets, packs or lengths." },
      { q: "What happens when the drawings change?", a: "Replace the page with the new one. The old drawing shows in red and the new one in blue, and your measurements carry over for you to check. Send it to the same draft quote again and the quantities update." },
      { q: "Is there free takeoff software?", a: "Our takeoffs are free for 14 days with the Pro trial, then part of the Pro plan. For one room you're measuring yourself, floor plans on Essentials may be all you need." },
      { q: "Can I use it on a phone or tablet?", a: "Yes. You can pinch to zoom and tap to measure. A computer with a mouse is quicker for a full job." },
    ],
    related: [
      { label: "Quoting software", href: "/features/quoting-software", note: "Turn the quantities into a price" },
      { label: "How to quote a kitchen extension", href: "/blog/how-to-quote-a-kitchen-extension", note: "A line-by-line example" },
      { label: "Buildxact UK", href: "/blog/buildxact-uk", note: "What the best-known takeoff tool costs here" },
      { label: "How to price building work", href: "/blog/how-to-price-building-work", note: "Labour, overheads and profit" },
      { label: "Markup vs margin calculator", href: "/tools/markup-margin-calculator", note: "What to add to keep the profit you want" },
    ],
    cta: { title: "Got a drawing in your inbox?", body: "Try it on that one. 14 days of Pro, free, with no card." },
  },
  {
    slug: "kitchen-design-software",
    name: "Kitchen design software",
    title: "Kitchen Design Software for Builders UK",
    description: "Kitchen design software for UK builders and fitters. Plan in 3D with standard unit sizes, let clients try colours on their phone, and send it to a quote.",
    eyebrow: "Kitchen design software",
    h1: "Kitchen design software that shows it in 3D and prices every unit",
    intro:
      "Most people can't picture a kitchen from a drawing, so they wait, or they change their mind after you've ordered. Show them theirs, in their own room, in their colours. Then send the whole list to a quote.",
    plans: "Included in Essentials and Pro, for your whole company. Try it free for 14 days, with no card.",
    screen: "kitchen",
    url: "app.builder-os.co.uk/floor-plans",
    tryLooks: {
      title: "Same kitchen, six looks",
      body: "Click one to change it. These pictures came straight out of the planner, and your clients can do the same from a link you send them.",
    },
    outcomesTitle: "Fewer changes of mind, and fewer trips back to the supplier",
    outcomes: [
      { title: "Get the yes sooner", body: "Your client turns the kitchen round on their phone and stands in the middle of it. It's easier to say yes to something you can see." },
      { title: "Settle the colours before you order", body: "They try the doors, handles, worktops and floors you allow, and send you their favourite. You use their choice with one click." },
      { title: "Stop ordering units that don't fit", body: "Put a 600 unit in a 590 space and it tells you, then offers a 500 and a filler. It also spots overlaps, blocked doorways and doors that can't open." },
      { title: "Price all of it", body: "Every unit, door, drawer, handle and appliance is counted, with worktop, plinth and flooring measured. No more finding out you forgot the end panels." },
      { title: "Use the range you buy", body: "Save your supplier's door colours, codes and your prices once. The next kitchen starts with them filled in." },
      { title: "Look like a kitchen company", body: "Print a PDF with your logo, 3D views, the plan, each wall with its measurements, the finishes and the full list." },
    ],
    stepsTitle: "From empty room to priced kitchen",
    steps: [
      { title: "Set the room", body: "Type its size, or start from a floor plan you've drawn with its doors and windows." },
      { title: "Choose a layout", body: "One wall, galley, L-shape, U-shape or an island. The units are fitted to the room for you to change." },
      { title: "Make it theirs", body: "Swap units, fronts, handles, worktops, splashbacks and floors. Then share a link for their thoughts." },
      { title: "Send it to a quote", body: "Add what things cost you and your markup. Show every item, or one price for the kitchen." },
    ],
    sections: [
      {
        title: "Made for builders, not just showrooms",
        body: [
          "Kitchen planners from the big retailers are made to sell you their kitchens. This one isn't tied to anybody. It starts with standard UK unit sizes, and you can type any other size you need.",
          "There are base, wall, tall and corner units, drawers, larders, Belfast sinks, range cookers and built-in appliances. Doors come flat, shaker, in-frame, grooved or fluted, in matt, satin or gloss. Pick one of 25 paint colours and four woods, or match any colour you like.",
        ],
      },
      {
        title: "It checks your work while you plan",
        body: [
          "Anything that can't be built as drawn shows in red, with a fix to click for many of them. It's also picky about the smaller things, such as an odd gap that needs a filler or a hob too close to the sink.",
          "You're asked to check any problems before a kitchen goes to your client or onto a quote. So the mistake gets found at your desk, not by the fitter.",
        ],
      },
      {
        title: "Your costs stay private",
        body: [
          "Your client sees the kitchen. They never see what you pay or what you add. You can show one guide price on the link if you want to, and it's off unless you turn it on.",
        ],
      },
    ],
    limits: [
      "It isn't linked to any supplier, so it doesn't know their live prices or stock. You add the codes and prices you use.",
      "It doesn't export CAD files. You get a PDF, a 3D link and the list.",
      "It doesn't draw pipes, cables or sockets, and it isn't a substitute for a site survey. Check every size before you order.",
    ],
    faqs: [
      { q: "How much does the kitchen planner cost?", a: `It's part of Essentials and Pro, with nothing extra to pay. ${PLAN_PRICES} There's a 14-day free trial, with no card.` },
      { q: "Is there free kitchen design software for builders?", a: "You can use ours free for 14 days with no card. Retailers such as IKEA have free planners too. They're made for choosing that shop's kitchens, and they don't turn the plan into your quote." },
      { q: "Does my client need an account?", a: "No. They open a private link on a phone, tablet or computer. You can switch the link off whenever you like." },
      { q: "Can I use kitchens from Howdens, Wickes or another supplier?", a: "You can plan with standard unit sizes and save your supplier's colours, codes and prices as your own range. We aren't connected to any supplier, so check sizes and codes against their brochure." },
      { q: "Can I draw the room first?", a: "Yes. Draw it as a floor plan with its doors and windows, then click Kitchen planner. The units are fitted around them." },
      { q: "Does it check that the units fit?", a: "Yes. It catches overlaps, spaces that are too small, blocked doorways and doors that can't open. It can't know if the room was measured wrongly, so check on site before you order." },
      { q: "Can I print the plan?", a: "Yes. You get a PDF with your branding: 3D views, the plan, each wall with its measurements, the finishes and the list. Prices are only on it if you choose to show them." },
      { q: "Does it work on a phone?", a: "Yes, for you and your client. You can add units and change finishes on a phone, but a computer is quicker for planning a whole kitchen." },
    ],
    related: [
      { label: "Quoting software", href: "/features/quoting-software", note: "Turn the kitchen into a quote they sign online" },
      { label: "How to quote a kitchen extension", href: "/blog/how-to-quote-a-kitchen-extension", note: "A line-by-line example" },
      { label: "Takeoff software", href: "/features/construction-takeoff-software", note: "Measure the rest of the job from the PDF" },
      { label: "Markup vs margin calculator", href: "/tools/markup-margin-calculator", note: "What to add to keep the profit you want" },
    ],
    cta: { title: "Got a kitchen to quote?", body: "Plan that one. 14 days free, with no card." },
  },
  {
    slug: "variation-orders",
    name: "Variation orders",
    title: "Variation Order Software for Builders",
    description: "Get paid for every extra. Price a variation order on site, let your client sign it on their phone, then add it to the next invoice. For UK builders.",
    eyebrow: "Variation order software",
    h1: "Variation orders your client signs before you do the work",
    intro:
      "“While you're here, could you just…” Do a few of those on every job, never write them down, and you've worked days for nothing. Price the change on the spot, get it signed, then pick up your tools.",
    plans: "Included on Essentials and Pro. Try it free for 14 days, with no card.",
    screen: "variation",
    url: "",
    outcomesTitle: "Get paid for the extras, without the argument",
    outcomes: [
      { title: "No more work for nothing", body: "Every extra has a price and a signature before anyone starts. If it isn't signed, it isn't booked in." },
      { title: "Nothing to argue about at the end", body: "“I never agreed to that” is hard to say about a change with their own signature and the date on it." },
      {
        title: "The client says yes sooner",
        body: "They get a link on their phone with the change, the reason and what it does to the price. No printing, no waiting for the next site meeting.",
      },
      { title: "It ends up on an invoice", body: "Tick the approved variation onto the next bill, or invoice it on its own. The extra you agreed is the extra you get paid for." },
    ],
    stepsTitle: "How a change gets agreed",
    steps: [
      { title: "Write down what's changing", body: "Add the extra work, or take work out. Photos help, especially of what you found behind the wall." },
      { title: "Price it", body: "Use your saved rates and markup, the same way you priced the quote." },
      { title: "Send it", body: "Your client gets a link by email or WhatsApp, showing the change, the photos and what it costs with VAT." },
      { title: "Start when it's signed", body: "They approve it online. You're told straight away, and it's ready to go on an invoice." },
    ],
    sections: [
      {
        title: "Extras, credits and swaps",
        body: [
          "A variation order isn't only for adding work. When the client drops the utility room or swaps the tiles, price the work coming out as a credit. They see one clear figure for the change, and so do you.",
          "The quote they signed stays exactly as it was. Each variation has its own number and its own approval, so anyone can follow how the price got from the first figure to the last.",
        ],
      },
      {
        title: "What a variation order should say",
        body: [
          "What's changing, why, what it costs including VAT, and who agreed it. If it moves the finish date, say that too. If you'd rather start on paper, our guide has a free variation order template and wording you can copy.",
        ],
      },
    ],
    limits: [
      "Approving a variation doesn't change dates by itself. If it affects the programme, update your project and tell your client.",
      "It records what was agreed. It isn't legal advice, so for a big dispute speak to a solicitor.",
    ],
    faqs: [
      {
        q: "What is a variation order in construction?",
        a: "A written record of a change to work that's already been agreed: what's added or taken out, what it costs, and who approved it. Builders also call them variations or extras. In the US they're called change orders.",
      },
      {
        q: "Can a client approve a variation online?",
        a: "Yes. They open a link, see the change and the price, and approve or decline it. You keep a dated record of their answer.",
      },
      {
        q: "Should I start extra work before the variation is signed?",
        a: "Wait if you can. Once the work's done it's much harder to agree a price. If something is unsafe or urgent, make it safe, take photos, and send the variation the same day.",
      },
      { q: "How do I invoice a variation?", a: "Once it's approved, tick it onto the next stage invoice or send it as its own invoice. Both carry the right VAT." },
      { q: "Which plans include variations?", a: `Essentials and Pro. ${PLAN_PRICES}` },
    ],
    related: [
      { label: "Free variation order template", href: "/blog/variation-order-template-uk", note: "With wording to copy" },
      { label: "Profit leak check", href: "/tools/profit-leak-check", note: "See what unpaid extras cost you in a year" },
      { label: "Invoicing and stage payments", href: "/features/invoicing-and-stage-payments", note: "How the extra gets onto a bill" },
      { label: "Client portal", href: "/features/client-portal", note: "Where your client approves it" },
    ],
    cta: { title: "Never do another free extra.", body: "Try variations on a live job. Every plan starts with 14 days of Pro, free, with no card." },
  },
  {
    slug: "client-portal",
    name: "Client portal",
    title: "Client Portal for Builders",
    description: "A client portal for builders. Quotes, changes, contracts, progress photos and invoices behind one private link, so clients stop ringing for updates.",
    eyebrow: "Client portal for builders",
    h1: "A client portal that answers “any news?” so you don't have to",
    intro:
      "Most calls from clients aren't complaints. They just don't know what's happening. Give each one a private page with their quote, their progress and their bills, and let them look for themselves.",
    plans: "Quote links, questions and signatures are on every plan. Progress, files and invoices are on Essentials and Pro.",
    screen: "client",
    url: "www.builder-os.co.uk/q/hale-sons/1042",
    outcomesTitle: "Fewer calls, faster answers, happier clients",
    outcomes: [
      {
        title: "Your phone stops ringing for updates",
        body: "Share a photo and a line about the day. Your client sees which stage you're on and what's next, whenever they like.",
      },
      {
        title: "Decisions don't get lost in WhatsApp",
        body: "Questions sit on the quote line they're about, with your answer underneath. Nobody's scrolling back three weeks to find it.",
      },
      { title: "Signatures come back quicker", body: "Quotes, variations, contracts and the final handover are all signed on the same page, from a phone." },
      { title: "Bills don't get missed", body: "Every invoice is there with the amount, the due date and your bank details. “I never got it” stops being a reason." },
      { title: "You look like you run a proper firm", body: "It carries your name and logo. That's what they'll show the neighbour who asks who did their extension." },
      { title: "You choose what they see", body: "Clients see what you've shared and nothing else. Your costs, margins and private notes stay with you." },
    ],
    stepsTitle: "How it works for your client",
    steps: [
      { title: "They open your link", body: "From an email or WhatsApp. There's no app to install and no password to make up." },
      { title: "They read and ask", body: "The quote is clear on a phone, and they can ask about any line." },
      { title: "They sign", body: "Quotes, changes and contracts, with a dated record for both of you." },
      { title: "They follow the job", body: "Stages, dates, photos and files you've shared, then the snag list and sign-off at the end." },
    ],
    sections: [
      {
        title: "Private, and as locked down as you want",
        body: [
          "Each client gets a long, private link that only shows their own work. If you want more, switch on sign-in, and they'll confirm it's them with a one-time code sent to their email.",
        ],
      },
      {
        title: "A calmer end to the job",
        body: [
          "The last few weeks are where goodwill runs out. Your client adds snags to the same list your team works from, sees each one ticked off with a photo, then signs to say the job's finished. It's much harder to sit on a final payment after that.",
        ],
      },
    ],
    limits: [
      "Clients can't pay by card in the portal. They pay you by bank transfer, using the details on the invoice, and we don't take a cut.",
      "It isn't live chat. Clients can ask questions on quotes, and you reply when you're ready.",
    ],
    faqs: [
      {
        q: "What is a client portal for builders?",
        a: "A private web page for each client with their quote, changes, contract, progress updates, files and invoices in one place. It replaces a trail of emails, PDFs and messages.",
      },
      {
        q: "Do my clients need an account or an app?",
        a: "No. They open a private link on any phone or computer. You can ask them to confirm an emailed code first if you want extra security.",
      },
      {
        q: "Can clients see my costs or profit?",
        a: "No. They see the prices you've quoted and the updates you choose to share. Costs, markup, margins and internal notes never appear.",
      },
      { q: "Can homeowners see progress photos?", a: "Yes, the ones you share. Your site diary is private until you choose to share an entry with the client." },
      {
        q: "Which plans include the client portal?",
        a: `Every plan has quote links with questions and online signatures. Progress, shared files, contracts and invoices come with Essentials and Pro. ${PLAN_PRICES}`,
      },
    ],
    related: [
      { label: "Quoting software", href: "/features/quoting-software", note: "The first thing your client sees" },
      { label: "Variation orders", href: "/features/variation-orders", note: "Extras approved in the portal" },
      { label: "First call guide", href: "/guides/first-call-guide", note: "Free: what to ask before you visit" },
      { label: "Job management software", href: "/features/job-management-software", note: "Where the updates come from" },
    ],
    cta: { title: "Give your next client one link.", body: "Send a real quote free and open it on your own phone, the way they will." },
  },
  {
    slug: "invoicing-and-stage-payments",
    name: "Invoicing and stage payments",
    title: "Invoicing Software for Builders: Stages, CIS",
    description: "Invoicing software for UK builders. Agree stage payments on the quote, bill each one in a click, chase late payers and handle CIS and reverse charge VAT.",
    eyebrow: "Invoicing software for builders",
    h1: "Invoicing software for builders who are tired of funding the job",
    intro:
      "Buying materials for a client who hasn't paid you yet is a loan you never agreed to. Settle the stages before you start, bill each one the day it's done, and let the reminders do the chasing.",
    plans: "Included on Essentials and Pro. Try it free for 14 days, with no card.",
    screen: "invoices",
    url: "app.builder-os.co.uk/payments",
    outcomesTitle: "Money in before money out",
    outcomes: [
      {
        title: "Your client's money pays for your client's job",
        body: "Set the deposit and stage payments on the quote. They agree to them when they sign, so there's no awkward talk halfway through.",
      },
      { title: "Bills go out the day the stage is done", body: "Each stage is already an invoice waiting to be sent. One click, instead of a Sunday at the laptop." },
      {
        title: "Late payers get chased without you",
        body: "Polite reminders go out before and after the due date, and stop when you've been paid. You don't have to make the call.",
      },
      { title: "Retention doesn't get forgotten", body: "What's held back comes off the invoice and gets a date. On the day, you're told to ask for it." },
      {
        title: "CIS deductions worked out for you",
        body: "Record a subcontractor's payment and the deduction comes from their status. The monthly figures and statements are ready when you need them.",
      },
      { title: "No typing it all in again", body: "Invoices and payments go to Xero with the right VAT codes. Matched there, they're marked paid here." },
    ],
    stepsTitle: "From deposit to final payment",
    steps: [
      { title: "Agree the stages", body: "Deposit, slab down, watertight, second fix, finished. Add them to the quote before it's signed." },
      { title: "Bill the stage", body: "When it's done, turn it into an invoice and send it. Add any signed variations with a tick." },
      { title: "Get paid", body: "Your client pays by bank transfer, straight to you. Mark it paid, or let Xero do it." },
      { title: "Chase if you have to", body: "See who owes you and for how long. If reminders don't work, there's a letter before action to send." },
    ],
    sections: [
      {
        title: "CIS and the reverse charge, without looking it up",
        body: [
          "If you pay subcontractors, Builder OS takes the deduction off the labour at 0%, 20% or 30%, and gives you the figures for your monthly CIS return and a statement for each person.",
          "If you work for main contractors, mark the client once. Every quote and invoice then shows the VAT due without charging it, with the wording HMRC asks for.",
        ],
      },
      {
        title: "Stage payments your client won't argue with",
        body: [
          "The best stages are things you can both see. “Roof on and watertight” is easy to agree. “50% complete” isn't. If you're not sure how to split a job, our guide has example payment schedules for extensions, lofts and bathrooms.",
        ],
      },
    ],
    limits: [
      "It doesn't file anything with HMRC. You enter the CIS figures in HMRC's service or your payroll software, and VAT returns go through your accounts package.",
      "It doesn't take card payments from your clients. They pay by bank transfer and the money goes straight to you.",
      "It isn't accounts software. Use it alongside Xero, or give your accountant the invoices.",
    ],
    faqs: [
      {
        q: "Can I invoice in stages?",
        a: "Yes. Set the deposit and stages on the quote, as amounts or percentages. When your client accepts, each stage is ready to turn into an invoice.",
      },
      {
        q: "Does it work out CIS deductions?",
        a: "Yes, for the subcontractors you pay. It uses their status with HMRC (0%, 20% or 30%), takes the deduction off labour only, and gives you monthly figures and statements. It doesn't file the return for you.",
      },
      {
        q: "Does it handle the VAT domestic reverse charge?",
        a: "Yes. Mark a client as a reverse charge contractor and their quotes and invoices show the VAT without adding it to the total, with the wording HMRC asks for.",
      },
      { q: "How do clients pay?", a: "By bank transfer, to the details on your invoice. The money goes straight to your account and we don't take a cut." },
      {
        q: "Does it work with Xero?",
        a: "Yes, on Essentials and Pro. Invoices and payments go across by themselves, and an invoice matched in Xero is marked paid in Builder OS.",
      },
      { q: "How much does it cost?", a: `Invoicing comes with Essentials and Pro. ${PLAN_PRICES} You can try it free for 14 days.` },
    ],
    related: [
      { label: "Stage payments for building work", href: "/blog/stage-payments-for-building-work", note: "Example schedules to copy" },
      { label: "Free builder's invoice template", href: "/tools/builders-invoice-template", note: "With VAT and CIS" },
      { label: "CIS deduction calculator", href: "/tools/cis-calculator", note: "One invoice at a time, free" },
      { label: "Get paid pack", href: "/guides/get-paid-pack", note: "A payment schedule and the words to chase with" },
      { label: "Xero integration", href: "/integrations/xero", note: "Stop typing invoices twice" },
    ],
    cta: { title: "Bill the next stage the day it's done.", body: "Set up one live job and see what's owed, what's due and what's late." },
  },
  {
    slug: "job-management-software",
    name: "Job management software",
    title: "Job Management Software for Builders UK",
    description: "Job management software for UK builders. See what's late on every site, what each job is costing and who's where, with one price for your whole team.",
    eyebrow: "Job management software for builders",
    h1: "Job management software that tells you what's gone wrong before the client does",
    intro:
      "The sparky wasn't booked. The tiles went to the wrong house. You find out at 7:30 with four people standing about. Put every job in one place and see the problem while you can still move things.",
    plans: "Essentials runs 2 jobs at a time. Pro has no limit. Both cover your whole team.",
    screen: "board",
    url: "app.builder-os.co.uk/projects/elm-road",
    outcomesTitle: "Run more jobs without carrying them all in your head",
    outcomes: [
      {
        title: "See what's late, on every site",
        body: "Stages and tasks with names and dates against them. You know which job needs you today without driving round to find out.",
      },
      {
        title: "Fewer 7am phone calls",
        body: "Your team opens the site app and sees where they're going, what they're doing and the directions. They check in, tick things off and take photos.",
      },
      {
        title: "Find the job that's losing money",
        body: "Receipts, orders, labour and subcontractors go against the price you quoted. You see it slipping while there's still time to do something.",
      },
      { title: "Proof, if there's ever a dispute", body: "A dated site diary with photos and weather, kept with the job. Nobody has to remember what happened in March." },
      { title: "The right drawing on site", body: "Files stay with the job, so everyone's working from the current one and not last month's." },
      { title: "Finished means finished", body: "One snag list for you, the team and the client, then a signature. That's what gets the last payment moving." },
    ],
    stepsTitle: "From signed quote to signed off",
    steps: [
      { title: "Start from the quote", body: "Your client accepts, and the quote's sections become the stages of the job. You don't type it in again." },
      { title: "Give people their work", body: "Add tasks, dates and names. Your team and subcontractors know what they're doing this week." },
      { title: "Keep a record as you go", body: "Diary, photos, hours and receipts, added from a phone on site, even with no signal." },
      { title: "Hand over and get paid", body: "Clear the snags, get the sign-off and send the final invoice." },
    ],
    sections: [
      {
        title: "Made for jobs that last weeks, not hours",
        body: [
          "A lot of job management software is made for call-outs: one visit, one invoice, next. Renovations and extensions run for weeks, change halfway through and get paid in stages. Builder OS follows the job the way you do, so the quote, the changes, the costs and the payments stay joined up.",
        ],
      },
      {
        title: "The paperwork that goes with the job",
        body: [
          "Write a contract from the accepted quote and get it signed online. Put together the risk assessments, method statement and construction phase plan from a template, then see who on site has read and signed them.",
        ],
      },
      {
        title: "One price, however many people you have",
        body: [
          "Charging for each login makes you think twice about giving one to the apprentice. We charge per company, so everyone who needs it gets it. Site staff never see your prices or your margins.",
        ],
      },
    ],
    limits: [
      "Tasks don't move each other automatically. There's a timeline, but it isn't critical path planning software for large contracts.",
      "It isn't made for same-day call-outs with route planning and engineers' certificates. If that's most of your work, look at a field service app.",
    ],
    faqs: [
      {
        q: "What is job management software for builders?",
        a: "Software that keeps a building job in one place: stages, tasks, people, drawings, photos, costs and payments. It replaces the whiteboard, the spreadsheet and the group chat.",
      },
      { q: "How much does it cost?", a: `${PLAN_PRICES} Essentials runs 2 ongoing jobs at a time and Pro has no limit.` },
      {
        q: "Is there an app for my team on site?",
        a: "Yes. It opens on any phone and shows each person their jobs and tasks. They can check in and out, add photos and receipts, and tick work off.",
      },
      {
        q: "Does it work without signal?",
        a: "Yes. The site app keeps working in basements and new builds. What people do is saved on their phone and sent when they're back online.",
      },
      {
        q: "Can I see profit on each job?",
        a: "You can see each job's costs against what you quoted on Essentials and Pro. Pro adds reports across every job, and profit per job from Xero.",
      },
      {
        q: "Is it suitable for a small building firm?",
        a: "Yes. It was built for renovation firms, including ones with only two or three people. If you run one or two jobs at a time, Essentials is enough.",
      },
    ],
    related: [
      { label: "Powered Now alternatives", href: "/blog/powered-now-alternatives", note: "How the UK options compare" },
      { label: "Tradify alternatives for builders", href: "/blog/tradify-alternatives-for-builders", note: "What each costs for your team size" },
      { label: "Day rate calculator", href: "/tools/day-rate-calculator", note: "What each person really costs you" },
      { label: "Invoicing and stage payments", href: "/features/invoicing-and-stage-payments", note: "Get paid as each stage finishes" },
      { label: "Client portal", href: "/features/client-portal", note: "Share progress without the calls" },
    ],
    cta: { title: "Put your busiest job in it.", body: "14 days of Pro, free, with no card. By Friday you'll know if it's earning its keep." },
  },
];

export const featurePagePath = (slug: string) => `/features/${slug}`;
export const findFeaturePage = (slug: string) => FEATURE_PAGES.find((p) => p.slug === slug);
