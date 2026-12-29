/** The Get Paid Pack: stage payments, extras and chasing. Examples match the stage payment and variation articles. */
import { readFileSync } from "node:fs";
import { BRAND, back, card, cover, field, head, page, say, steps, table, toc, ul } from "./kit.mjs";

const M = JSON.parse(readFileSync(new URL("./messages.json", import.meta.url), "utf8"));
const T = "The Get Paid Pack";
let n = 1;
const p = (body, o) => page(T, ++n, body, o);
const msg = (m) =>
  say(
    `${m.title.toUpperCase()} · ${m.when.toUpperCase()}`,
    `<span style="font-size:10.4pt">${m.text.replace(/\[([^\]]+)\]/g, '<b style="font-weight:500;color:#a83f15">[$1]</b>')}</span>`,
  );
const box = (label, h) => `<label class="field"><span>${label}</span><i style="height:${h}mm;border:.3mm solid #c4c3bc;border-radius:2.4mm;border-bottom-width:.3mm"></i></label>`;

const hole = [
  ["Seven stages", 14],
  ["Four equal payments", 23],
  ["10%, then 40%, then 50% at the end", 32],
]
  .map(
    ([l, v], i) =>
      `<div><div style="display:flex;justify-content:space-between;margin-bottom:1.4mm"><strong>${l}</strong><strong>£${v},000</strong></div><div class="bar" style="width:${(v / 32) * 100}%;height:9mm;background:${i ? "#111110" : BRAND}"></div></div>`,
  )
  .join("");

const day = (d, t, b, c) =>
  `<div class="row" style="gap:5mm"><div style="flex:none;width:25mm;border-radius:2mm;background:${c};color:#fff;padding:2.2mm 0;text-align:center;font:500 8.6pt/1.2 GeistMono">${d}</div><div style="padding-bottom:3.4mm;border-bottom:.25mm solid var(--line)"><h3>${t}</h3><p>${b}</p></div></div>`;

