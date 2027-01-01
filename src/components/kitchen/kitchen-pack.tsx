"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { ChevronLeft } from "lucide-react";
import { formatLength, grow } from "@/core/floorplan/geometry";
import type { PlanDoc } from "@/core/floorplan/plan";
import { buildScene, planBounds } from "@/core/floorplan/scene";
import type { Shape } from "@/core/floorplan/shapes";
import { topType, TAPS, unitType } from "@/core/kitchen/catalogue";
import { wallViews } from "@/core/kitchen/elevation";
import { HANDLES, SPLASHES } from "@/core/kitchen/finishes";
import { checkKitchen } from "@/core/kitchen/checks";
import type { Kitchen, Unit } from "@/core/kitchen/model";
import { frontName, PART_GROUPS, type Part } from "@/core/kitchen/parts";
import { kitchenOf } from "@/core/kitchen/place";
import { inkOn } from "@/core/products";
import { formatGBP } from "@/core/money";
import { PrintButton } from "@/components/app/costs/print-button";
import { ShapesSvg } from "@/components/floorplan/plan-svg";
import { CompanyMark } from "@/components/portal/quote-document";
import { WallSvg } from "./elevation-svg";
import { problemCount } from "./problems";
import { swatchStyle } from "./swatch-style";

type Company = { name: string; tradingName: string | null; logoUrl: string | null; brandColour: string | null; phone: string | null; email: string | null };
/** `sell`: the price to the client, or null if it has none. Costs never reach this page. */
export type PackPart = Part & { sell: number | null };
type Picture = { label: string; src: string };

/** Rows of the list that fit on one page, in two columns. */
const ROWS = 67;
const day = new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "long", year: "numeric", timeZone: "Europe/London" });

/** A bigger worry than it looks: a page that overflows pushes every page after it out of step. So long lists are split by rows. */
function split<T extends object>(rows: T[], size: number): T[][] {
  const out: T[][] = [];
  for (let i = 0; i < rows.length; ) {
    let end = Math.min(i + size, rows.length);
    // A heading goes with what it's heading.
    if (end - i > 1 && end < rows.length && "heading" in rows[end - 1]) end--;
    out.push(rows.slice(i, end));
    i = end;
  }
  return out;
}

function finishes(k: Kitchen): { name: string; value: string; look: React.CSSProperties }[] {
  const s = k.style;
  const splash = s.splash.kind === "none" ? null : (s.splash.surface ?? s.worktop);
  return [
    { name: "Doors", value: frontName(s.fronts.base), look: swatchStyle(s.fronts.base) },
    ...(["wall", "tall", "island"] as const).flatMap((p) => (s.fronts[p] ? [{ name: { wall: "Wall unit doors", tall: "Tall unit doors", island: "Island doors" }[p], value: frontName(s.fronts[p]!), look: swatchStyle(s.fronts[p]!) }] : [])),
    { name: "Handles", value: s.handle.style === "push" ? "Push to open" : `${HANDLES.find((h) => h.id === s.handle.style)?.label ?? ""}, ${s.handle.name.toLowerCase()}`, look: { background: s.handle.colour } },
    { name: "Worktop", value: `${s.worktop.name}, ${s.worktop.t} mm`, look: swatchStyle(s.worktop) },
    ...(s.islandTop ? [{ name: "Island worktop", value: `${s.islandTop.name}, ${s.islandTop.t} mm`, look: swatchStyle(s.islandTop) }] : []),
    ...(splash ? [{ name: "Splashback", value: `${SPLASHES.find((x) => x.id === s.splash.kind)?.label}, ${splash.name}`, look: swatchStyle(splash) }] : []),
    { name: "Floor", value: s.floor.name, look: swatchStyle(s.floor) },
    { name: "Inside the cabinets", value: s.carcass.name, look: swatchStyle(s.carcass) },
  ];
}

