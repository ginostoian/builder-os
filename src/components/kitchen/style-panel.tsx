"use client";

import { useState } from "react";
import Link from "next/link";
import { openingType } from "@/core/floorplan/catalogue";
import { formatLength } from "@/core/floorplan/geometry";
import { CARCASSES, COLOURS, FINISHES, FLOORS, FRONT_STYLES, FRONT_WOODS, HANDLES, isTexture, LOOKS, METALS, SPLASHES, SPLASH_TILES, TEXTURES, WALL_COLOURS, WORKTOPS, WORKTOP_THICKNESS } from "@/core/kitchen/finishes";
import type { Front, Handle, KitchenStyle, Worktop } from "@/core/kitchen/model";
import type { KitchenRange } from "@/core/kitchen/share";
import { openingSpan } from "@/core/kitchen/space";
import { Chips, Size } from "@/components/floorplan/inspector";
import { control } from "@/components/app/form-fields";
import { cn } from "@/lib/utils";
import { useKitchen, type KitchenEditor } from "./editor";
import { Swatch } from "./swatch";
import { swatchStyle } from "./swatch-style";

function Section({ title, hint, children }: { title: string; hint?: string; children: React.ReactNode }) {
  return (
    <details open className="group border-b border-line px-3.5 py-3">
      <summary className="flex cursor-pointer list-none items-center justify-between text-[13px] font-semibold [&::-webkit-details-marker]:hidden">
        {title}
        {hint && <span className="ml-3 truncate text-[12px] font-normal text-subtle">{hint}</span>}
      </summary>
      <div className="mt-3 flex flex-col gap-3">{children}</div>
    </details>
  );
}
const Grid = ({ children, label }: { children: React.ReactNode; label: string }) => (
  <div role="group" aria-label={label} className="grid grid-cols-[repeat(auto-fill,minmax(38px,1fr))] justify-items-center gap-y-2.5">
    {children}
  </div>
);
const same = (a: { colour: string; tex?: string }, b: { colour: string; tex?: string }) => a.colour.toLowerCase() === b.colour.toLowerCase() && a.tex === b.tex;

/** Door style, finish and colour. With a range, its own doors come first. */
export function FrontPicker({ value, onChange, range }: { value: Front; onChange: (f: Front, key?: string) => void; range?: KitchenRange | null }) {
  const own = range?.finishes.fronts ?? [];
  return (
    <>
      {own.length > 0 && (
        <div role="group" aria-label={`${range!.name} doors`} className="grid grid-cols-3 gap-2">
          {own.map((f, i) => (
            <Swatch key={i} look={swatchStyle(f)} name={f.name} caption={f.name} size="h-9 w-full" active={same(f, value) && f.style === value.style && f.name === value.name} onClick={() => onChange(f)} />
          ))}
        </div>
      )}
      <Chips label="Style" options={FRONT_STYLES.map((s) => ({ value: s.id as string, label: s.label }))} value={value.style} onChange={(style) => onChange({ ...value, style, code: undefined })} />
      {!value.tex && <Chips label="Finish" options={FINISHES.map((s) => ({ value: s.id as string, label: s.label }))} value={value.finish} onChange={(finish) => onChange({ ...value, finish, code: undefined })} />}
      <Grid label="Colour">
        {COLOURS.map((c) => (
          <Swatch key={c.hex} look={{ background: c.hex }} name={c.name} active={same(value, { colour: c.hex })} onClick={() => onChange({ ...value, colour: c.hex, tex: undefined, name: c.name, code: undefined })} />
        ))}
        {FRONT_WOODS.map((t) => (
          <Swatch key={t} look={swatchStyle({ colour: "#ffffff", tex: t })} name={TEXTURES[t].label} active={value.tex === t} onClick={() => onChange({ ...value, colour: "#ffffff", tex: t, name: TEXTURES[t].label, code: undefined })} />
        ))}
      </Grid>
      <label className="flex items-center justify-between gap-3 text-[12.5px] text-ink-2">
        Any other colour
        <input type="color" value={value.tex ? "#8f9d86" : value.colour} onChange={(e) => onChange({ ...value, colour: e.target.value, tex: undefined, name: `Custom ${e.target.value}`, code: undefined }, "colour")} className="h-7 w-12 cursor-pointer rounded-md bg-card p-0.5 shadow-ring" />
      </label>
    </>
  );
}

