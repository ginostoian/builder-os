"use client";

import { useEffect, useState } from "react";
import type { Sheet, TakeoffDoc } from "@/core/takeoff/doc";
import { fmtMeasure, fmtQty, mainMeasure, measureItem, showScale } from "@/core/takeoff/measure";
import { DEFAULT_SECTION, itemLines } from "@/core/takeoff/quote";
import { markup, measuredSheets, toJpeg } from "./markup";
import { colourOf } from "./paint";

const day = new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "long", year: "numeric", timeZone: "Europe/London" });

/** The marked-up drawings, a page each, then the list of quantities. No rates. Always light. */
export function TakeoffSheets({ company, name, job, updatedAt, doc }: { company: string; name: string; job: string; updatedAt: Date; doc: TakeoffDoc }) {
  const sheets = measuredSheets(doc);
  const items = doc.items.filter((i) => i.shapes.length > 0);
  const sections = [...new Set(items.map((i) => i.section.trim() || DEFAULT_SECTION))];
  const head = (title: string, note: string) => (
    <header className="flex items-start justify-between gap-6 border-b border-hairline pb-3">
      <div>
        <h1 className="text-[17px] font-semibold tracking-[-0.02em]">{name}</h1>
        <p className="text-ink-2">{[job, title].filter(Boolean).join(" · ")}</p>
      </div>
      <div className="text-right">
        <p className="font-medium">{company}</p>
        <p className="text-subtle">{note}</p>
      </div>
    </header>
  );
  const page =
    "light mb-6 rounded-[14px] bg-card p-6 text-ink shadow-ring sm:p-9 print:mb-0 print:break-after-page print:rounded-none print:p-0 print:shadow-none print:last:break-after-auto";
  return (
    <>
      <style>{"@page { size: A4 landscape; margin: 10mm; }"}</style>
      {sheets.map((s) => (
        <section key={s.id} className={page}>
          {head(s.name, showScale(s.scale))}
          <Picture doc={doc} sheet={s} />
          <p className="flex flex-wrap gap-x-4 gap-y-1 text-[11.5px] text-ink-2">
            {items
              .filter((i) => !i.hidden && i.shapes.some((x) => x.sheetId === s.id))
              .map((i) => (
                <span key={i.id} className="flex items-center gap-1.5">
                  <i aria-hidden className="size-2.5 rounded-[2px] print:[print-color-adjust:exact]" style={{ background: colourOf(i) }} />
                  {i.name}
                </span>
              ))}
          </p>
        </section>
      ))}
      <section className={page}>
        {head("Quantities", day.format(updatedAt))}
        {items.length === 0 ? (
          <p className="py-16 text-center text-subtle">Nothing measured yet.</p>
        ) : (
          <table className="mt-3 w-full text-left text-[12.5px]">
            <thead className="text-subtle">
              <tr>
                <th className="py-1.5 font-medium">Measured</th>
                <th className="py-1.5 font-medium">Work</th>
                <th className="py-1.5 text-right font-medium">Waste</th>
                <th className="py-1.5 text-right font-medium">Quantity</th>
              </tr>
            </thead>
            {sections.map((section) => (
              <tbody key={section} className="tabular">
                <tr>
                  <th colSpan={4} className="border-t border-hairline bg-surface-2 px-2 py-1.5 font-semibold">
                    {section}
                  </th>
                </tr>
                {items
                  .filter((i) => (i.section.trim() || DEFAULT_SECTION) === section)
                  .flatMap((i) => {
                    const m = mainMeasure(i.kind);
                    return itemLines(doc, i).map((l, n) => (
                      <tr key={`${i.id}:${n}`} className="border-t border-line break-inside-avoid align-top">
                        <td className="py-1.5 pr-4">
                          {n === 0 && (
                            <>
                              {i.name} <span className="text-subtle">{fmtMeasure(m, measureItem(doc, i).values[m] ?? 0)}</span>
                            </>
                          )}
                        </td>
                        <td className="py-1.5 pr-4">{l.line ? l.name : ""}</td>
                        <td className="py-1.5 text-right text-subtle">{l.line?.waste ? `${l.line.waste}%` : ""}</td>
                        <td className="py-1.5 pl-4 text-right whitespace-nowrap">
                          {fmtQty(l.qty)} {l.unit}
                        </td>
                      </tr>
                    ));
                  })}
              </tbody>
            ))}
          </table>
        )}
        <p className="mt-4 text-[11.5px] text-subtle">Measured from drawings. Quantities include the waste shown. Check sizes on site before ordering or building.</p>
      </section>
    </>
  );
}

function Picture({ doc, sheet }: { doc: TakeoffDoc; sheet: Sheet }) {
  const [state, setState] = useState<{ url: string } | { error: string } | null>(null);
  useEffect(() => {
    let gone = false;
    let url = "";
    void (async () => {
      try {
        // 2800 dots along A4's long side is 240 to the inch: sharp on paper.
        const blob = await toJpeg(await markup(doc, sheet, 2_800), 0.9);
        if (gone) return;
        url = URL.createObjectURL(blob);
        setState({ url });
      } catch (e) {
        if (!gone) setState({ error: (e as Error).message });
      }
    })();
    return () => {
      gone = true;
      if (url) URL.revokeObjectURL(url);
    };
  }, [doc, sheet]);
  if (!state || "error" in state)
    return (
      <p role="status" className="py-24 text-center text-subtle">
        {state ? state.error : "Drawing it up…"}
      </p>
    );
  return (
    // eslint-disable-next-line @next/next/no-img-element -- made in the browser, so there's nothing for the server to resize
    <img
      src={state.url}
      alt={`${sheet.name}, with measurements marked`}
      width={sheet.w}
      height={sheet.h}
      className="mx-auto my-3 block max-h-[75vh] w-full object-contain print:h-[150mm] print:max-h-none"
    />
  );
}