const details = (k: Kitchen, u: Unit) =>
  [
    `${u.w} × ${u.h} × ${u.d} mm`,
    topType(u.top)?.label,
    u.tap && u.top?.startsWith("sink") ? TAPS.find((t) => t.id === u.tap)?.label : null,
    u.glass ? "glass doors" : null,
    u.front ? frontName(u.front) : null,
  ]
    .filter(Boolean)
    .join(", ");

/** The plan with a number on each unit, matching the wall views and the list. */
function NumberedPlan({ doc, numbers }: { doc: PlanDoc; numbers: Map<string, number> }) {
  const b = planBounds(doc);
  if (!b) return null;
  const scale = Math.max(b.w / 950, b.h / 500);
  const k = kitchenOf(doc);
  const labels: Shape[] = k.units.flatMap((u): Shape[] => {
    const n = numbers.get(u.id);
    if (!n) return [];
    // Wall units sit over base units, so their numbers go nearer the wall.
    const back = unitType(u.type).mount === "wall" ? -u.d * 0.2 : u.d * 0.22;
    const r = (u.r * Math.PI) / 180;
    const at = { x: u.x - Math.sin(r) * back, y: u.y + Math.cos(r) * back };
    return [
      { k: "ellipse", ...at, rx: 8.5 * scale, ry: 8.5 * scale, fill: "paper", stroke: "line", width: scale },
      { k: "text", ...at, text: String(n), px: 9.5, tone: "text", bold: true },
    ];
  });
  return <ShapesSvg shapes={[...buildScene({ doc, dimensions: true, scale }), ...labels]} box={grow(b, 30 * scale)} scale={scale} className="block size-full" title="The kitchen from above, with measurements" />;
}