export const getPaid = {
  file: "builder-os-get-paid-pack.pdf",
  title: "The Get Paid Pack: stage payments, extras and chasing for builders",
  preview: { dir: "get-paid-pack", pages: [1, 4, 6, 8, 10] },
  pages: [
    cover({
      kind: "FREE PACK FOR UK BUILDERS",
      title: "The Get<br>Paid Pack",
      sub: "A stage payment plan, a form for extras, and the exact words to use when the money's late.",
      rows: [
        [48, 66, 52, 60],
        [74, 56, { c: "o", w: 56, t: "Paid in full" }, 40],
        [40, { c: "w", w: 60, t: "Extras signed" }, { c: "w", w: 64, t: "Stages billed" }, 50],
        [62, { c: "w", w: 84, t: "Agreed in writing" }, 80],
      ],
    }),
    p(`${head("START HERE", "What's inside", "Doing good work isn't enough to get paid on time. You also need to agree when, write it down, and ask. This pack does all three.")}
      ${toc([
        ["1", "Five rules for getting paid", "The whole pack on one page", "3"],
        ["2", "Stage payments", "Why they matter, an example, and a form to fill in", "4"],
        ["3", "Extras", "What to say, and a form they sign", "7"],
        ["4", "Bills and chasing", "What to send, and when to send it", "9"],
        ["5", "The messages", "Copy, paste, change the bits in brackets", "11"],
        ["6", "If they still won't pay", "Your options, in order", "13"],
        ["7", "The checklist", "For every job, from today", "14"],
      ])}
      ${card("soft", "You've got Word versions too", "<p>The stage plan, the extras form and all the messages are in the Word document that came with this pack. Put your name and logo on them and they're yours.</p>")}
      <div class="dark"><div class="eyebrow" style="margin-bottom:3mm">YOU'RE NOT THE ONLY ONE</div><p style="font-size:12.6pt;line-height:1.45;color:#fff">Only 57% of building firms said their bills were paid on the terms they'd agreed. For 13%, late payment happens often.</p><p style="margin-top:2.5mm;font-size:9pt">FMB and CIOB State of Trade Survey, second half of 2025</p></div>`),
    p(`${head("1 · THE RULES", "Five rules for getting paid", "If you only read one page, make it this one.")}
      ${steps(
        [
          ["Agree the stages before you start", "Put them in the quote. A client who's seen the plan isn't surprised by the bill."],
          ["Name things people can see", "“Roof on, windows in” is a stage. “Halfway through” is an argument waiting to happen."],
          ["Bill the same day", "The stage is finished, the client's pleased, and you've got the photos on your phone. Don't wait until Sunday night."],
          ["No yes, no extra", "Price it, get it agreed in writing, then do it. Every time, even for the clients you like."],
          ["Chase on day one", "One day late is a friendly nudge. One month late is a row."],
        ],
        true,
      )}
      <h2>What if it feels awkward?</h2>
      <p>Most clients have never had building work done before. They don't know what's normal, and they're nervous about money too. A clear plan makes them feel safer, because they can see they won't pay for work that hasn't happened.</p>
      ${say("SAY THIS WHEN YOU HAND OVER THE QUOTE", "“You pay as we go. Each payment is for something you'll be able to see finished, and I'll send photos with every bill. You'll never be paying for work I haven't done.”")}
      ${card("amber", "One more thing to get in writing", "<p>A homeowner who signs at home or online usually has <strong>14 days to cancel</strong>. If they want you to start sooner, ask them to say so in writing. Don't buy anything special until you have that, or the 14 days are up.</p>")}`),
    p(`${head("2 · STAGE PAYMENTS", "Same job, same profit, very different bank balance", "A £60,000 extension over 12 weeks. It makes £6,000 whichever way it's paid.")}
      <h2>How far into your own money you'd go</h2>
      <div style="display:flex;flex-direction:column;gap:4.4mm">${hole}</div>
      <p>With seven stages, the most you're ever down is £14,000. Leave half until the end and it's £32,000. That's money you need for wages, the van and the next job.</p>
      <div class="two">${card("", "One more week hurts", "<p>Give the client 14 days to pay instead of 7, and the seven-stage job goes from £14,000 down to £19,000 down. We'd ask for <strong>7 days</strong>.</p>")}${card("", "And it limits the damage", "<p>If a client stops paying, the most you can lose is roughly one stage. With 50% at the end, it's half the job.</p>")}</div>
      <h2>How big should the deposit be?</h2>
      <p>Around <strong>10%</strong> is common on bigger jobs. If you need more because the kitchen has to be paid for up front, split it: 10% to book the start date, then the kitchen order as its own stage with the supplier's price next to it. It's the same money, and it's much easier to say yes to.</p>
      <p class="small" style="margin-top:auto">Our own simple model, before VAT: £54,000 of costs spread over 12 weeks and paid as they come up, with the client paying 7 days after each bill.</p>`),
    p(`${head("2 · STAGE PAYMENTS", "What good stages look like", "The £60,000 extension, stage by stage. The big payments sit where the big costs are.")}
      ${table(
        ["Stage", "Bill it when", "Share", "Amount"],
        [
          ["Deposit", "They sign, to book the start date", "10%", "£6,000"],
          ["Foundations", "Concrete poured and inspected", "15%", "£9,000"],
          ["Wall plate", "Walls up to roof height", "20%", "£12,000"],
          ["Weathertight", "Roof on, windows and doors in", "25%", "£15,000"],
          ["Plastered", "First fix done and walls plastered", "15%", "£9,000"],
          ["Second fix", "Electrics, plumbing and joinery finished", "10%", "£6,000"],
          ["Finished", "The agreed snag list is done", "5%", "£3,000"],
        ],
        { right: [2, 3], widths: ["34mm"] },
      )}
      <h2>Starting points for other jobs</h2>
      ${table(
        ["Job", "Stages to start from"],
        [
          ["Bathroom, 2 weeks", "25% to book and order, 50% when tiling starts, 25% when finished"],
          ["Kitchen, 3 to 4 weeks", "20% to book, 30% at first fix, 40% when units are in, 10% when finished"],
          ["Loft, 8 weeks", "10% to book, 25% steels and floor in, 30% weathertight, 25% plastered, 10% when finished"],
          ["Whole house", "10% to book, then a bill every two weeks for the work done"],
        ],
        { widths: ["44mm"] },
      )}
      ${card("line", "Two traps", ul("dot", ["<strong>Stages that rely on someone else.</strong> If their doors turn up three weeks late, you can't bill. Add: “If an item supplied by others is delayed, the stage is due less the value of that item.”", "<strong>Waiting for a certificate.</strong> Tie the last payment to the inspection being passed, not to the paper arriving."]))}`),
    p(
      `${head("2 · STAGE PAYMENTS", "Our payment plan", "Fill it in, attach it to your quote, and both sign it.")}
      <div class="two" style="gap:4mm 8mm">${field("Client")}${field("Job address")}${field("Builder")}${field("Quote number and date")}</div>
      <table><thead><tr><th style="width:9mm"></th><th>What will be finished</th><th style="width:20mm">Share %</th><th style="width:36mm">Amount inc. VAT</th></tr></thead><tbody>${Array.from({ length: 8 }, (_, i) => `<tr><td style="height:11mm;vertical-align:bottom">${i + 1}</td><td style="border-left:.25mm solid var(--line)"></td><td style="border-left:.25mm solid var(--line)"></td><td style="border-left:.25mm solid var(--line);vertical-align:bottom;padding-left:2mm;font-weight:400;color:var(--subtle)">£</td></tr>`).join("")}<tr class="sum"><td></td><td>Total</td><td>100%</td><td style="padding-left:2mm">£</td></tr></tbody></table>
      <div class="card"><p style="font-size:9.8pt"><strong>What we've agreed.</strong> We'll send a bill with photos when each stage is finished. Each bill is due within <strong>____ days</strong>. If a bill is 7 days late, we may pause work after giving 7 days' written notice, and the finish date moves by the length of the pause. Extras we've both agreed in writing go on the next bill.</p></div>
      <div class="two" style="gap:4mm 8mm">${field("Client's signature and date")}${field("Builder's signature and date")}</div>`,
      { form: true },
    ),
    p(`${head("3 · EXTRAS", "“While you're here, could you just…”", "It's how a job with £6,000 in it ends up with £3,000 in it. You don't have to say no. You just have to say it in the right order.")}
      ${say("LEARN THIS ONE BY HEART", "<span style='font-size:13.5pt;line-height:1.4'>“Yes, we can do that. I'll send you a price tonight, and we'll fit it in once you've said yes.”</span>")}
      <div class="three">${card("", "It says yes", "<p>You're being helpful, not difficult.</p>")}${card("", "It says when", "<p>They'll have a price tonight, so they're not left waiting.</p>")}${card("", "It says how", "<p>Nothing happens until they agree.</p>")}</div>
      <h2>Then price it properly</h2>
      <p>Moving a doorway: two days' work with a direct cost of £933. Charge £933 and you've worked two days for nothing.</p>
      ${table(
        ["", ""],
        [
          ["What it costs you: labour, materials, electrician, waste", "£933.00"],
          ["Overheads at 20%", "£186.60"],
          ["10% profit", "£124.40"],
          ["VAT", "£248.80"],
          ["Price to the client", "£1,492.80"],
        ],
        { right: [1], sum: true },
      ).replace(/<thead>.*?<\/thead>/, "")}
      <h2>What if it's tiny?</h2>
      <p>Pick a limit you're happy to do for free, like half an hour with no materials. Then tell them: <strong>“I'll do that one as a favour.”</strong> A favour they know about is worth something.</p>
      ${card("red", "When it's your mistake", "<p>If you forgot to price it, it isn't an extra. Own it. You'll need the goodwill for the next real one.</p>")}`),
    p(
      `${head("3 · EXTRAS", "Extra work form", "Fill it in, both sign it, then start. Keep a few in the van.")}
      <div class="three" style="gap:4mm 6mm">${field("Extra number")}${field("Date")}${field("Quote number")}${field("Client")}<div style="grid-column:span 2">${field("Job address")}</div></div>
      ${box("What we'll do (be exact: which room, what's included, who paints it)", 25)}
      ${box("What comes out of the original job, if anything", 13)}
      <div class="three" style="gap:4mm 6mm">${field("Price before VAT £")}${field("VAT £")}${field("Total for this extra £")}</div>
      <div class="card"><div class="two" style="gap:3mm 8mm">${field("Job total was £")}${field("Job total is now £")}${field("Extra working days")}${field("New finish date")}</div></div>
      <p style="font-size:9.8pt">I agree to this change, the price and the new finish date. It'll be added to the next stage bill. Work on it starts once this is signed.</p>
      <div class="two" style="gap:4mm 8mm">${field("Client's signature and date")}${field("Builder's signature and date")}</div>`,
      { form: true },
    ),
    p(`${head("4 · BILLS", "A bill that's easy to pay", "The more someone has to look up, the longer it sits there.")}
      <div class="two"><div class="card" style="padding:6mm">${ul("tick", ["Your business name and address", "The client's name and address", "A bill number and the date", "The stage, in the same words as the plan", "Any extras, listed one by one", "Amount before VAT, the VAT, and the total", "Your VAT number, if you're registered", "<strong>The date it's due</strong>, not “7 days”", "Bank details and what to put as the reference", "Two or three photos of the finished stage"])}</div>
      <div style="display:flex;flex-direction:column;gap:5mm">${card("soft", "Put the actual date", "<p>“Due by Friday 12 March” is clear. “Payment terms 7 days” makes them work it out.</p>")}${card("", "Tell them it's coming", "<p>A quick text the day before: “We'll have the roof on tomorrow, so the next bill will be with you in the evening.”</p>")}${card("", "Check it's the right person", "<p>If their partner pays the bills, send it to both of them.</p>")}</div></div>
      <h2>VAT: watch the date</h2>
      <p>Each stage usually has its own VAT date: the day you're paid, or the day you send the VAT invoice, whichever comes first. Send a £15,000 plus VAT bill on the last day of your VAT quarter and you could owe HMRC £3,000 before the client's paid you. If that keeps happening, ask your accountant about the Cash Accounting Scheme.</p>
      <h2>Getting the last 5%</h2>
      <p>Walk round together before you leave. Write <strong>one</strong> snag list, and agree that the last payment is due when that list is done. Anything new after that goes under your guarantee. A list with an end gets paid. “Nearly there” doesn't.</p>`),
    p(`${head("4 · CHASING", "What to do, day by day", "Decide it now, so you're not deciding it when you're angry.")}
      <div style="display:flex;flex-direction:column;gap:3.4mm;margin-top:1mm">
      ${day("DAY 0", "Send the bill", "The day the stage is finished, with photos. <strong>Message 1.</strong> Put the due date in your phone.", "#111110")}
      ${day("1 LATE", "Send a nudge", "Assume they forgot, because they usually have. <strong>Message 2.</strong>", "#111110")}
      ${day("3 LATE", "Ring them", "A call is harder to ignore and easier to be nice on. Ask one thing: “What day will it be paid?” Then text to confirm it.", "#3e3d39")}
      ${day("7 LATE", "Give written notice", "Tell them you'll pause in 7 days if it isn't paid. <strong>Message 3.</strong> Check your contract lets you do this first.", "#3e3d39")}
      ${day("14 LATE", "Pause the work", "Leave everything safe and dry, take photos, and confirm it in writing. <strong>Message 4.</strong>", BRAND)}
      ${day("28 LATE", "Send a formal letter", "The last step before a court claim. See page 13.", "#b13b22")}
      </div>
      <div class="two">${card("green", "Three things that work", ul("dot", ["Ask for a <strong>date</strong>, not a promise", "Keep every message short and polite", "Write down who said what, and when"]))}${card("red", "Three things that don't", ul("dot", ["Threats you won't carry out", "Taking materials back that you've already fitted", "Going quiet and hoping"]))}</div>
      <p class="small" style="margin-top:auto">Can you pause? With a homeowner, only if your contract says so. With a business client, usually yes after at least 7 days' written notice, under the Construction Act. That's why the pause is written into the plan on page 6.</p>`),
    p(`${head("5 · THE MESSAGES", "Copy, paste, send", "Change the parts in brackets. They're all in the Word document too.")}
      ${msg(M.send)}${msg(M.nudge)}${msg(M.call)}
      <h2>When they give you a reason</h2>
      ${table(
        ["They say", "You say"],
        [
          ["“I'm waiting for some money to come in.”", "“Thanks for telling me. What day will you have it? Can you pay part of it now and the rest then?”"],
          ["“I'm not happy with something.”", "“I want to put that right. Can you show me tomorrow? In the meantime, can you pay for the parts that are fine?”"],
          ["“I'll pay it all at the end.”", "“I understand, but we agreed stages because I've already paid for the materials and the team. I need this one before we carry on.”"],
          ["“My partner deals with that.”", "“No problem. What's their number? I'll drop them a message now.”"],
        ],
        { widths: ["62mm"] },
      )}`),
    p(`${head("5 · THE MESSAGES", "When a nudge isn't enough", "Still polite. Just clear about what happens next.")}
      ${msg(M.notice)}${msg(M.pause)}
      <h2>And the one that stops arguments</h2>
      ${msg(M.extra)}
      <div class="two">${card("", "Send it where they'll see it", "<p>Text or WhatsApp for the first two. From written notice onwards, email it as well, so there's a clear record with a date on it.</p>")}${card("", "Sleep on it", "<p>If you're angry, write it tonight and send it in the morning. A judge might read it one day.</p>")}</div>`),
    p(`${head("6 · IF THEY STILL WON'T PAY", "Your options, in order", "Most late bills never get this far. If yours does, go one step at a time.")}
      ${steps([
        [
          "Find out what's really wrong",
          "Is it the work, the price, or that they haven't got the money? Each one needs a different answer. If it's the work, offer to look at it together with your snag list.",
        ],
        ["Offer a way out", "A payment plan in writing, or a mediator. It's often cheaper than being right."],
        [
          "Send a letter before claim",
          "Say what's owed, what it's for, and when you'll go to court if it isn't paid. Give a <strong>business 14 days</strong>. Give a <strong>person 30 days</strong>, and include the information sheet and forms from the Pre-Action Protocol for Debt Claims.",
        ],
        [
          "Make a claim",
          "In England and Wales you can apply online or by post at <a href='https://www.gov.uk/make-court-claim-for-money'>gov.uk/make-court-claim-for-money</a>. You'll pay a fee, which you can add to what you're owed. Scotland and Northern Ireland have their own process.",
        ],
      ])}
      <h2>If your client is a business, you can add interest</h2>
      <p>By law you can charge a business 8% a year on top of the Bank of England rate, plus a fixed amount for each late bill. With the rate at 4%, that's 12% a year.</p>
      ${table(
        ["The bill", "Fixed amount", "Interest for each 30 days late"],
        [
          ["£900", "£40", "£8.88"],
          ["£5,000", "£70", "£49.32"],
          ["£15,000", "£100", "£147.95"],
        ],
        { right: [1, 2] },
      )}
      ${card("amber", "This isn't for homeowners", "<p>You can't use this law with someone having work done on their own home. You can charge what your contract says, if it's fair. If you take the bill to court, you can also ask the court to add interest.</p>")}
      <p class="small" style="margin-top:auto">The 12% is for bills that become late from 1 January to 30 June 2027. The rate is set again every six months. This page is general information about England and Wales, not legal advice. For a large amount, or if they dispute it, speak to a solicitor.</p>`),
    p(
      `${head("7 · THE CHECKLIST", "For every job, from today", "Print it and stick it inside the van door.")}
      <div class="two">${card("", "Before you start", ul("tick", ["Stages are in the quote", "Every stage is something you can see", "Days to pay are written down", "Your right to pause is written down", "Extra work day rate is in the quote", "Signed by the client", "14-day cancellation dealt with", "Deposit in the bank"]))}${card("", "While you're working", ul("tick", ["Photos before anything's covered up", "Every extra priced before it's done", "Every extra signed", "Each stage billed on the day", "Extras on the next bill, not the last", "Due dates in your phone", "Day-one nudge sent"]))}</div>
      ${card("soft", "When you finish", ul("tick", ["Walked round together, one snag list, agreed", "Last bill sent the day the list is done", "Certificates and guarantees handed over", "Asked for a review while they're still smiling"]))}
      <h2>Money I'm owed right now</h2>
      <table><thead><tr><th>Client and job</th><th style="width:30mm">Amount</th><th style="width:28mm">Was due</th><th style="width:44mm">What I'll do today</th></tr></thead><tbody>${Array.from({ length: 5 }, () => `<tr>${"<td style='height:10mm'></td>".repeat(4)}</tr>`).join("")}</tbody></table>`,
      { form: true },
    ),
    back({
      title: "Or let it chase for you",
      body: "Builder OS puts the stages in your quote, gets extras signed on the client's phone, and reminds them politely when a bill is late.",
      points: [
        "Quotes with payment stages, signed online",
        "Extras priced and approved before the work starts",
        "Bills for each stage, with your bank details on them",
        "The Free plan covers 3 quotes a month, with no card needed",
      ],
      sources: `<p>Late payment figures: FMB and CIOB State of Trade Survey, second half of 2025, published 31 March 2026. Bank Rate: Bank of England. Interest and fixed amounts: Late Payment of Commercial Debts (Interest) Act 1998 and GOV.UK. Stage payments and pausing work: Housing Grants, Construction and Regeneration Act 1996, sections 106, 109 and 112. Cancellation: Consumer Contracts Regulations 2013. Letters before claim: Practice Direction on Pre-Action Conduct and the Pre-Action Protocol for Debt Claims. Stage plans and jobs are examples, not averages or legal standards. This pack is general information and isn't legal, tax or financial advice, so have your standard terms checked by a solicitor. © 2026 Builder OS.</p>`,
    }),
  ],
};