export function HandlePicker({ value, onChange, range }: { value: Handle; onChange: (h: Handle) => void; range?: KitchenRange | null }) {
  const own = range?.finishes.handles ?? [];
  return (
    <>
      {own.length > 0 && (
        <div role="group" aria-label={`${range!.name} handles`} className="flex flex-wrap gap-1">
          {own.map((h, i) => (
            <button key={i} type="button" aria-pressed={h.name === value.name && h.style === value.style} onClick={() => onChange(h)} className={cn("h-7 rounded-md px-2.5 text-[12px] font-medium", h.name === value.name && h.style === value.style ? "bg-ink text-on-ink" : "bg-card text-ink-2 shadow-ring hover:bg-hover")}>
              {h.name}
            </button>
          ))}
        </div>
      )}
      <Chips label="Style" options={HANDLES.map((h) => ({ value: h.id as string, label: h.label }))} value={value.style} onChange={(style) => onChange({ ...value, style, code: undefined })} />
      {value.style !== "push" && (
        <Grid label="Metal">
          {METALS.map((c) => (
            <Swatch key={c.hex} look={{ background: `linear-gradient(135deg, rgba(255,255,255,0.45), transparent 55%), ${c.hex}` }} name={c.name} active={value.colour === c.hex} onClick={() => onChange({ ...value, colour: c.hex, name: c.name, code: undefined })} />
          ))}
        </Grid>
      )}
    </>
  );
}

function TopPicker({ value, onChange, range }: { value: Worktop; onChange: (w: Worktop) => void; range?: KitchenRange | null }) {
  const own = range?.finishes.worktops ?? [];
  return (
    <>
      <div role="group" aria-label="Worktop" className="grid grid-cols-3 gap-2">
        {[...own, ...(own.length ? [] : WORKTOPS)].map((w, i) => (
          <Swatch key={i} look={swatchStyle(w)} name={w.name} caption={w.name} size="h-9 w-full" active={w.name === value.name} onClick={() => onChange(w)} />
        ))}
      </div>
      <Chips label="Thickness" options={WORKTOP_THICKNESS.map((t) => ({ value: t as number, label: `${t} mm` }))} value={value.t} onChange={(t) => onChange({ ...value, t })} />
    </>
  );
}

const PARTS = [
  { id: "base", label: "All doors" },
  { id: "wall", label: "Wall units" },
  { id: "tall", label: "Tall units" },
  { id: "island", label: "Island" },
] as const;

const Toggle = ({ label, on, set }: { label: string; on: boolean; set: (v: boolean) => void }) => (
  <label className="flex cursor-pointer items-center justify-between gap-3 text-[12.5px]">
    {label}
    <input type="checkbox" className="size-4 accent-(--brand)" checked={on} onChange={(e) => set(e.target.checked)} />
  </label>
);

