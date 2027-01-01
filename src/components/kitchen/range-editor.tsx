"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Plus, Trash2, X } from "lucide-react";
import { deleteRangeAction, saveRangeAction } from "@/app/app/floor-plans/kitchen-actions";
import { TAPS, TOPS } from "@/core/kitchen/catalogue";
import { FLOORS, HANDLES, isTexture, SPLASH_TILES, TEXTURES, WORKTOP_THICKNESS, WORKTOPS } from "@/core/kitchen/finishes";
import { emptyKitchen } from "@/core/kitchen/place";
import { standardUnitKeys, type PriceBook } from "@/core/kitchen/parts";
import type { Finishes, KitchenRange, RangeInput } from "@/core/kitchen/share";
import { Field, control } from "@/components/app/form-fields";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { cn } from "@/lib/utils";
import { MoneyInput } from "./price-list";
import { FrontPicker, HandlePicker } from "./style-panel";
import { Swatch } from "./swatch";
import { swatchStyle } from "./swatch-style";

const blank = emptyKitchen().style;
type Kind = keyof Finishes;
type Item = Finishes[Kind][number];
const KINDS: { id: Kind; title: string; one: string; hint: string; start: Item }[] = [
  { id: "fronts", title: "Doors", one: "door", hint: "Each style and colour your supplier sells.", start: { ...blank.fronts.base, name: "" } },
  { id: "worktops", title: "Worktops", one: "worktop", hint: "", start: { ...WORKTOPS[0], name: "" } },
  { id: "handles", title: "Handles", one: "handle", hint: "", start: { ...blank.handle, name: "" } },
  { id: "floors", title: "Floors", one: "floor", hint: "", start: { ...FLOORS[0], name: "" } },
];

/** What else a range can price, besides the units: one price each, per metre or per square metre. */
const OTHER: { title: string; rows: { key: string; name: string }[] }[] = [
  { title: "Handles", rows: [...HANDLES.filter((h) => !["push", "channel", "cup", "knob"].includes(h.id)).map((h) => ({ key: `handle:${h.label.toLowerCase().replace(/ /g, "-")}-handle`, name: `${h.label} handle` })), { key: "handle:cup-handle", name: "Cup handle" }, { key: "handle:knob", name: "Knob" }] },
  { title: "Worktops, for each metre", rows: WORKTOP_THICKNESS.map((t) => ({ key: `worktop:600x${t}`, name: `600 mm deep, ${t} mm thick` })) },
  { title: "Sinks, hobs and taps", rows: [...TOPS.map((t) => ({ key: `top:${t.id}`, name: t.label })), ...TAPS.map((t) => ({ key: `tap:${t.id}`, name: t.label }))] },
  { title: "Finishing off", rows: [{ key: "plinth", name: "Plinth, for each metre" }, { key: "splash:upstand", name: "Upstand, for each metre" }, { key: "splash:tiles", name: "Tiled splashback, for each m²" }, { key: "splash:panel", name: "Full splashback, for each m²" }, { key: "floor", name: "Flooring, for each m²" }] },
];

function Colour({ label, value, onChange }: { label: string; value: string; onChange: (v: string) => void }) {
  return (
    <label className="flex items-center justify-between gap-3 text-[12.5px]">
      {label}
      <input type="color" value={value} onChange={(e) => onChange(e.target.value)} className="h-7 w-12 cursor-pointer rounded-md bg-card p-0.5 shadow-ring" />
    </label>
  );
}

/** One door, worktop, handle or floor, as the supplier calls it. */
function ItemForm({ kind, value, onSave }: { kind: (typeof KINDS)[number]; value: Item; onSave: (v: Item) => void }) {
  const [item, setItem] = useState(value);
  const surfaces = kind.id === "worktops" ? WORKTOPS : [...FLOORS, ...SPLASH_TILES];
  return (
    <form
      className="flex flex-col gap-4 text-[13px]"
      onSubmit={(e) => {
        e.preventDefault();
        e.stopPropagation();
        onSave({ ...item, name: item.name.trim(), code: item.code?.trim() || undefined } as Item);
      }}
    >
      <div>
        <DialogTitle>{value.name ? value.name : `Add a ${kind.one}`}</DialogTitle>
        <DialogDescription>Use the name and code your supplier uses. Then make it look right.</DialogDescription>
      </div>
      <div className="grid grid-cols-[1fr_120px] gap-3">
        <Field label="Name">
          <input required autoFocus maxLength={80} className={control} value={item.name} onChange={(e) => setItem({ ...item, name: e.target.value })} />
        </Field>
        <Field label="Code">
          <input maxLength={60} className={control} value={item.code ?? ""} onChange={(e) => setItem({ ...item, code: e.target.value })} />
        </Field>
      </div>
      {kind.id === "fronts" && <FrontPicker value={item as Finishes["fronts"][number]} onChange={(f) => setItem({ ...f, name: item.name, code: item.code })} />}
      {kind.id === "handles" && <HandlePicker value={item as Finishes["handles"][number]} onChange={(h) => setItem({ ...h, name: item.name, code: item.code })} />}
      {(kind.id === "worktops" || kind.id === "floors") && (
        <>
          <div role="group" aria-label="Looks like" className="grid grid-cols-5 gap-2">
            {surfaces.map((s) => (
              <Swatch key={s.name} look={swatchStyle(s)} name={s.name} caption={s.name} size="h-9 w-full" active={"tex" in item && item.tex === s.tex && item.colour === s.colour} onClick={() => setItem({ ...item, colour: s.colour, tex: s.tex } as Item)} />
            ))}
          </div>
          {(!("tex" in item) || !isTexture(item.tex) || "drawn" in TEXTURES[item.tex]) && <Colour label="Change its colour" value={item.colour} onChange={(colour) => setItem({ ...item, colour })} />}
          {kind.id === "worktops" && (
            <Field label="Thickness">
              <select className={control} value={(item as Finishes["worktops"][number]).t} onChange={(e) => setItem({ ...item, t: Number(e.target.value) } as Item)}>
                {WORKTOP_THICKNESS.map((t) => (
                  <option key={t} value={t}>
                    {t} mm
                  </option>
                ))}
              </select>
            </Field>
          )}
        </>
      )}
      <Button type="submit" className="self-end">
        Done
      </Button>
    </form>
  );
}

