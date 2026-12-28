/** The look every guide shares: A4 pages in Builder OS colours and type, with numbered pages. */
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "../..");
const font = (p) => `data:font/woff2;base64,${readFileSync(join(root, "node_modules/geist/dist/fonts", p)).toString("base64")}`;
createRequire(import.meta.url);

export const BRAND = "#DB6235";

const css = `
@font-face{font-family:Geist;src:url(${font("geist-sans/Geist-Variable.woff2")});font-weight:100 900}
@font-face{font-family:GeistMono;src:url(${font("geist-mono/GeistMono-Variable.woff2")});font-weight:100 900}
@page{size:210mm 297mm;margin:0}
*{box-sizing:border-box;margin:0;padding:0}
:root{--ink:#111110;--ink2:#5c5b57;--ink3:#3e3d39;--subtle:#7b7a75;--brand:${BRAND};--soft:#fcebe2;--tint:#fff8f3;--brandink:#a83f15;--surface:#f8f7f4;--line:#e6e4de;--green:#2f7a4b;--greens:#e8f3ec;--red:#b13b22;--reds:#fbe9e5;--amber:#93630f;--ambers:#fbf1de}
html{-webkit-print-color-adjust:exact;print-color-adjust:exact}
body{font:400 10.6pt/1.55 Geist,sans-serif;color:var(--ink3);font-feature-settings:"ss01","cv11"}
.page{position:relative;width:210mm;height:297mm;padding:17mm 18mm 20mm;overflow:hidden;break-after:page;background:#fff;display:flex;flex-direction:column}
.page:last-child{break-after:auto}
.top{display:flex;justify-content:space-between;align-items:center;font:500 7.8pt/1 GeistMono;color:var(--subtle);margin-bottom:11mm}
.foot{position:absolute;left:18mm;right:18mm;bottom:10mm;display:flex;justify-content:space-between;align-items:center;font:500 7.8pt/1 GeistMono;color:var(--subtle)}
.foot b{display:inline-flex;align-items:center;justify-content:center;width:8mm;height:8mm;border-radius:2.2mm;background:var(--ink);color:#fff;font-weight:500}
.body{flex:1;display:flex;flex-direction:column;gap:5.2mm;min-height:0}
.eyebrow{font:500 8.6pt/1 GeistMono;color:var(--brandink)}
h1{font-size:28pt;line-height:1.06;letter-spacing:-.035em;font-weight:600;color:var(--ink);text-wrap:balance;margin-top:2.6mm}
h2{font-size:14.5pt;line-height:1.2;letter-spacing:-.02em;font-weight:600;color:var(--ink);margin-bottom:-2.4mm}
h3{font-size:11.2pt;line-height:1.3;letter-spacing:-.01em;font-weight:600;color:var(--ink)}
.lead{font-size:12.6pt;line-height:1.5;color:var(--ink2);max-width:158mm}
strong{font-weight:600;color:var(--ink)}
ul,ol{list-style:none;display:flex;flex-direction:column;gap:2mm}
ul.dot li{padding-left:5.4mm;position:relative}ul.dot li:before{content:"";position:absolute;left:.6mm;top:2.1mm;width:1.8mm;height:1.8mm;border-radius:.5mm;background:var(--brand)}
ul.tick li{padding-left:7.4mm;position:relative}ul.tick li:before{content:"";position:absolute;left:0;top:.8mm;width:4.2mm;height:4.2mm;border-radius:1.1mm;border:.35mm solid #b5b4ae;background:#fff}
.two{display:grid;grid-template-columns:1fr 1fr;gap:5mm}.three{display:grid;grid-template-columns:repeat(3,1fr);gap:4mm}
.card{border-radius:4mm;background:var(--surface);padding:5mm 5.4mm}.card.line{background:#fff;border:.3mm solid var(--line)}
.card.soft{background:var(--soft)}.card.green{background:var(--greens)}.card.red{background:var(--reds)}.card.amber{background:var(--ambers)}
.card h3{margin-bottom:1.4mm}.card p+p{margin-top:2mm}
.dark{background:var(--ink);color:#c9c8c2;border-radius:4mm;padding:5.6mm 6mm}.dark h3,.dark strong{color:#fff}.dark .eyebrow{color:#f0936c}
.say{border-left:1mm solid var(--brand);background:var(--tint);border-radius:0 3.4mm 3.4mm 0;padding:3.6mm 5mm;color:var(--ink);font-size:11pt;line-height:1.5}
.say small{display:block;font:500 7.8pt/1 GeistMono;color:var(--brandink);margin-bottom:1.8mm}
table{width:100%;border-collapse:collapse;font-size:10pt;line-height:1.4;font-variant-numeric:tabular-nums}
th{font:500 8pt/1.3 GeistMono;color:var(--subtle);text-align:left;padding:0 3mm 2mm 0;border-bottom:.35mm solid var(--ink)}
td{padding:2.25mm 3mm 2.25mm 0;border-bottom:.25mm solid var(--line);vertical-align:top}td:first-child{color:var(--ink);font-weight:500}
.r{text-align:right!important;padding-right:0!important}tr.sum td{font-weight:600;color:var(--ink);border-bottom:0;border-top:.35mm solid var(--ink)}
.big{font-size:30pt;line-height:1;letter-spacing:-.045em;font-weight:600;color:var(--ink);font-variant-numeric:tabular-nums}
.small{font-size:8.8pt;line-height:1.5;color:var(--subtle)}
.num{flex:none;display:inline-flex;align-items:center;justify-content:center;width:7.4mm;height:7.4mm;border-radius:2mm;background:var(--ink);color:#fff;font:500 9pt/1 GeistMono}
.num.o{background:var(--brand)}
.row{display:flex;gap:4mm;align-items:flex-start}.row>div{flex:1;min-width:0}.grow{flex:1}
.field{display:flex;flex-direction:column;gap:1mm}.field span{font:500 7.8pt/1.2 GeistMono;color:var(--subtle)}.field i{display:block;height:8.4mm;border-bottom:.3mm solid #a9a8a1}
.field.box i{height:auto;min-height:18mm;flex:1;border:.3mm solid #c4c3bc;border-radius:2.4mm}
.pill{display:inline-block;border-radius:9mm;padding:1mm 2.8mm;font:500 8pt/1.2 GeistMono;background:var(--soft);color:var(--brandink);white-space:nowrap}
.bar{height:7mm;border-radius:1.6mm;background:var(--ink)}
/* Cover and back */
.cover{background:var(--ink);color:#fff;padding:20mm 18mm 18mm}
.cover h1{color:#fff;font-size:58pt;line-height:.95;letter-spacing:-.05em;margin:0}
.cover .sub{font-size:15.5pt;line-height:1.42;color:#c9c8c2;max-width:138mm;margin-top:8mm}
.brick{position:absolute;left:0;right:0;bottom:0;height:112mm;display:flex;flex-direction:column;gap:3.2mm;justify-content:flex-end;overflow:hidden}
.brick div{display:flex;gap:3.2mm;height:15.4mm}.brick span{flex:none;border-radius:1.8mm;background:#201f1d}.brick span.o{background:var(--brand)}.brick span.w{background:#f3f1ec}
.brick span.t{display:flex;align-items:center;padding:0 5mm;font:500 9.5pt/1.25 GeistMono;color:var(--ink)}.brick span.o.t{color:#fff}
.logo{display:flex;align-items:center;gap:3.2mm;font-size:14pt;letter-spacing:-.025em;font-weight:600}.logo em{font-style:normal;font-weight:500;color:#8a8984}
.mark{width:9.4mm;height:9.4mm;border-radius:2.5mm;background:#fff;padding:0 2mm;display:flex;flex-direction:column;justify-content:center;gap:.72mm}.mark i{display:block;height:1.08mm;border-radius:.35mm;background:#111110}.mark p{display:flex;gap:.72mm}.mark p i:first-child{flex:1}.mark p i:last-child{flex:2}.mark>i:last-child{background:var(--brand)}
.toc li{display:grid;grid-template-columns:12mm 1fr auto;align-items:baseline;border-bottom:.25mm solid var(--line);padding:2.7mm 0;gap:0}.toc{gap:0}.toc span{font:500 8.6pt GeistMono;color:var(--brandink)}.toc b{font-weight:600;color:var(--ink);font-size:11.4pt}.toc small{display:block;font-size:9.4pt;color:var(--ink2);font-weight:400}.toc em{font:500 9pt GeistMono;color:var(--subtle)}
a{color:inherit;text-decoration:underline;text-decoration-color:#c9c8c2;text-underline-offset:.8mm}
`;