export function StylePanel({ ed, ranges }: { ed: KitchenEditor; ranges: KitchenRange[] }) {
  useKitchen(ed);
  const [part, setPart] = useState<(typeof PARTS)[number]["id"]>("base");
  const k = ed.kitchen;
  const s = k.style;
  const range = ranges.find((r) => r.id === k.rangeId) ?? null;
  const set = (change: Partial<KitchenStyle>, key?: string) => ed.style(change, key);
  const front = s.fronts[part] ?? s.fronts.base;
  const windows = ed.doc.openings.filter((o) => openingType(o.type).category === "windows");
  return (
    <div className="min-h-0 flex-1 overflow-auto">
      <Section title="Ready-made looks">
        <div className="grid grid-cols-2 gap-2">
          {LOOKS.map((l) => (
            <button
              key={l.id}
              type="button"
              onClick={() => set({ fronts: l.fronts, handle: l.handle, worktop: l.worktop, islandTop: undefined, floor: l.floor, splash: l.splash, walls: l.walls })}
              className="overflow-hidden rounded-lg bg-card text-left shadow-ring hover:bg-hover"
            >
              <span className="flex h-11">
                <span className="flex-[3]" style={swatchStyle(l.fronts.base)} />
                <span className="flex-[2]" style={swatchStyle(l.fronts.wall ?? l.fronts.island ?? l.fronts.base)} />
                <span className="flex-[1.4]" style={swatchStyle(l.worktop)} />
                <span className="flex-[1.4]" style={swatchStyle(l.floor)} />
              </span>
              <span className="block px-2 py-1.5 text-[11.5px] leading-tight text-ink-2">{l.name}</span>
            </button>
          ))}
        </div>
      </Section>
      <Section title="Range" hint={range?.name ?? "Standard"}>
        <select aria-label="Range" className={control} value={k.rangeId ?? ""} onChange={(e) => ed.commit({ ...k, rangeId: e.target.value || undefined })}>
          <option value="">Standard choices</option>
          {ranges.map((r) => (
            <option key={r.id} value={r.id}>
              {[r.name, r.supplier].filter(Boolean).join(", ")}
            </option>
          ))}
        </select>
        <p className="text-[12px] text-subtle">
          Save the doors, worktops and prices your supplier sells.{" "}
          <Link href="/app/floor-plans/ranges" className="text-ink-2 underline underline-offset-2 hover:text-ink">
            {ranges.length ? "Manage your ranges" : "Add a range"}
          </Link>
        </p>
      </Section>
      <Section title="Doors and drawers" hint={front.name}>
        <Chips label="Change" options={PARTS.map((p) => ({ value: p.id as string, label: p.id === "base" && (s.fronts.wall ?? s.fronts.tall ?? s.fronts.island) ? "Base units" : p.label }))} value={part} onChange={(v) => setPart(v as typeof part)} />
        {part !== "base" && (
          <Toggle label="Same as the other doors" on={!s.fronts[part]} set={(on) => set({ fronts: { ...s.fronts, [part]: on ? undefined : { ...s.fronts.base } } })} />
        )}
        {(part === "base" || s.fronts[part]) && <FrontPicker range={range} value={front} onChange={(f, key) => set({ fronts: { ...s.fronts, [part]: f } }, key && `${key}-${part}`)} />}
      </Section>
      <Section title="Handles" hint={s.handle.name}>
        <HandlePicker range={range} value={s.handle} onChange={(handle) => set({ handle })} />
      </Section>
      <Section title="Worktop" hint={s.worktop.name}>
        <TopPicker range={range} value={s.worktop} onChange={(worktop) => set({ worktop })} />
        <Toggle label="Different worktop on the island" on={Boolean(s.islandTop)} set={(on) => set({ islandTop: on ? { ...s.worktop } : undefined })} />
        {s.islandTop && <TopPicker range={range} value={s.islandTop} onChange={(islandTop) => set({ islandTop })} />}
      </Section>
      <Section title="Splashback" hint={SPLASHES.find((x) => x.id === s.splash.kind)?.label}>
        <Chips label="Kind" options={SPLASHES.map((x) => ({ value: x.id as string, label: x.label }))} value={s.splash.kind} onChange={(kind) => set({ splash: { kind, surface: kind === "tiles" ? SPLASH_TILES[0] : undefined } })} />
        {s.splash.kind === "tiles" && (
          <div className="grid grid-cols-3 gap-2">
            {SPLASH_TILES.map((t) => (
              <Swatch key={t.name} look={swatchStyle(t)} name={t.name} caption={t.name} size="h-9 w-full" active={s.splash.surface?.name === t.name} onClick={() => set({ splash: { kind: "tiles", surface: t } })} />
            ))}
          </div>
        )}
        {s.splash.kind === "tiles" && s.splash.surface && (
          <label className="flex items-center justify-between gap-3 text-[12.5px] text-ink-2">
            Tile colour
            <input type="color" value={s.splash.surface.colour} onChange={(e) => set({ splash: { kind: "tiles", surface: { ...s.splash.surface!, colour: e.target.value, name: `${isTexture(s.splash.surface!.tex) ? TEXTURES[s.splash.surface!.tex].label : "Tiles"}, custom ${e.target.value}` } } }, "tile")} className="h-7 w-12 cursor-pointer rounded-md bg-card p-0.5 shadow-ring" />
          </label>
        )}
        {s.splash.kind === "panel" && (
          <div className="grid grid-cols-3 gap-2">
            {[s.worktop, ...WORKTOPS.filter((w) => ["Quartz", "Steel", "Laminate"].includes(w.kind) && w.name !== s.worktop.name)].map((w, i) => (
              <Swatch key={w.name} look={swatchStyle(w)} name={w.name} caption={i ? w.name : "Same as worktop"} size="h-9 w-full" active={i ? s.splash.surface?.name === w.name : !s.splash.surface} onClick={() => set({ splash: { kind: "panel", surface: i ? { name: w.name, colour: w.colour, tex: w.tex } : undefined } })} />
            ))}
          </div>
        )}
      </Section>
      <Section title="Floor" hint={s.floor.name}>
        <div className="grid grid-cols-3 gap-2">
          {(range?.finishes.floors.length ? range.finishes.floors : FLOORS).map((f) => (
            <Swatch key={f.name} look={swatchStyle(f)} name={f.name} caption={f.name} size="h-9 w-full" active={s.floor.name === f.name} onClick={() => set({ floor: f })} />
          ))}
        </div>
      </Section>
      <Section title="Walls and cabinets">
        <Grid label="Wall colour">
          {WALL_COLOURS.map((c) => (
            <Swatch key={c.hex} look={{ background: c.hex }} name={`${c.name} walls`} active={s.walls === c.hex} onClick={() => set({ walls: c.hex })} />
          ))}
        </Grid>
        <label className="flex items-center justify-between gap-3 text-[12.5px] text-ink-2">
          Any other wall colour
          <input type="color" value={s.walls} onChange={(e) => set({ walls: e.target.value }, "walls")} className="h-7 w-12 cursor-pointer rounded-md bg-card p-0.5 shadow-ring" />
        </label>
        <Chips label="Inside the cabinets" options={CARCASSES.map((c) => ({ value: c.name, label: c.name }))} value={s.carcass.name} onChange={(name) => set({ carcass: CARCASSES.find((c) => c.name === name)! })} />
        <Toggle label="Lights under the wall units" on={s.lights} set={(lights) => set({ lights })} />
        <Toggle label="Matching panels on open ends" on={s.ends} set={(ends) => set({ ends })} />
      </Section>
      <Section title="Heights" hint={`Ceiling ${formatLength(ed.doc.settings.ceiling)}`}>
        <div className="grid grid-cols-2 gap-2.5">
          <Size label="Ceiling" value={ed.doc.settings.ceiling} min={1_800} max={6_000} onChange={(ceiling) => ed.commitDoc({ ...ed.saved, kitchen: k, settings: { ...ed.saved.settings, ceiling } })} />
          <Size label="Plinth" value={k.heights.plinth} min={0} max={300} onChange={(plinth) => ed.commit({ ...k, heights: { ...k.heights, plinth } })} />
          <Size label="Under the wall units" value={k.heights.wall} min={900} max={2_400} onChange={(wall) => ed.commit({ ...k, heights: { ...k.heights, wall } })} />
        </div>
        {windows.map((o, i) => {
          const span = openingSpan(o);
          const change = (c: { sill?: number; h?: number }) => ed.commitDoc({ ...ed.saved, openings: ed.saved.openings.map((x) => (x.id === o.id ? { ...x, sill: span.from, h: span.to - span.from, ...c } : x)) });
          return (
            <div key={o.id} className="grid grid-cols-2 gap-2.5">
              <Size label={`${windows.length > 1 ? `Window ${i + 1}` : "Window"}, sill`} value={span.from} min={0} max={3_000} onChange={(sill) => change({ sill })} />
              <Size label="Window height" value={span.to - span.from} min={200} max={3_000} onChange={(h) => change({ h })} />
            </div>
          );
        })}
      </Section>
    </div>
  );
}
