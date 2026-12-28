/**
 * Builds the free guides: node scripts/guides/build.mjs [name]
 * Needs Playwright with Chromium (not a project dependency: NODE_PATH=$(npm root -g) finds a global one).
 * Writes PDFs to /downloads and page pictures for the website to /public/guides. Stops if anything runs off a page.
 */
import { mkdirSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { html } from "./kit.mjs";

const { chromium } = createRequire(import.meta.url)("playwright");
const root = join(dirname(fileURLToPath(import.meta.url)), "../..");
const only = process.argv[2];
const guides = {};
for (const name of ["pricing", "get-paid", "first-call"])
  if (!only || only === name) Object.assign(guides, await import(`./${name}.mjs`).then((m) => ({ [name]: Object.values(m) })));

const browser = await chromium.launch();
const tab = await browser.newPage({ viewport: { width: 794, height: 1123 }, deviceScaleFactor: 2 });
let bad = 0;
for (const list of Object.values(guides))
  for (const g of list) {
    await tab.setContent(html(g.title, g.pages), { waitUntil: "load" });
    await tab.evaluate(() => (window.scrollTo(0, 0), document.fonts.ready.then(() => undefined)));
    // Roomy pages get a little more air between blocks, never less than the design's.
    await tab.evaluate(() => {
      for (const p of document.querySelectorAll(".page")) {
        const body = p.querySelector(".body");
        if (!body || body.dataset.fixed) continue;
        const floor = p.querySelector(".foot").getBoundingClientRect().top - 24;
        for (let gap = 5.2; gap <= 8.4; gap += 0.2) {
          const was = body.style.gap;
          body.style.gap = `${gap}mm`;
          if (Math.max(...[...body.children].map((c) => c.getBoundingClientRect().bottom)) > floor) {
            body.style.gap = was;
            break;
          }
        }
      }
    });
    const over = await tab.evaluate(() =>
      [...document.querySelectorAll(".page")].map((p, i) => {
        const r = p.getBoundingClientRect();
        const foot = p.querySelector(".foot")?.getBoundingClientRect().top ?? r.bottom - 30;
        const kids = [...p.querySelectorAll(".body *, .page > div:not(.brick):not(.foot) *")].map((e) => e.getBoundingClientRect());
        const wide = [...p.querySelectorAll("*")].filter(
          (e) => !e.closest(".brick") && e.scrollWidth > e.clientWidth + 2 && e.clientWidth > 0 && getComputedStyle(e).display !== "inline",
        ).length;
        return { page: i + 1, spare: Math.round(foot - Math.max(0, ...kids.map((k) => k.bottom))), wide };
      }),
    );
    console.log(g.file, over.map((o) => `${o.page}:${o.spare}${o.wide ? `(wide ${o.wide})` : ""}`).join(" "));
    bad += over.filter((o) => o.spare < 6 || o.wide).length;
    const pdf = await tab.pdf({ preferCSSPageSize: true, printBackground: true, tagged: true, outline: false });
    writeFileSync(join(root, "downloads", g.file), pdf);
    if (g.preview) {
      const dir = join(root, "public/guides", g.preview.dir);
      mkdirSync(dir, { recursive: true });
      const pages = tab.locator(".page");
      for (const n of g.preview.pages) await pages.nth(n - 1).screenshot({ path: join(dir, `page-${n}.png`) });
    }
  }
await browser.close();
if (bad) {
  console.error(`${bad} page(s) run over or are too wide.`);
  process.exit(1);
}