const logo = `<div class="logo"><div class="mark"><i></i><p><i></i><i></i></p><i></i></div><span>Builder<em> OS</em></span></div>`;

/** Courses of brickwork like the logo's, with a few bricks carrying words. */
export const bricks = (rows) =>
  `<div class="brick">${rows
    .map(
      (r, i) =>
        `<div style="margin-left:${i % 2 ? "-22mm" : "-4mm"}">${r.map((b) => (typeof b === "number" ? `<span style="width:${b}mm"></span>` : `<span class="${b.c} ${b.t ? "t" : ""}" style="width:${b.w}mm">${b.t ?? ""}</span>`)).join("")}</div>`,
    )
    .join("")}</div>`;

export const cover = ({ title, sub, kind, rows }) =>
  `<section class="page cover">${logo}<div style="margin-top:26mm"><div class="eyebrow" style="color:#f0936c;margin-bottom:6mm">${kind}</div><h1>${title}</h1><p class="sub">${sub}</p></div>${bricks(rows)}</section>`;

export const page = (title, n, body, { form = false } = {}) =>
  `<section class="page" data-n="${n}"><div class="top"><span>${title}</span><span>${form ? "Print this page" : "builder-os.co.uk"}</span></div><div class="body">${body}</div><div class="foot"><span>Builder OS</span><b>${n}</b></div></section>`;