/** The whole design on paper: A4 landscape, in the company's colours. The 3D pictures are drawn here in the browser. */
export function KitchenPack({ back, company, name, job, date, doc, parts, canPrice }: { back: string; company: Company; name: string; job: string; date: Date; doc: PlanDoc; parts: PackPart[]; canPrice: boolean }) {
  const [pictures, setPictures] = useState<Picture[] | null>(null);
  const [failed, setFailed] = useState(false);
  const [prices, setPrices] = useState(false);
  const k = kitchenOf(doc);
  const walls = useMemo(() => wallViews(doc, k), [doc, k]);
  const numbers = useMemo(() => {
    const all = new Map<string, number>();
    for (const v of walls) for (const { unit } of v.units) if (!all.has(unit.id)) all.set(unit.id, all.size + 1);
    return all;
  }, [walls]);

  useEffect(() => {
    let gone = false;
    const host = document.createElement("div");
    host.style.cssText = "position:fixed;left:-4000px;top:0;width:1200px;height:750px;pointer-events:none";
    host.setAttribute("aria-hidden", "true");
    document.body.append(host);
    void (async () => {
      try {
        const { KitchenStage } = await import("./three/stage");
        if (gone) return;
        const stage = new KitchenStage(host, {});
        stage.setDoc(doc);
        const views = stage.views().filter((v) => v.id !== "top");
        const src = await stage.pictures(views, 1_800, 1_120);
        stage.dispose();
        if (!gone) setPictures(views.map((v, i) => ({ label: v.label, src: src[i] })).filter((p) => p.src));
      } catch {
        if (!gone) setFailed(true);
      }
    })();
    return () => {
      gone = true;
      host.remove();
    };
  }, [doc]);

  const colour = company.brandColour ?? "#10100f";
  const who = company.tradingName ?? company.name;
  const shown = pictures ?? [];
  const list = PART_GROUPS.flatMap((g): ({ heading: string } | PackPart)[] => {
    const mine = parts.filter((p) => p.group === g);
    return mine.length ? [{ heading: g }, ...mine] : [];
  });
  const total = parts.reduce((n, p) => n + (p.sell ?? 0), 0);
  const priced = canPrice && parts.some((p) => p.sell !== null);

  const problems = checkKitchen(doc, kitchenOf(doc)).filter((c) => c.serious);
  const pages: { title: string; body: React.ReactNode }[] = [
    ...split(shown.slice(1), 2).map((two) => ({
      title: "3D views",
      body: (
        <div className={two.length > 1 ? "grid h-full grid-cols-2 items-center gap-[6mm]" : "flex h-full items-center justify-center"}>
          {two.map((p) => (
            <figure key={p.label}>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={p.src} alt={p.label} className={two.length > 1 ? "w-full rounded-[2mm]" : "h-[140mm] rounded-[2mm]"} />
              <figcaption className="mt-[2mm] text-[9pt] text-[#55534d]">{p.label}</figcaption>
            </figure>
          ))}
        </div>
      ),
    })),
    { title: "Plan", body: <NumberedPlan doc={doc} numbers={numbers} /> },
    ...walls.map((v) => ({
      title: v.label,
      body: (
        <div className="flex h-full flex-col gap-[3mm]">
          <WallSvg doc={doc} k={k} view={v} width={980} height={430} numbers={numbers} className="block min-h-0 w-full flex-1" />
          <ol className="grid flex-none grid-cols-3 gap-x-[6mm] text-[7.5pt] leading-[1.35]">
            {v.units.map(({ unit }) => (
              <li key={unit.id} className="flex gap-[1.5mm] border-t border-[#e4e2dd] py-[0.7mm]">
                <b className="w-[5mm] flex-none tabular">{numbers.get(unit.id)}</b>
                <span>
                  {unitType(unit.type).label}, {details(k, unit)}
                </span>
              </li>
            ))}
          </ol>
        </div>
      ),
    })),
    {
      title: "Finishes",
      body: (
        <div className="grid h-full grid-cols-4 content-start gap-[6mm] pt-[4mm]">
          {finishes(k).map((f) => (
            <div key={f.name}>
              <div className="h-[36mm] rounded-[2mm] shadow-[inset_0_0_0_0.2mm_rgba(20,20,18,0.15)]" style={f.look} />
              <p className="mt-[2mm] text-[8pt] text-[#6b6962]">{f.name}</p>
              <p className="text-[10pt] leading-tight font-medium">{f.value}</p>
            </div>
          ))}
        </div>
      ),
    },
    ...split(list, ROWS - 1).map((rows, page, all) => ({
      title: "Everything in your kitchen",
      body: (
        <div className="h-full columns-2 gap-[8mm] text-[8pt] [column-fill:auto]">
          {rows.map((r, i) =>
            "heading" in r ? (
              <h3 key={i} className="h-[5.1mm] truncate pt-[1mm] text-[8.5pt] leading-[4mm] font-semibold break-after-avoid">{r.heading}</h3>
            ) : (
              <p key={i} className="flex h-[5.1mm] items-center gap-[2mm] border-b border-[#e9e7e2]">
                <span className="min-w-0 flex-1 truncate">
                  {r.name}
                  {r.detail && <span className="text-[#6b6962]">, {r.detail}</span>}
                </span>
                <span className="flex-none tabular">{r.unit === "each" ? r.qty : `${r.qty.toFixed(2)} ${r.unit}`}</span>
                {prices && <span className="w-[17mm] flex-none text-right tabular">{r.sell === null ? "" : formatGBP(r.sell)}</span>}
              </p>
            ),
          )}
          {prices && page === all.length - 1 && (
            <p className="flex h-[5.1mm] items-center justify-between text-[9pt] font-semibold">
              Total before VAT, for the lines with a price <span className="tabular">{formatGBP(total)}</span>
            </p>
          )}
        </div>
      ),
    })),
  ];
  const sheet = "light relative mx-auto mb-6 flex h-[210mm] w-[297mm] flex-col overflow-hidden bg-white text-[#10100f] shadow-ring print:mb-0 print:shadow-none print:break-after-page last:print:break-after-auto";
  return (
    <div className="min-h-screen bg-muted dark:bg-background print:bg-white">
      <style>{"@page { size: A4 landscape; margin: 0; } @media print { html, body { background: #fff; } * { print-color-adjust: exact; -webkit-print-color-adjust: exact; } }"}</style>
      <header className="sticky top-0 z-10 flex h-[60px] items-center gap-3 border-b border-hairline bg-card px-4 text-[13.5px] sm:px-10 print:hidden">
        <Link href={back} className="flex min-w-0 items-center gap-1 text-ink-2 hover:text-ink">
          <ChevronLeft className="size-4 flex-none" />
          <span className="truncate">{name}</span>
        </Link>
        <span className="flex-1" />
        {priced && (
          <label className="flex cursor-pointer items-center gap-2">
            <input type="checkbox" className="size-4 accent-(--brand)" checked={prices} onChange={(e) => setPrices(e.target.checked)} />
            Show prices
          </label>
        )}
        {pictures || failed ? <PrintButton /> : <span role="status" className="text-subtle">Drawing the 3D pictures…</span>}
      </header>
      {failed && <p role="alert" className="bg-danger-soft px-4 py-2 text-center text-[13px] text-danger print:hidden">This browser can&apos;t draw 3D, so the pictures are missing. The plans and lists are all here. Try Chrome, Edge or Safari on another device for the full pack.</p>}
      {problems.length > 0 && (
        <p role="alert" className="bg-danger-soft px-4 py-2 text-center text-[13px] text-danger print:hidden">
          This kitchen has {problemCount(problems.length)}, such as: {problems[0].text} <Link href={back} className="underline underline-offset-2">Put it right first</Link>
        </p>
      )}
      <main className="overflow-x-auto py-6 print:overflow-visible print:p-0">
        <section className={sheet}>
          <div className="relative min-h-0 flex-1 bg-[#e9ecee]">
            {shown[0] ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={shown[0].src} alt={name} className="size-full object-cover" />
            ) : (
              !failed && <p className="flex size-full items-center justify-center text-[#55534d]">Drawing the 3D pictures…</p>
            )}
          </div>
          <div className="flex h-[52mm] flex-none items-end justify-between gap-[10mm] px-[14mm] pb-[11mm]" style={{ background: colour, color: inkOn(colour) }}>
            <div className="min-w-0">
              <h1 className="line-clamp-2 text-[28pt] leading-[1.08] font-semibold tracking-[-0.03em]">{name}</h1>
              <p className="mt-[2mm] text-[11pt] opacity-85">{[job, day.format(date)].filter(Boolean).join(" · ")}</p>
            </div>
            <div className="flex flex-none flex-col items-end gap-[2mm] text-[10pt]">
              <span className="rounded-[2mm] bg-white p-[2mm]">
                <CompanyMark company={company} />
              </span>
              <p className="font-semibold">{who}</p>
              <p className="opacity-85">{[company.phone, company.email].filter(Boolean).join(" · ")}</p>
            </div>
          </div>
        </section>
        {pages.map((p, i) => (
          <section key={i} className={sheet}>
            <div className="h-[2.5mm] flex-none" style={{ background: colour }} />
            <header className="flex flex-none items-baseline justify-between px-[14mm] pt-[7mm] pb-[3mm]">
              <h2 className="text-[17pt] font-semibold tracking-[-0.02em]">{p.title}</h2>
              <p className="text-[8.5pt] text-[#6b6962]">{name}</p>
            </header>
            <div className="min-h-0 flex-1 px-[14mm]">{p.body}</div>
            <footer className="flex flex-none justify-between px-[14mm] pt-[3mm] pb-[7mm] text-[7.5pt] text-[#6b6962]">
              <span>{who}</span>
              <span>Sizes in millimetres. Ceiling {formatLength(doc.settings.ceiling)}. Check every size on site before ordering. Real colours can differ.</span>
              <span className="tabular">
                {i + 2} of {pages.length + 1}
              </span>
            </footer>
          </section>
        ))}
      </main>
    </div>
  );
}
