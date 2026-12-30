"use client";

import * as React from "react";
import { BrickWall, Check, ChevronLeft, FileSpreadsheet, Grid2x2X, Hash, MousePointer2, Printer, Redo2, Ruler, Scaling, Slash, SquareDashed, Undo2 } from "lucide-react";
import { TakeoffEditor } from "@/components/takeoff/editor";
import { QuantitiesPanel, type PanelData } from "@/components/takeoff/item-panel";
import { colourOf } from "@/components/takeoff/paint";
import { SheetsPanel } from "@/components/takeoff/sheets-panel";
import { Button } from "@/components/ui/button";
import type { Pt } from "@/core/floorplan/geometry";
import { emptyTakeoff, newItem, type Item, type Shape, type Sheet, type TakeoffDoc } from "@/core/takeoff/doc";
import { fmtMeasure } from "@/core/takeoff/measure";
import { STARTER_SETS } from "@/core/takeoff/sets";
import { cn } from "@/lib/utils";

/** An invented extension, in millimetres: 1 unit of the page is 1 mm, so the sizes below are the real ones. */
const W = 6000;
const D = 4250;
const box = (x: number, y: number, w: number, h: number): Pt[] => [
  { x, y },
  { x: x + w, y },
  { x: x + w, y: y + h },
  { x, y: y + h },
];
const FILE = "00000000-0000-4000-8000-000000000000";
const RATES: Record<string, number> = { "Plasterboard walls": 1850, "Skim walls": 1400, "Paint walls": 950, Skirting: 1200 };
const serviceId = (i: number) => `00000000-0000-4000-8000-00000000000${i + 1}`;
const names = Object.keys(RATES);

function demo(): TakeoffDoc {
  const sheet = (id: string, name: string, ready: boolean): Sheet => ({
    id,
    name,
    fileId: FILE,
    page: 1,
    w: 10_000,
    h: 10_000,
    scale: { mm: 1, how: "ratio", ratio: 50 },
    check: ready ? { stated: D, measured: D } : null,
    prev: null,
  });
  const shape = (id: string, points: Pt[], change: Partial<Shape> = {}): Shape => ({ id, sheetId: "ground", points, holes: [], closed: true, check: false, ...change });
  const wall = STARTER_SETS.find((s) => s.id === "wall-finish")!;
  return {
    ...emptyTakeoff(),
    sheets: [sheet("ground", "Ground floor", true), sheet("roof", "Roof plan", true), sheet("section", "Section A-A", true)],
    items: [
      newItem("area", "Kitchen floor", 0, { id: "floor", section: "Kitchen", shapes: [shape("f1", box(0, 0, W, D), { holes: [box(2000, 1300, 2400, 1100)] })] }),
      newItem("wall", "Kitchen walls", 1, {
        id: "walls",
        section: "Kitchen",
        shapes: [shape("w1", box(0, 0, W, D))],
        openings: [{ id: "o1", name: "Bifold doors", w: 3000, h: 2100, n: 1, floor: true }],
        lines: wall.lines.map((l) => ({ ...l, serviceId: names.includes(l.name) ? serviceId(names.indexOf(l.name)) : null })),
      }),
    ],
  };
}

const DATA: PanelData = {
  library: names.map((name, i) => ({
    id: serviceId(i),
    kind: "service",
    category: "Plastering",
    name,
    description: null,
    unit: name === "Skirting" ? "m" : "m²",
    ratePence: RATES[name],
    defaultMarkupBps: null,
  })) as PanelData["library"],
  prices: true,
  sets: [],
  setSets: () => {},
};

const path = (p: Pt[]) => `M${p.map((q) => `${q.x} ${q.y}`).join("L")}Z`;

function Label({ x, y, item, text }: { x: number; y: number; item: Item; text: string }) {
  const w = Math.max(item.name.length, text.length) * 128 + 260;
  return (
    <g fontSize={215} textAnchor="middle" fontWeight={600}>
      <rect x={x - w / 2} y={y - 300} width={w} height={600} rx={95} fill="#fff" stroke={colourOf(item)} strokeWidth={18} />
      <text x={x} y={y - 60} fill={colourOf(item)}>
        {item.name}
      </text>
      <text x={x} y={y + 200} fill="#3f3f46">
        {text}
      </text>
    </g>
  );
}

const Size = ({ x, y, children }: { x: number; y: number; children: string }) => (
  <text x={x} y={y} fontSize={190} fill="#3f3f46" textAnchor="middle">
    {children}
  </text>
);