export const head = (eyebrow, h, lead) => `<div><div class="eyebrow">${eyebrow}</div><h1>${h}</h1></div>${lead ? `<p class="lead">${lead}</p>` : ""}`;
export const say = (label, text) => `<div class="say"><small>${label}</small>${text}</div>`;
export const table = (heads, rows, { right = [], sum = false, widths = [] } = {}) =>
  `<table><thead><tr>${heads.map((x, i) => `<th class="${right.includes(i) ? "r" : ""}" ${widths[i] ? `style="width:${widths[i]}"` : ""}>${x}</th>`).join("")}</tr></thead><tbody>${rows
    .map((r, k) => `<tr class="${sum && k === rows.length - 1 ? "sum" : ""}">${r.map((c, i) => `<td class="${right.includes(i) ? "r" : ""}">${c}</td>`).join("")}</tr>`)
    .join("")}</tbody></table>`;
export const card = (cls, h, b) => `<div class="card ${cls}">${h ? `<h3>${h}</h3>` : ""}${b}</div>`;
export const ul = (cls, items) => `<ul class="${cls}">${items.map((i) => `<li>${i}</li>`).join("")}</ul>`;
export const steps = (items, o = false) =>
  `<div style="display:flex;flex-direction:column;gap:3.6mm">${items.map(([h, b], i) => `<div class="row"><span class="num ${o ? "o" : ""}">${i + 1}</span><div><h3>${h}</h3><p>${b}</p></div></div>`).join("")}</div>`;
export const field = (label, cls = "", style = "") => `<label class="field ${cls}" style="${style}"><span>${label}</span><i></i></label>`;
export const toc = (items) => `<ol class="toc">${items.map(([a, b, c, d]) => `<li><span>${a}</span><b>${b}<small>${c}</small></b><em>${d}</em></li>`).join("")}</ol>`;

export const back = ({ title, body, points, sources }) =>
  `<section class="page" style="background:var(--ink);color:#c9c8c2">${logo}<div style="margin-top:22mm"><h1 style="color:#fff;font-size:34pt">${title}</h1><p style="font-size:13pt;line-height:1.5;margin-top:5mm;max-width:145mm">${body}</p></div>
  <div style="display:flex;flex-direction:column;gap:3mm;margin-top:9mm">${points.map((p) => `<div class="row" style="align-items:center"><span style="flex:none;width:3mm;height:3mm;border-radius:.8mm;background:var(--brand)"></span><div style="color:#fff;font-size:11.4pt">${p}</div></div>`).join("")}</div>
  <div style="margin-top:9mm;font-size:13pt;color:#fff;font-weight:600">Start free at <a href="https://www.builder-os.co.uk/pricing" style="color:#f0936c">www.builder-os.co.uk</a></div>
  <div style="margin-top:auto;border-top:.25mm solid #33322f;padding-top:5mm;font-size:8pt;line-height:1.5;color:#94938d"><p style="color:#c9c8c2;font-weight:600;margin-bottom:1.5mm">Sources and small print</p>${sources}</div></section>`;

export const html = (title, pages) =>
  `<!doctype html><html lang="en-GB"><head><meta charset="utf-8"><title>${title}</title><style>${css}</style></head><body>${pages.join("")}</body></html>`;
export const gbp = (n) => `£${Math.round(n).toLocaleString("en-GB")}`;
