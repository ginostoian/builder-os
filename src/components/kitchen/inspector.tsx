"use client";

import { useState } from "react";
import { ArrowDown, ArrowLeft, ArrowRight, ArrowUp, CircleCheck, Copy, FlipHorizontal2, RotateCw, Trash2 } from "lucide-react";
import { turn } from "@/core/floorplan/geometry";
import { INSIDES, TAPS, TOPS, unitType } from "@/core/kitchen/catalogue";
import type { Check as Found } from "@/core/kitchen/checks";
import { LAYOUTS } from "@/core/kitchen/fronts";
import { KITCHEN_LAYOUTS, autoKitchen, layoutNeedsRoom } from "@/core/kitchen/layouts";
import type { Unit } from "@/core/kitchen/model";
import { kitchenRoom, totals, type PricedPart } from "@/core/kitchen/parts";
import { nudge, resizeUnit } from "@/core/kitchen/place";
import { hasWorktop, frontOf, handleOf } from "@/core/kitchen/tops";
import type { KitchenRange } from "@/core/kitchen/share";
import { edgeBehind } from "@/core/kitchen/space";
import { formatGBP } from "@/core/money";
import { Chips, Commit, Heading, Size } from "@/components/floorplan/inspector";
import { control } from "@/components/app/form-fields";
import { Button } from "@/components/ui/button";
import { useKitchen, type KitchenEditor } from "./editor";
import { UnitThumb } from "./elevation-svg";
import { Problem, problemCount } from "./problems";
import { FrontPicker, HandlePicker } from "./style-panel";

function Pick({ label, value, options, onChange }: { label: string; value: string; options: { value: string; label: string }[]; onChange: (v: string) => void }) {
  return (
    <label className="flex flex-col gap-1">
      <span className="text-[12px] text-ink-2">{label}</span>
      <select className={control} value={value} onChange={(e) => onChange(e.target.value)}>
        {options.map((o) => (
          <option key={o.value} value={o.value}>
            {o.label}
          </option>
        ))}
      </select>
    </label>
  );
}
const Check = ({ label, on, set }: { label: string; on: boolean; set: (v: boolean) => void }) => (
  <label className="flex cursor-pointer items-center justify-between gap-3 text-[12.5px]">
    {label}
    <input type="checkbox" className="size-4 accent-(--brand)" checked={on} onChange={(e) => set(e.target.checked)} />
  </label>
);