/** The takeoff editor in product shots: the real panels and sums, over an invented drawing. */
export function TakeoffDemoScreen() {
  const [ed] = React.useState(() => {
    const e = new TakeoffEditor(demo());
    e.selection = { itemId: "walls", shapeId: "w1", corner: -1 };
    return e;
  });
  const panel = React.useRef<HTMLDivElement>(null);
  // Scrolled to the priced work: one wall, four trades.
  React.useLayoutEffect(() => {
    for (const el of panel.current?.querySelectorAll<HTMLElement>(".overflow-auto") ?? []) el.scrollTop = el.scrollHeight;
  }, []);
  const [floor, walls] = ed.doc.items;
  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <header className="flex h-[52px] flex-none items-center gap-2 border-b border-hairline px-4">
        <ChevronLeft className="size-4 text-ink-2" />
        <div className="text-[14px] font-semibold tracking-[-0.01em]">Rear extension</div>
        <span className="px-1.5 text-[12.5px] text-subtle">Sarah Okafor</span>
        <span className="flex items-center gap-1 text-[12px] text-subtle">
          <Check className="size-3.5" />
          Saved
        </span>
        <span className="flex-1" />
        <Button>
          <FileSpreadsheet />
          Send to a quote
        </Button>
        <Button variant="secondary">
          <Printer />
          Print or PDF
        </Button>
      </header>
      <div className="flex min-h-0 flex-1">
        <div className="flex w-[196px] flex-none flex-col border-r border-hairline bg-surface">
          <SheetsPanel ed={ed} onAdd={() => {}} onRevise={() => {}} />
        </div>
        <div className="relative min-w-0 flex-1 overflow-hidden bg-white">
          <div className="absolute inset-x-0 top-3 z-10 flex justify-center">
            <div className="flex items-center gap-0.5 rounded-xl bg-card p-1 shadow-pop">
              {[MousePointer2, Scaling, SquareDashed, BrickWall, Slash, Hash, Grid2x2X, Ruler, Undo2, Redo2].map((Icon, i) => (
                <span key={i} className={cn("flex size-9 items-center justify-center rounded-lg", i === 3 ? "bg-ink text-on-ink" : "text-ink-2")}>
                  <Icon className="size-4" />
                </span>
              ))}
            </div>
          </div>
          <svg viewBox="-900 -4700 8300 10900" className="size-full">
            <g fill="none" stroke="#18181b" strokeWidth={26}>
              <path d={path(box(-300, -4300, 9300, 4000))} />
              <path d={path(box(0, -4000, 4000, 3700))} />
              <path d={path(box(4100, -4000, 4600, 3700))} />
              <path d={path(box(-300, -300, W + 600, D + 600))} />
              <path d={path(box(0, 0, W, D))} />
              <path d={path(box(2000, 1300, 2400, 1100))} strokeWidth={16} />
              <path d={path(box(1500, D, 3000, 300))} strokeWidth={16} />
              <path
                d={`M2500 ${D}V${D + 300}M3500 ${D}V${D + 300}M0 ${D + 750}H${W}M-60 ${D + 810}l120-120M${W - 60} ${D + 810}l120-120M${W + 750} 0V${D}M${W + 690} 60l120-120M${W + 690} ${D + 60}l120-120`}
                strokeWidth={14}
              />
            </g>
            <Size x={W / 2} y={D + 1030}>
              6000
            </Size>
            <Size x={W + 1080} y={D / 2}>
              4250
            </Size>
            <Size x={2000} y={-2400}>
              LIVING ROOM
            </Size>
            <Size x={5600} y={-2400}>
              HALL
            </Size>
            <path
              d={floor.shapes.map((s) => path(s.points) + s.holes.map(path).join("")).join("")}
              fillRule="evenodd"
              fill={colourOf(floor)}
              fillOpacity={0.16}
              stroke={colourOf(floor)}
              strokeWidth={30}
            />
            <path d={path(walls.shapes[0].points)} fill="none" stroke={colourOf(walls)} strokeWidth={110} strokeLinejoin="round" strokeOpacity={0.85} />
            {walls.shapes[0].points.map((p) => (
              <circle key={`${p.x}:${p.y}`} cx={p.x} cy={p.y} r={95} fill="#fff" stroke={colourOf(walls)} strokeWidth={36} />
            ))}
            <Label x={W / 2} y={3330} item={floor} text={fmtMeasure("area", ed.measure(floor).values.area ?? 0)} />
            <Label x={W / 2} y={0} item={walls} text={fmtMeasure("length", ed.measure(walls).values.length ?? 0)} />
          </svg>
        </div>
        <div ref={panel} className="flex w-[300px] flex-none flex-col overflow-hidden border-l border-hairline bg-surface">
          <QuantitiesPanel ed={ed} data={DATA} />
        </div>
      </div>
    </div>
  );
}