export function RangeEditor({ range }: { range: KitchenRange | null }) {
  const router = useRouter();
  const [r, setR] = useState<RangeInput>(range ?? { name: "", supplier: "", finishes: { fronts: [], handles: [], worktops: [], floors: [] }, prices: {} });
  const [editing, setEditing] = useState<{ kind: (typeof KINDS)[number]; at: number } | null>(null);
  const [filter, setFilter] = useState("");
  const [error, setError] = useState("");
  const [sure, setSure] = useState(false);
  const [pending, start] = useTransition();
  const put = (kind: Kind, list: Item[]) => setR({ ...r, finishes: { ...r.finishes, [kind]: list } as Finishes });
  const price = (key: string, change: { pence?: number | null; code?: string }) => {
    const prices: PriceBook = { ...r.prices };
    const was = prices[key];
    if (change.pence === null) delete prices[key];
    else prices[key] = { pence: change.pence ?? was?.pence ?? 0, code: (change.code ?? was?.code)?.trim() || undefined };
    setR({ ...r, prices });
  };
  const units = standardUnitKeys();
  const listed = new Set([...units.map((u) => u.key), ...OTHER.flatMap((o) => o.rows.map((x) => x.key))]);
  const words = filter.toLowerCase().split(/\s+/).filter(Boolean);
  const show = (text: string) => words.every((w) => text.toLowerCase().includes(w));
  const sections = [
    ...[...new Set(units.map((u) => u.type))].map((type) => ({ title: type, rows: units.filter((u) => u.type === type).map((u) => ({ key: u.key, name: u.name })) })),
    ...OTHER,
    { title: "Saved from your kitchens", rows: Object.keys(r.prices).filter((k) => !listed.has(k)).map((k) => ({ key: k, name: readable(k) })) },
  ]
    .map((s) => ({ ...s, rows: s.rows.filter((x) => show(`${s.title} ${x.name} ${r.prices[x.key]?.code ?? ""}`)) }))
    .filter((s) => s.rows.length);

  return (
    <form
      className="flex flex-col gap-5"
      onSubmit={(e) => {
        e.preventDefault();
        setError("");
        start(async () => {
          try {
            const res = await saveRangeAction(range?.id ?? null, r);
            if (!res.ok) return setError(res.message);
            router.push("/app/floor-plans/ranges");
            router.refresh();
          } catch {
            setError("That didn't save. Check your connection and try again.");
          }
        });
      }}
    >
      <section className="grid gap-3 rounded-xl bg-card p-4 shadow-ring sm:grid-cols-2">
        <Field label="Range name">
          <input required className={control} maxLength={200} placeholder="e.g. Shaker, painted" value={r.name} onChange={(e) => setR({ ...r, name: e.target.value })} />
        </Field>
        <Field label="Supplier (optional)">
          <input className={control} maxLength={200} value={r.supplier} onChange={(e) => setR({ ...r, supplier: e.target.value })} />
        </Field>
      </section>
      {KINDS.map((kind) => {
        const list = r.finishes[kind.id] as Item[];
        return (
          <section key={kind.id} className="rounded-xl bg-card p-4 shadow-ring">
            <div className="flex items-center justify-between gap-3">
              <h2 className="text-[13.5px] font-semibold">{kind.title}</h2>
              <Button type="button" variant="secondary" onClick={() => setEditing({ kind, at: list.length })}>
                <Plus />
                Add a {kind.one}
              </Button>
            </div>
            {list.length === 0 ? (
              <p className="mt-1 text-[12.5px] text-subtle">{kind.hint} With none here, the standard choices are used.</p>
            ) : (
              <ul className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-4">
                {list.map((x, i) => (
                  <li key={i} className="relative">
                    <button type="button" onClick={() => setEditing({ kind, at: i })} className="flex w-full items-center gap-2.5 rounded-lg p-2 pr-8 text-left shadow-ring hover:bg-hover">
                      <span className="size-9 flex-none rounded-md" style={swatchStyle(x)} />
                      <span className="min-w-0 text-[12.5px] leading-tight">
                        <span className="block truncate font-medium">{x.name}</span>
                        <span className="block truncate text-subtle">{x.code ?? "No code"}</span>
                      </span>
                    </button>
                    <button type="button" aria-label={`Remove ${x.name}`} onClick={() => put(kind.id, list.filter((_, j) => j !== i))} className="absolute top-1/2 right-1.5 flex size-6 -translate-y-1/2 items-center justify-center rounded text-subtle hover:text-danger">
                      <X className="size-3.5" />
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </section>
        );
      })}
      <section className="rounded-xl bg-card p-4 shadow-ring">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <h2 className="text-[13.5px] font-semibold">What you pay</h2>
            <p className="max-w-[56ch] text-[12.5px] text-subtle">Before VAT and your markup. Fill in only what you use. Prices you save from a kitchen appear here too.</p>
          </div>
          <input type="search" aria-label="Find a price" placeholder="Find a size or code" className={cn(control, "w-full sm:w-[220px]")} value={filter} onChange={(e) => setFilter(e.target.value)} />
        </div>
        <div className="mt-3 flex flex-col">
          {sections.map((s) => (
            <details key={s.title} open={words.length > 0 || undefined} className="border-t border-line">
              <summary className="flex cursor-pointer justify-between gap-3 py-2.5 text-[13px] font-medium">
                {s.title}
                <span className="font-normal text-subtle">{s.rows.filter((x) => r.prices[x.key]).length || "None"} priced</span>
              </summary>
              <ul className="pb-3">
                {s.rows.map((x) => (
                  <li key={x.key} className="flex flex-wrap items-center gap-x-3 gap-y-1 py-1 text-[12.5px]">
                    <span className="min-w-[160px] flex-1">{x.name}</span>
                    <input aria-label={`Code for ${s.title}, ${x.name}`} placeholder="Code" maxLength={60} disabled={!r.prices[x.key]} className={cn(control, "h-7 w-[110px] disabled:opacity-40")} value={r.prices[x.key]?.code ?? ""} onChange={(e) => price(x.key, { code: e.target.value })} />
                    <span className="flex items-center gap-1 text-subtle">
                      £<MoneyInput pence={r.prices[x.key]?.pence ?? null} label={`Price of ${s.title}, ${x.name}`} onChange={(pence) => price(x.key, { pence })} />
                    </span>
                  </li>
                ))}
              </ul>
            </details>
          ))}
          {sections.length === 0 && <p className="py-4 text-center text-subtle">Nothing matches that.</p>}
        </div>
      </section>
      <div className="sticky bottom-0 -mx-4 flex flex-wrap items-center gap-3 border-t border-hairline bg-surface-2 px-4 py-3 lg:-mx-6 lg:px-6">
        {range && (
          <Button
            type="button"
            variant="ghost"
            className="text-danger"
            disabled={pending}
            onClick={() => {
              if (!sure) return setSure(true);
              start(async () => {
                const res = await deleteRangeAction(range.id);
                if (!res.ok) return setError(res.message);
                router.push("/app/floor-plans/ranges");
                router.refresh();
              });
            }}
          >
            <Trash2 />
            {sure ? "Press again to delete it" : "Delete"}
          </Button>
        )}
        {error && <p role="alert" className="text-danger">{error}</p>}
        <Button type="submit" disabled={pending} className="ml-auto">
          {pending ? "Saving…" : "Save the range"}
        </Button>
      </div>
      <Dialog open={editing !== null} onOpenChange={(open) => !open && setEditing(null)}>
        <DialogContent className="max-w-[520px]">
          {editing && (
            <ItemForm
              key={`${editing.kind.id}-${editing.at}`}
              kind={editing.kind}
              value={(r.finishes[editing.kind.id] as Item[])[editing.at] ?? editing.kind.start}
              onSave={(v) => {
                const list = [...(r.finishes[editing.kind.id] as Item[])];
                list[editing.at] = v;
                put(editing.kind.id, list);
                setEditing(null);
              }}
            />
          )}
        </DialogContent>
      </Dialog>
    </form>
  );
}

/** A price saved from a kitchen, in words: "front:597x717" → "Door or drawer front 597 × 717 mm". */
function readable(key: string): string {
  const [kind, ...rest] = key.split(":");
  const size = (rest.at(-1) ?? "").replace(/x/g, " × ");
  const label = { front: rest[0] === "glass" ? "Glass door" : "Door or drawer front", unit: "Unit", panel: "Panel", end: "End panel", back: "Island back panel, high", shelf: "Shelf", inside: `Inside: ${rest[0]}`, app: (rest[0] ?? "").replace(/-/g, " "), worktop: "Worktop, deep by thick, each metre", stool: "Bar stool" }[kind] ?? kind;
  const type = kind === "unit" ? (standardUnitKeys().find((u) => u.key.startsWith(`unit:${rest[0]}:`))?.type ?? "Unit") : label;
  return [type[0]?.toUpperCase() + type.slice(1), size && `${size} mm`].filter(Boolean).join(" ");
}