function UnitPanel({ ed, u, ranges, checks }: { ed: KitchenEditor; u: Unit; ranges: KitchenRange[]; checks: Found[] }) {
  const t = unitType(u.type);
  const k = ed.kitchen;
  const range = ranges.find((r) => r.id === k.rangeId) ?? null;
  const set = (change: Partial<Unit>, key?: string) => ed.patch(u.id, change, key);
  const resize = (size: Partial<Pick<Unit, "w" | "d" | "h">>) => ed.commit(resizeUnit(ed.saved, k, u.id, size));
  const tops = TOPS.filter((x) => (u.top === "sink-belfast" ? x.id === "sink-belfast" : x.id !== "sink-belfast"));
  const topped = t.mount === "base" && !t.bare && !t.corner && t.layout !== "fill" && !["dishwasher-built", "washer-built", "fridge-under"].includes(u.type);
  const sink = u.top?.startsWith("sink");
  const doors = !t.bare && t.layout !== "fill" && t.layout !== "panel";
  const behind = edgeBehind(ed.edges, u);
  const mine = checks.filter((c) => c.units.includes(u.id));
  const wide = t.widths.includes(u.w) ? t.widths : [...t.widths, u.w].sort((a, b) => a - b);
  return (
    <>
      <div className="flex items-start gap-3">
        <UnitThumb u={u} k={k} className="size-16 flex-none rounded-lg bg-card p-1 shadow-ring" />
        <div className="min-w-0 pt-1">
          <Heading title={t.label} hint={`${u.w} × ${u.h} × ${u.d} mm`} />
        </div>
      </div>
      {mine.length > 0 && (
        <ul className="flex flex-col gap-1.5" aria-label="Problems with this unit">
          {mine.map((c) => (
            <Problem key={c.id} ed={ed} doc={ed.saved} check={c} />
          ))}
        </ul>
      )}
      <div className="grid grid-cols-4 gap-1">
        <Button variant="secondary" size="icon" className="w-full" aria-label="Copy it beside this one" title="Copy it beside this one" onClick={ed.duplicate}>
          <Copy />
        </Button>
        <Button variant="secondary" size="icon" className="w-full" aria-label="Turn it round" title="Turn it round" onClick={() => set({ r: turn(u.r + 90) })}>
          <RotateCw />
        </Button>
        <Button variant="secondary" size="icon" className="w-full" aria-label={t.corner ? "Swap which side the corner is" : "Hinge on the other side"} title={t.corner ? "Swap which side the corner is" : "Hinge on the other side"} onClick={() => set({ flip: !u.flip })}>
          <FlipHorizontal2 />
        </Button>
        <Button variant="destructive" size="icon" className="w-full" aria-label="Delete it" title="Delete it" onClick={ed.remove}>
          <Trash2 />
        </Button>
      </div>
      {wide.length > 1 && <Chips label="Width (mm)" options={wide.map((w) => ({ value: w, label: String(w) }))} value={u.w} onChange={(w) => resize({ w })} />}
      {(t.heights?.length ?? 0) > 1 && <Chips label="Height (mm)" options={[...new Set([...t.heights!, u.h])].sort((a, b) => a - b).map((h) => ({ value: h, label: String(h) }))} value={u.h} onChange={(h) => resize({ h })} />}
      {(t.depths?.length ?? 0) > 1 && <Chips label="Depth (mm)" options={[...new Set([...t.depths!, u.d])].sort((a, b) => a - b).map((d) => ({ value: d, label: String(d) }))} value={u.d} onChange={(d) => resize({ d })} />}
      <details>
        <summary className="cursor-pointer text-[12px] text-ink-2 hover:text-ink">Any other size, or move it</summary>
        <div className="mt-2.5 grid grid-cols-2 gap-2.5">
          <Size label="Width" value={u.w} min={10} max={3_000} onChange={(w) => resize({ w })} />
          <Size label="Depth" value={u.d} min={10} max={1_500} onChange={(d) => resize({ d })} />
          {t.mount !== "base" && <Size label="Height" value={u.h} min={10} max={3_000} onChange={(h) => resize({ h })} />}
          {t.mount === "wall" && <Size label="From the floor" value={u.z ?? k.heights.wall} min={300} max={3_500} onChange={(z) => set({ z: z === k.heights.wall ? undefined : z })} />}
          <div className="col-span-2 flex gap-1" role="group" aria-label="Move by 10 mm">
            {([["left", -10, 0, ArrowLeft], ["right", 10, 0, ArrowRight], ["up", 0, -10, ArrowUp], ["down", 0, 10, ArrowDown]] as const).map(([name, x, y, Icon]) => (
              <Button key={name} variant="secondary" size="icon" className="flex-1" aria-label={`Move ${name} on the plan by 10 mm`} onClick={() => ed.commit(nudge(k, [u.id], { x, y }), `nudge-${u.id}`)}>
                <Icon />
              </Button>
            ))}
          </div>
        </div>
      </details>
      {(t.layouts?.length ?? 0) > 1 && <Chips label="Front" options={t.layouts!.map((l) => ({ value: l as string, label: LAYOUTS[l] }))} value={u.layout ?? t.layout!} onChange={(layout) => set({ layout })} />}
      {topped && u.type !== "base-belfast" && (
        <Pick label="In the worktop" value={u.top ?? ""} options={[{ value: "", label: "Nothing" }, ...tops.map((x) => ({ value: x.id as string, label: `${x.label}${x.w > u.w ? ` (needs ${x.w} mm)` : ""}` }))]} onChange={(top) => set({ top: top || undefined, tap: top.startsWith("sink") ? (u.tap ?? "swan") : undefined })} />
      )}
      {sink && <Pick label="Tap" value={u.tap ?? ""} options={[{ value: "", label: "No tap" }, ...TAPS.map((x) => ({ value: x.id as string, label: x.label }))]} onChange={(tap) => set({ tap: tap || undefined })} />}
      {doors && !t.appliance && <Pick label="Inside" value={u.inside ?? "shelves"} options={INSIDES.map((x) => ({ value: x.id as string, label: x.label }))} onChange={(inside) => set({ inside: inside === "shelves" ? undefined : inside })} />}
      {doors && (u.inside ?? "shelves") === "shelves" && !t.appliance && <Chips label="Shelves" options={[0, 1, 2, 3, 4, 5].map((n) => ({ value: n, label: String(n) }))} value={u.shelves ?? -1} onChange={(shelves) => set({ shelves })} />}
      {doors && (t.mount === "wall" || t.mount === "tall") && !t.appliance && <Check label="Glass doors" on={Boolean(u.glass)} set={(glass) => set({ glass: glass || undefined })} />}
      {hasWorktop(u) && !behind && (
        <>
          <Check label="Part of an island" on={Boolean(u.island)} set={(island) => set({ island: island || undefined, bar: island ? u.bar : undefined })} />
          {u.island && <Chips label="Breakfast bar behind it" options={[{ value: 0, label: "None" }, { value: 300, label: "300 mm" }, { value: 400, label: "400 mm" }]} value={u.bar ?? 0} onChange={(bar) => set({ bar: bar || undefined })} />}
        </>
      )}
      {!["worktop-gap", "stool", "wine-cooler", "hood-island"].includes(u.type) && (
        <div className="flex flex-col gap-3 border-t border-line pt-3">
          <Check label={t.bare ? "Its own colour" : "Different doors on this one"} on={Boolean(u.front)} set={(on) => set({ front: on ? { ...frontOf(k, u) } : undefined })} />
          {u.front && <FrontPicker range={range} value={u.front} onChange={(front, key) => set({ front }, key && `${key}-${u.id}`)} />}
          {doors && <Check label="Different handles on this one" on={Boolean(u.handle)} set={(on) => set({ handle: on ? { ...handleOf(k, u) } : undefined })} />}
          {u.handle && <HandlePicker range={range} value={u.handle} onChange={(handle) => set({ handle })} />}
        </div>
      )}
      <Commit label="Note for your team" value={u.note ?? ""} maxLength={200} onCommit={(note) => set({ note: note.trim() || undefined })} />
    </>
  );
}

