/** The First Call: what to ask a new enquiry, and how to tell whether to visit. */
import { BRAND, back, card, cover, field, head, page, say, steps, table, toc, ul } from "./kit.mjs";

const T = "The First Call";
let n = 1;
const p = (body, o) => page(T, ++n, body, o);
const q = (items) =>
  `<div style="display:flex;flex-direction:column">${items.map(([a, b]) => `<div style="display:grid;grid-template-columns:76mm 1fr;gap:6mm;padding:2.9mm 0;border-bottom:.25mm solid var(--line)"><strong style="font-size:10.8pt;line-height:1.4">${a}</strong><span>${b}</span></div>`).join("")}</div>`;
const slot = (mins, name, text, w, c) =>
  `<div style="display:grid;grid-template-columns:26mm 1fr;gap:5mm;align-items:stretch"><div style="background:${c};color:#fff;border-radius:2.4mm;padding:3mm;display:flex;flex-direction:column;justify-content:center"><b style="font-size:15pt;line-height:1;font-weight:600">${mins}</b><span style="font:500 7.8pt/1.3 GeistMono;margin-top:1.2mm">${w}</span></div><div style="padding:1.6mm 0"><h3>${name}</h3><p>${text}</p></div></div>`;
const light = (c, bg, t, b, items) =>
  `<div class="card" style="background:${bg}"><div style="display:flex;align-items:center;gap:3mm;margin-bottom:2.4mm"><span style="width:5.4mm;height:5.4mm;border-radius:50%;background:${c}"></span><h3 style="margin:0">${t}</h3><span style="margin-left:auto;font-size:9.6pt">${b}</span></div>${ul("dot", items)}</div>`;

const sheet = (title, num) =>
  page(
    title,
    num,
    `<style>.tight .field i{height:6.3mm}.tight .field span{font-size:7.4pt}</style>
  <div class="tight" style="display:flex;flex-direction:column;gap:3.7mm">
  <div style="display:flex;justify-content:space-between;align-items:flex-end;margin-top:-4mm"><h1 style="font-size:23pt;margin:0">New enquiry</h1><div style="display:flex;gap:6mm;width:92mm">${field("Date and time", "grow")}${field("Taken by", "grow")}</div></div>
  <div class="two" style="gap:2.6mm 7mm">${field("Name")}${field("Phone")}${field("Email")}${field("Address and postcode")}</div>
  <div class="two" style="gap:4mm">
    <div class="card" style="padding:4mm 4.6mm;display:flex;flex-direction:column;gap:1mm"><h3>The job</h3>${field("What do they want done?")}${field("Why now?")}${field("Drawings, permission, structural?")}${field("Anything already bought?")}</div>
    <div class="card" style="padding:4mm 4.6mm;display:flex;flex-direction:column;gap:1mm"><h3>The people</h3>${field("Do they own it? Who decides?")}${field("Living there during the work?")}${field("How did they find you?")}${field("Other quotes? How many?")}</div>
    <div class="card" style="padding:4mm 4.6mm;display:flex;flex-direction:column;gap:1mm"><h3>The money</h3>${field("Budget they gave")}${field("Range I gave, and what they said")}${field("Is the money ready?")}</div>
    <div class="card" style="padding:4mm 4.6mm;display:flex;flex-direction:column;gap:1mm"><h3>The timing</h3>${field("When do they want to start?")}${field("Is there a deadline? Why?")}${field("My first free start date")}</div>
  </div>
  <table style="font-size:9.4pt"><thead><tr><th>Score it: 0 no, 1 not sure, 2 yes</th><th class="r" style="width:12mm">0</th><th class="r" style="width:12mm">1</th><th class="r" style="width:12mm">2</th></tr></thead><tbody>${["It's work we're good at", "It's close enough, and the timing works", "Their budget fits the range", "I spoke to the person who decides", "They know what they want", "They were easy to talk to"].map((x) => `<tr><td style="padding:1.5mm 0">${x}</td>${'<td class="r" style="padding:1.5mm 0"><span style="display:inline-block;width:4.2mm;height:4.2mm;border:.35mm solid #a9a8a1;border-radius:1.1mm;vertical-align:middle"></span></td>'.repeat(3)}</tr>`).join("")}</tbody></table>
  <div style="display:grid;grid-template-columns:1fr 1fr 1fr 30mm;gap:3mm;align-items:stretch;font-size:9pt;line-height:1.35"><div style="background:var(--greens);border-radius:2.4mm;padding:2.4mm 3mm"><strong>9 to 12</strong><br>Book the visit now</div><div style="background:var(--ambers);border-radius:2.4mm;padding:2.4mm 3mm"><strong>6 to 8</strong><br>Ask more first</div><div style="background:var(--reds);border-radius:2.4mm;padding:2.4mm 3mm"><strong>0 to 5</strong><br>Say no, nicely</div><div style="background:var(--ink);color:#fff;border-radius:2.4mm;padding:2.4mm 3mm">Score</div></div>
  <div class="two" style="gap:2.6mm 7mm">${field("Next step")}${field("By when")}</div></div>`,
    { form: true },
  );

