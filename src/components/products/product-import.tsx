"use client";

import * as React from "react";
import Link from "next/link";
import { Check, Download, FileUp, TriangleAlert } from "lucide-react";
import { importProductsAction, previewProductImportAction, type ProductResult } from "@/app/app/products/actions";
import { Panel } from "@/components/app/app-shell";
import { SectionHeading } from "@/components/app/form-fields";
import { Button } from "@/components/ui/button";
import { MAX_PRODUCT_IMPORT_BYTES, type ProductImportPlan } from "@/core/product-import";
import { cn } from "@/lib/utils";
import { priceText } from "./bits";

const SHOWN = 200;
const many = (n: number) => `${n} ${n === 1 ? "product" : "products"}`;

/** Choose a CSV, see what will happen, then import. Nothing is written until "Import". */
export function ProductImport() {
  const [file, setFile] = React.useState<{ name: string; text: string }>();
  const [plan, setPlan] = React.useState<ProductImportPlan>();
  const [result, setResult] = React.useState<ProductResult<{ added: number; skipped: number; failed: number }>>();
  const [live, setLive] = React.useState(false);
  const [pending, start] = React.useTransition();
  const offline = "That didn't work. Check your connection and try again.";

  const choose = async (f: File | undefined) => {
    setResult(undefined);
    setPlan(undefined);
    setFile(undefined);
    if (!f) return;
    if (/\.xlsx?$|\.numbers$/i.test(f.name)) return setPlan({ ok: false, error: "That's a spreadsheet file. Save it as CSV first: File → Save as (or Download) → CSV." });
    if (f.size > MAX_PRODUCT_IMPORT_BYTES) return setPlan({ ok: false, error: "The file is over 1 MB. Split it into smaller files." });
    const text = await f.text();
    setFile({ name: f.name, text });
    start(async () => setPlan(await previewProductImportAction(text).catch(() => ({ ok: false as const, error: offline }))));
  };

  if (result?.ok) {
    return (
      <Panel className="flex flex-col items-start gap-3 p-6">
        <div className="flex items-center gap-2 text-[15px] font-semibold">
          <Check className="size-4 text-success" />
          Added {many(result.added)}
        </div>
        <p className="text-ink-2">
          {result.skipped > 0 && `${result.skipped} already in your catalogue, so skipped. `}
          {result.failed > 0 && `${result.failed} had problems and weren't added. `}
          Open each one to add its photos.
        </p>
        <Button asChild>
          <Link href="/app/products">See your products</Link>
        </Button>
      </Panel>
    );
  }
  return (
    <div className="flex flex-col gap-4">
      <Panel className="flex flex-col gap-3 p-5">
        <SectionHeading title="1. Prepare your file" hint="A CSV with a heading row. From Excel or Google Sheets: File → Save as (or Download) → CSV." />
        <p className="text-ink-2">
          Only <strong className="font-medium text-ink">name</strong> is needed. You can also have category, price (before VAT), description, brand, code, size, unit, stock, lead time and option.
        </p>
        <p className="text-subtle">For sizes or colours, repeat the name on a row for each one and fill in the option column. Products you already have (same name) are skipped.</p>
        <div>
          <Button variant="secondary" asChild>
            <a href="/app/products/import/template" download>
              <Download className="text-ink-2" />
              Download the template
            </a>
          </Button>
        </div>
      </Panel>
      <Panel className="flex flex-col gap-4 p-5">
        <SectionHeading title="2. Choose the file" />
        <label
          className={cn("flex cursor-pointer flex-col items-center gap-2 rounded-lg border border-dashed border-line px-6 py-8 text-center focus-within:border-ink hover:bg-hover", pending && "pointer-events-none opacity-60")}
          onDragOver={(e) => e.preventDefault()}
          onDrop={(e) => {
            e.preventDefault();
            void choose(e.dataTransfer.files[0]);
          }}
        >
          <FileUp className="size-5 text-subtle" />
          <span className="font-medium">{file ? file.name : "Choose a CSV file or drop it here"}</span>
          <span className="text-subtle">{pending && !plan ? "Checking…" : "Nothing is saved until you press Import."}</span>
          <input type="file" accept=".csv,text/csv" className="sr-only" onChange={(e) => (void choose(e.target.files?.[0]), (e.target.value = ""))} />
        </label>
      </Panel>
      {((plan && !plan.ok) || (result && !result.ok)) && (
        <p role="alert" className="flex items-center gap-2 text-danger">
          <TriangleAlert className="size-4 flex-none" />
          {plan && !plan.ok ? plan.error : result && !result.ok ? result.message : ""}
        </p>
      )}
      {plan?.ok && file && (
        <Panel className="flex flex-col gap-4 p-5">
          <SectionHeading title="3. Check and import" />
          <p className="text-ink-2">
            <span className="font-medium text-ink">{many(plan.counts.new)} to add</span>
            {plan.counts.duplicate > 0 && ` · ${plan.counts.duplicate} already there (skipped)`}
            {plan.counts.error > 0 && <span className="text-danger"> · {plan.counts.error} with problems (skipped)</span>}
            {plan.ignoredColumns.length > 0 && ` · Ignoring columns: ${plan.ignoredColumns.join(", ")}`}
          </p>
          <div className="max-h-[420px] overflow-auto rounded-lg shadow-ring">
            <table className="w-full min-w-[560px] text-left">
              <thead className="sticky top-0 bg-surface text-[12px] text-subtle">
                <tr>
                  {["Row", "Product", "Category", "Price", ""].map((h) => (
                    <th key={h} className="px-3 py-2 font-medium">{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {plan.rows.slice(0, SHOWN).map((r) => (
                  <tr key={r.line} className="border-t border-hairline align-top">
                    <td className="px-3 py-2 text-subtle tabular">{r.line}</td>
                    <td className="px-3 py-2">
                      {r.name || "–"}
                      {r.status === "new" && r.value.options.length > 0 && <span className="text-subtle"> · {r.value.options.length} options</span>}
                    </td>
                    <td className="px-3 py-2 text-ink-2">{r.status === "new" ? r.value.category : ""}</td>
                    <td className="px-3 py-2 text-ink-2 tabular">{r.status === "new" ? priceText(r.value) : ""}</td>
                    <td className={cn("px-3 py-2", r.status === "error" ? "text-danger" : r.status === "duplicate" ? "text-subtle" : "text-success")}>{r.status === "new" ? "Will be added" : r.status === "duplicate" ? "Already there" : `${r.errors.join(". ")}.`}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {plan.rows.length > SHOWN && <p className="text-subtle">Showing the first {SHOWN} of {plan.rows.length}.</p>}
          <label className="flex cursor-pointer items-start gap-2.5">
            <input type="checkbox" className="mt-0.5 size-4 accent-(--brand)" checked={live} onChange={(e) => setLive(e.target.checked)} />
            <span>
              <span className="font-medium">Show them in the catalogue straight away</span>
              <span className="block text-[12px] text-subtle">Otherwise they come in as drafts, so you can add photos first.</span>
            </span>
          </label>
          <div>
            <Button disabled={pending || plan.counts.new === 0} onClick={() => start(async () => setResult(await importProductsAction(file.text, live).catch(() => ({ ok: false as const, message: offline }))))}>
              {pending ? "Importing…" : `Import ${many(plan.counts.new)}`}
            </Button>
          </div>
        </Panel>
      )}
    </div>
  );
}