/** When nothing's selected: what the kitchen comes to, things to check, and layouts to start from. */
function Overview({ ed, checks, parts, markupBps, showPrices, onPrices }: { ed: KitchenEditor; checks: Found[]; parts: PricedPart[]; markupBps: number; showPrices: boolean; onPrices: () => void }) {
  const k = ed.kitchen;
  const doc = ed.doc;
  const [sure, setSure] = useState<string | null>(null);
  const [all, setAll] = useState(false);
  const serious = checks.filter((c) => c.serious).length;
  const sum = totals(parts, markupBps);
  const room = kitchenRoom(doc, k);
  const worktop = parts.filter((p) => p.group === "Worktops").reduce((n, p) => n + p.qty, 0);
  const draw = (id: (typeof KITCHEN_LAYOUTS)[number]["id"]) => {
    if (k.units.length && sure !== id) return setSure(id);
    setSure(null);
    ed.commit(autoKitchen(ed.saved, k, id));
  };
  return (
    <>
      <Heading title="Your kitchen" hint="Pick a unit to change it." />
      <dl className="flex flex-col gap-1.5 text-[12.5px]">
        {[
          ["Units and appliances", String(k.units.filter((u) => !u.type.startsWith("filler") && u.type !== "stool").length)],
          ["Worktop", `${worktop.toFixed(2)} m`],
          ...(room ? [["Floor", `${(room.area / 1e6).toFixed(1)} m²`]] : []),
        ].map(([a, b]) => (
          <div key={a} className="flex justify-between gap-3">
            <dt className="text-ink-2">{a}</dt>
            <dd className="tabular">{b}</dd>
          </div>
        ))}
      </dl>
      {showPrices && k.units.length > 0 && (
        <button type="button" onClick={onPrices} className="rounded-xl bg-card p-3 text-left shadow-ring hover:bg-hover">
          <span className="block text-[12px] text-ink-2">Price before VAT{markupBps > 0 && ", with your markup"}</span>
          <span className="block text-[19px] font-semibold tracking-[-0.02em] tabular">{formatGBP(sum.sell)}</span>
          <span className="block text-[12px] text-subtle">{sum.unpriced === 0 ? "Everything has a price" : `${sum.unpriced} ${sum.unpriced === 1 ? "item has" : "items have"} no price yet`}</span>
        </button>
      )}
      {k.units.length > 0 && (
        <div className="flex flex-col gap-2">
          <h3 className="text-[12.5px] font-medium">{serious ? `${problemCount(serious)} to put right` : "Worth checking"}</h3>
          {checks.length === 0 ? (
            <p className="flex items-start gap-2 text-[12.5px] text-ink-2">
              <CircleCheck className="mt-0.5 size-3.5 flex-none text-success" /> Nothing stands out.
            </p>
          ) : (
            <ul className="flex flex-col gap-1.5">
              {(all ? checks : checks.slice(0, Math.max(6, serious))).map((c) => (
                <Problem key={c.id} ed={ed} doc={ed.saved} check={c} onPick={() => ed.select(c.units[0])} />
              ))}
              {!all && checks.length > Math.max(6, serious) && (
                <li>
                  <button type="button" className="px-2 text-[12.5px] text-ink-2 underline underline-offset-2 hover:text-ink" onClick={() => setAll(true)}>
                    Show {checks.length - Math.max(6, serious)} more
                  </button>
                </li>
              )}
            </ul>
          )}
          <p className="text-[11.5px] leading-snug text-subtle">General rules of thumb. Always follow the appliance maker&apos;s instructions, and check every size on site before ordering.</p>
        </div>
      )}
      {!layoutNeedsRoom(doc) && (
        <div className="flex flex-col gap-2">
          <h3 className="text-[12.5px] font-medium">{k.units.length ? "Start again from a layout" : "Start from a layout"}</h3>
          <div className="grid grid-cols-2 gap-1.5">
            {KITCHEN_LAYOUTS.map((l) => (
              <button key={l.id} type="button" title={l.hint} onClick={() => draw(l.id)} className={`rounded-lg px-2.5 py-2 text-left text-[12px] leading-tight font-medium shadow-ring ${sure === l.id ? "bg-danger-soft text-danger" : "bg-card text-ink-2 hover:bg-hover"}`}>
                {sure === l.id ? "Replace all units?" : l.label}
              </button>
            ))}
          </div>
        </div>
      )}
    </>
  );
}

export function KitchenInspector(props: { ed: KitchenEditor; checks: Found[]; ranges: KitchenRange[]; parts: PricedPart[]; markupBps: number; showPrices: boolean; onPrices: () => void }) {
  useKitchen(props.ed);
  const u = props.ed.unit;
  return <div className="flex flex-col gap-4 p-4">{u ? <UnitPanel key={u.id} ed={props.ed} u={u} ranges={props.ranges} checks={props.checks} /> : <Overview {...props} />}</div>;
}
