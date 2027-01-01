/**
 * Support helping a customer may only do what's been allowed on purpose. Every server action and data route
 * gets its session from `getActionSession`, which refuses support unless told otherwise; this fails if a new
 * one uses `getSession` instead, or if something is opened up without being added here.
 */
import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { expect, it } from "vitest";

const files = readdirSync("src/app", { recursive: true, encoding: "utf8" })
  .map((f) => join("src/app", f))
  .filter((f) => /\.tsx?$/.test(f) && !/\.test\./.test(f))
  .map((f) => ({ f: f.replaceAll("\\", "/"), text: readFileSync(f, "utf8") }));
const actions = files.filter(({ f, text }) => /^"use server"/m.test(text) || f.endsWith("/route.ts"));

it("no action or route uses a session that support passes through", () => {
  expect(actions.length).toBeGreaterThan(20);
  const loose = actions.filter(({ text }) => /\bgetSession\b/.test(text)).map(({ f }) => f);
  // Counting page views: returns before doing anything for support.
  expect(loose).toEqual(["src/app/shell-actions.ts"]);
  expect(files.find(({ f }) => f === "src/app/shell-actions.ts")!.text.match(/\bgetSession\(\)/g)).toHaveLength(1);
  // requirePermission doesn't refuse support, so only the blank CSV templates may use it.
  expect(actions.filter(({ text }) => /requirePermission/.test(text)).map(({ f }) => f).sort()).toEqual(["src/app/app/clients/import/template/route.ts", "src/app/app/library/import/template/route.ts", "src/app/app/products/import/template/route.ts"]);
});

it("support is only let into setting-up actions", () => {
  const open = actions.filter(({ text }) => /(getActionSession|editor|manager|change)\((support\)|")|"(read|(Added|Drew|Changed|Imported|Put|Created)[^"]*)"\)/.test(text)).map(({ f }) => f.replace("src/app/", ""));
  expect(open.sort()).toEqual([
    "app/clients/actions.ts",
    "app/clients/import-actions.ts",
    "app/floor-plans/actions.ts",
    "app/floor-plans/kitchen-actions.ts",
    "app/library/actions.ts",
    "app/products/actions.ts",
    "app/projects/actions.ts",
    "app/quotes/actions.ts",
    "app/reports/cis/csv/route.ts",
    "app/takeoffs/actions.ts",
    "app/takeoffs/files/[id]/route.ts",
    "shell-actions.ts",
  ]);
  const quotes = files.find(({ f }) => f === "src/app/app/quotes/actions.ts")!.text;
  for (const name of ["sendQuoteToClient", "reviseSentQuote", "recordCancellation", "replyToClient", "removeDraft"]) {
    const from = quotes.indexOf(`function ${name}(`);
    const body = quotes.slice(from, quotes.indexOf("\nexport async function", from + 5));
    expect(from, name).toBeGreaterThan(0);
    expect(body, name).toContain("await editor()");
  }
  // Nothing of a kitchen goes to a client, or is taken away, while support is in.
  const kitchens = files.find(({ f }) => f === "src/app/app/floor-plans/kitchen-actions.ts")!.text;
  for (const name of ["shareKitchenAction", "stopSharingKitchenAction", "deleteRangeAction"]) {
    const from = kitchens.indexOf(`function ${name}(`);
    expect(from, name).toBeGreaterThan(0);
    expect(kitchens.slice(from, kitchens.indexOf("\nexport async function", from + 5) >>> 0), name).not.toMatch(/support/i);
  }
});