export const firstCall = {
  file: "builder-os-first-call-guide.pdf",
  title: "The First Call: what builders should ask before booking a visit",
  preview: { dir: "first-call-guide", pages: [1, 4, 7, 9, 12] },
  pages: [
    cover({
      kind: "FREE GUIDE FOR UK BUILDERS",
      title: "The First<br>Call",
      sub: "What to ask, what to say about money, and how to tell in ten minutes whether a job is worth a visit.",
      rows: [
        [56, 60, 48, 66],
        [40, { c: "o", w: 72, t: "“What's prompted this?”" }, 70, 40],
        [66, { c: "w", w: 78, t: "“Who else is deciding?”" }, 60, 40],
        [38, { c: "w", w: 96, t: "“Have you got a figure in mind?”" }, 70, 60],
      ],
    }),
    p(`${head("START HERE", "What's inside", "A visit and a quote can take the best part of a day. Ten good minutes on the phone tell you which ones deserve it.")}
      ${toc([
        ["1", "What the call is for", "And what a bad lead really costs", "3"],
        ["2", "The ten-minute call", "What to do, minute by minute", "4"],
        ["3", "The questions", "About the job, and about them", "5"],
        ["4", "Talking about money", "Without it being awkward", "7"],
        ["5", "When they push", "What to say to the hard ones", "8"],
        ["6", "Are they a fit?", "Green, amber, red", "9"],
        ["7", "Afterwards", "Saying no nicely, and following up", "10"],
        ["8", "The call sheet", "Print a stack and keep them by the phone", "12"],
      ])}
      ${card("soft", "How to use this", "<p>Don't read questions out like a form. Have the call sheet in front of you, let them talk, and fill in the gaps. After five or six calls you won't need the guide any more, just the sheet.</p>")}`),
    p(`${head("1 · WHAT THE CALL IS FOR", "You're choosing them too", "You don't have to win the job on the phone. You only have to find out whether it's one you want.")}
      <div class="three">${card("", "Is it real?", "<p>Do they own the place? Are they ready, or just wondering?</p>")}${card("", "Is it right for us?", "<p>The work, the area, the size, the dates.</p>")}${card("", "Are they right for us?", "<p>Do they listen? Do they want it done well?</p>")}</div>
      <h2>What quoting the wrong jobs costs</h2>
      <p>Say you price six jobs a month, spend four hours on each with the visit and the paperwork, and win one in three.</p>
      <div style="display:grid;grid-template-columns:1fr 1fr;gap:5mm">${card("line", "Hours on quotes you didn't win", `<div class="big" style="margin-top:2mm">192 a year</div><p style="margin-top:2mm">4 lost quotes a month × 4 hours × 12 months</p>`)}${card("soft", "If you drop two bad fits a month", `<div class="big" style="margin-top:2mm">96 back</div><p style="margin-top:2mm">That's about 12 eight-hour days, and most of them were evenings</p>`)}</div>
      <p class="small">An example, not an average. Put your own numbers into the free profit leak check at www.builder-os.co.uk/tools/profit-leak-check.</p>
      <h2>Before you pick up</h2>
      ${ul("tick", [
        "<strong>Know your three facts:</strong> your next free start date, how far you'll travel, and the smallest job you'll take.",
        "<strong>Be somewhere quiet.</strong> If you're up a ladder, say so: “I want to give you my full attention. Can I ring you at half five?” Then ring at half five.",
        "<strong>Have the call sheet and a pen.</strong> What they tell you now saves you asking twice.",
        "<strong>Missed it?</strong> Ring back the same day, even if it's only to agree a time to talk.",
      ])}`),
    p(`${head("2 · THE TEN-MINUTE CALL", "What to do, minute by minute", "They'll do most of the talking. Your job is to steer.")}
      <div style="display:flex;flex-direction:column;gap:3.8mm">
      ${slot("1 min", "Say hello, and take charge", "“Hi, it's Dave from Hill Building. Thanks for getting in touch. I'll ask a few questions about the job, then I'll tell you what I think and what happens next. Is now a good time?”", "WELCOME", "#111110")}
      ${slot("3 min", "Let them tell you about it", "“So, tell me what you're hoping to do.” Then stop talking. Don't jump in with solutions yet.", "THE JOB", "#111110")}
      ${slot("2 min", "Find out about them", "Who's deciding, when they want it done, and who else they're speaking to.", "THE PEOPLE", "#3e3d39")}
      ${slot("2 min", "Talk about money", "Ask for a figure, or give them a range. Do this on every single call.", "THE MONEY", BRAND)}
      ${slot("1 min", "Say it back to them", "“So you'd like to knock through the kitchen, ideally before September, and keep it under forty thousand. Have I got that right?”", "CHECK", "#3e3d39")}
      ${slot("1 min", "Agree what happens next", "A visit with a date, a photo they're going to send you, or a kind no. Never end on “I'll be in touch”.", "NEXT STEP", "#111110")}
      </div>
      <div class="two">${card("green", "Do", ul("dot", ["Use their name", "Smile. They can hear it", "Write down the words they use, and put them in your quote"]))}${card("red", "Don't", ul("dot", ["Run down other builders", "Promise a start date you can't keep", "Give one exact price for something you haven't seen"]))}</div>`),
    p(`${head("3 · THE QUESTIONS", "About the job", "Start with open questions, the ones they can't answer with yes or no.")}
      ${q([
        ["“What are you hoping to do?”", "Lets them set the scene. Listen for what matters most to them. It won't always be the price."],
        ["“What's prompted it now?”", "A new baby, a leak, a house they've just bought. It tells you how serious they are and how soon."],
        ["“Is it a house or a flat? Roughly how old?”", "Old houses hide things. Flats can mean asking a freeholder first."],
        ["“Have you got drawings, or permission?”", "No drawings for an extension? They may not be ready for a price. Point them to a designer and stay in touch."],
        ["“Is there anything you've already bought?”", "A kitchen from someone else changes your price, and who's responsible if it's wrong."],
        ["“Has anyone else started this work?”", "Taking over a half-finished job is a different job. Find out why the last builder left."],
        ["“Will you be living there while we're working?”", "Dust, water, parking, kids and dogs. It affects how long it takes."],
        ["“What would make you say it went really well?”", "The best question here. Their answer is what your quote should talk about."],
      ])}
      ${card("soft", "Ask for photos while you're talking", "<p>“Could you send me five or six photos on WhatsApp? One from each corner, plus the ceiling and your fuse board.” You'll spot half the problems before you leave home. And it's a small sign that they're serious.</p>")}`),
    p(`${head("3 · THE QUESTIONS", "About them", "Friendly, but don't skip these. They tell you whether there's a real job here.")}
      ${q([
        ["“Is it your own place?”", "A tenant can't say yes to an extension. A landlord may want something different from someone who lives there."],
        ["“Will anyone else be deciding with you?”", "If so, make sure they're both there when you visit. Otherwise you'll do it all twice."],
        ["“When would you like it finished?”", "Then ask why. A wedding is a real deadline. “As soon as possible” isn't."],
        ["“If we can't start until March, would that still work?”", "Say your real date early. It's better to lose them now than after you've priced it."],
        ["“Are you getting other quotes?”", "Two or three is sensible. Six means it's all about price."],
        ["“How will you choose?”", "If they say “the cheapest”, believe them."],
        ["“Is the money in place, or are you still sorting it?”", "Waiting on a remortgage is fine. It just means not yet."],
        ["“How did you hear about us?”", "People sent by a happy client tend to trust you from the start. And you'll know what's bringing in work."],
      ])}
      <div class="two">${card("amber", "Listen for how they talk about builders", "<p>One bad experience is bad luck. If the last three were all “cowboys”, you could be the fourth.</p>")}${card("", "Let the gaps sit", "<p>After you ask something, count to three in your head. People fill a silence, and it's often with the thing you needed to know.</p>")}</div>`),
    p(`${head("4 · TALKING ABOUT MONEY", "Ask on every call", "Most people won't bring it up. They'll be relieved that you did.")}
      ${steps(
        [
          ["Ask first", "“Have you got a figure in mind that you don't want to go over?” Then wait."],
          ["If they don't know, give a range", "“That's fine, most people aren't sure. Jobs like yours usually come out between X and Y. How does that sound?”"],
          [
            "Listen to what comes back",
            "“That's about what we thought” means visit. A long silence means talk some more. “We were hoping for half that” means you've just saved a day.",
          ],
        ],
        true,
      )}
      <h2>Why say a range at all?</h2>
      <p>You're not quoting. You're checking that you're both talking about the same kind of job. If their figure and yours are miles apart, a visit won't close the gap.</p>
      ${say("IF THEIR BUDGET'S A BIT LOW", "“For that figure we could do the bathroom, but probably not move the soil pipe as well. Would you want to do it in two goes, or wait and do it all together?”")}
      ${say("IF IT'S MILES OFF", "“I'll be honest with you, I don't think it can be done properly for that. I'd rather tell you now than waste your time. If your plans change, please give me a ring.”")}
      <h2>My ranges</h2>
      <p>Fill these in from your last few finished jobs, so you're never caught out.</p>
      <table><thead><tr><th>Type of job</th><th style="width:44mm">Usually from</th><th style="width:44mm">Usually up to</th></tr></thead><tbody>${Array.from({ length: 4 }, () => `<tr><td style="height:9mm"></td><td style="vertical-align:bottom;color:var(--subtle)">£</td><td style="vertical-align:bottom;color:var(--subtle)">£</td></tr>`).join("")}</tbody></table>`),
    p(`${head("5 · WHEN THEY PUSH", "What to say to the hard ones", "You'll hear these every week. Have your answer ready and say it in your own words.")}
      ${table(
        ["They say", "You say"],
        [
          [
            "“Just give me a rough price.”",
            "“Happy to. Jobs like that usually come out between X and Y. I can't be closer than that until I've seen it, because of things like the floor and the electrics.”",
          ],
          [
            "“I've had someone cheaper.”",
            "“You might well have. Prices are often different because different things are included. If you send me theirs with the price covered up, I'll tell you what to check.”",
          ],
          ["“Can you start next week?”", "“No, I'm booked until March. I'd be a bit worried about a good builder who was free on Monday. Would March work?”"],
          ["“Can you do it cheaper for cash?”", "“No, sorry. It all goes through the books, and that's what gives you a proper bill and a guarantee.”"],
          ["“Just pop round and have a look.”", "“I'd like to. Can I ask a few quick things first, so I bring the right stuff and don't waste your time?”"],
          ["“Can you price it off these drawings?”", "“I can give you a range from them. For a fixed price I'd need to see the place.”"],
          ["“Our last builder walked off.”", "“I'm sorry, that's stressful. What happened? And have they been paid for what they did?”"],
          ["“Can you do my drawings for free?”", "“We don't do that for free, but I can put you in touch with someone good.”"],
        ],
        { widths: ["52mm"] },
      )}
      ${card("soft", "Should you charge for a visit?", "<p>For most jobs, the first look is free. If someone wants a detailed price with drawings, measurements and options, it's fair to charge for that work and take it off the bill if they go ahead. Say so before you visit, not after.</p>")}`),
    p(`${head("6 · ARE THEY A FIT?", "Green, amber, red", "Trust your gut, then check it against this.")}
      ${light("#2f7a4b", "#e8f3ec", "Green: book the visit", "Lots of these", ["They own it, they've got a budget, and it's near your range", "They can tell you what they want and why", "They're happy with your real start date", "Someone you've worked for sent them"])}
      ${light("#c98512", "#fbf1de", "Amber: ask more before you go", "One or two is fine", ["No drawings yet, or permission not sorted", "“We've no idea what it costs” (give them your range)", "The other half isn't sure about it", "They want to supply everything themselves"])}
      ${light("#b13b22", "#fbe9e5", "Red: think hard, or say no", "One is enough to stop", ["They won't talk about money at all", "They want cash, no paperwork, or to skip building control", "They've fallen out with every builder they've had", "They're rude to you, or to whoever picks up your phone", "They want you to start before anything's signed"])}
      <div class="dark"><h3>The question that settles it</h3><p style="font-size:12.6pt;line-height:1.45;color:#fff;margin-top:2mm">Would I be happy to see this person at eight o'clock every morning for the next six weeks?</p></div>`),
    p(`${head("7 · AFTERWARDS", "How to say no nicely", "Turn down the wrong job well and they'll still tell their friends about you.")}
      <p>Say it quickly, give one honest reason, and leave them with something useful. Don't say yes at a silly price to put them off. Some people will take it.</p>
      ${say("TOO SMALL", "“Thanks for ringing. That's a bit small for us, and you'd be paying more than you need to. You want a good handyman for that. Try asking in the local group.”")}
      ${say("NOT YOUR KIND OF WORK", "“We don't do many roofs, and you'd be better off with someone who does them all day. Check they're insured, and ask to see one they've done nearby.”")}
      ${say("TOO BUSY", "“I'd love to, but I can't give it the time it needs before the summer. If it can wait until June, I'll put you in the diary. If not, don't wait for me.”")}
      ${say("JUST NOT RIGHT", "“I've had a think, and I don't believe we're the right firm for this one. I wanted to tell you today, so you can carry on looking. I hope it goes well.”")}
      <h2>Not now isn't no</h2>
      <p>Lots of people ring months before they're ready. Write down why they're waiting and when to ring them back. Then actually ring. A short “Hi, did you get anywhere with the drawings?” in three months' time costs you nothing.</p>
      ${card("green", "Pass it on", "<p>Have two or three builders you trust for the jobs you turn down. They'll send you theirs.</p>")}`),
    p(`${head("7 · AFTERWARDS", "Keep it moving", "Do what you said you'd do, when you said you'd do it. It's the first proof they get of what you'd be like to work with.")}
      ${say("SEND THIS WITHIN AN HOUR", "“Hi Sam, good to talk to you. I've got you down for <b style='font-weight:600'>Thursday at 5.30pm</b> at 14 Example Road, to look at the kitchen. It'll take about 45 minutes. It'd help if you and Alex are both there, and if you can send those photos before then. Dave, Hill Building”")}
      <h2>Then follow this</h2>
      ${table(
        ["When", "Do this"],
        [
          ["The day before", "A quick text: “See you tomorrow at 5.30. Is parking OK outside?”"],
          ["At the visit", "Start by saying back what they told you on the phone. Then measure, take photos, and ask what's changed."],
          ["Before you leave", "“You'll have my price by Tuesday. Shall I ring you on Thursday to go through it?”"],
          ["Tuesday", "Send it when you said you would, or ring to say it'll be late."],
          ["Two days later", "Ring. “Was there anything in it you weren't sure about?” It's a better question than “Have you decided?”"],
          ["A week later", "“I'm booking up April. Do you want me to hold a space for you?” Only say it if it's true."],
          ["Two weeks later", "“I'll take it you've gone another way, and that's fine. If anything changes, you know where I am.” It gives them an easy way to answer."],
        ],
        { widths: ["34mm"] },
      )}
      <h2>Once a month, count up</h2>
      <div class="three" style="grid-template-columns:repeat(4,1fr)">${["Calls", "Visits", "Quotes", "Jobs won"].map((x) => `<div class="card" style="padding:4mm"><p style="font-size:9.6pt">${x}</p><div style="height:9mm;border-bottom:.3mm solid #a9a8a1"></div></div>`).join("")}</div>
      <p>Lots of visits but few jobs? Ask more on the phone. Lots of calls but few visits? Look at where your enquiries are coming from.</p>`),
    sheet(T, 12),
    back({
      title: "Never lose a good lead",
      body: "Builder OS keeps every enquiry in one place, reminds you to follow up, and turns the ones you want into a quote they can sign online.",
      points: [
        "Enquiries on a board, from new to won (on Pro)",
        "A form for your website that sends them straight in (on Pro)",
        "Professional quotes with your logo, signed online",
        "The Free plan covers 3 quotes a month, with no card needed",
      ],
      sources: `<p>The names, companies and jobs in this guide are made up. The 192 hours is a worked example, not an average. The scripts are suggestions, so use your own words. This guide is general information and isn't legal or financial advice. © 2026 Builder OS.</p>`,
    }),
  ],
};
export const callSheet = { file: "builder-os-first-call-sheet.pdf", title: "First call sheet for builders", pages: [sheet("The First Call", 1)] };
