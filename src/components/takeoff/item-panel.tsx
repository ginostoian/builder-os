"use client";

import { useMemo, useState, useTransition } from "react";
import { DropdownMenu } from "radix-ui";
import { ArrowLeft, Check, ChevronDown, Eye, EyeOff, Layers, Plus, Trash2, X } from "lucide-react";
import { deleteSetAction, saveSetAction } from "@/app/app/takeoffs/actions";
import { Field, control } from "@/components/app/form-fields";
import { Button } from "@/components/ui/button";
import { searchLibrary, type LibraryPickOption } from "@/core/library-search";
import { formatGBP } from "@/core/money";
import { KINDS, KIND_HINT, KIND_LABEL, newKey, type Item, type Kind, type WorkLine } from "@/core/takeoff/doc";
import { MEASURE, MEASURES_FOR, fmtMeasure, fmtQty, lineQty, mainMeasure, measureForUnit, unitOf } from "@/core/takeoff/measure";
import { DEFAULT_SECTION, itemLines } from "@/core/takeoff/quote";
import { confirmShapes } from "@/core/takeoff/revise";
import { STARTER_SETS, freshLines, setChanges, type WorkSet } from "@/core/takeoff/sets";
import { cn } from "@/lib/utils";
import { START_NAMES, useTakeoff, type TakeoffEditor } from "./editor";
import { COLOURS, KIND_DOT, colourOf, itemSummary } from "./paint";
import { IconButton, LengthInput, NumberInput, Typed } from "./ui";

export type PanelData = { library: LibraryPickOption[]; prices: boolean; sets: WorkSet[]; setSets: (sets: WorkSet[]) => void };

const OPENINGS = [
  { name: "Internal door", w: 838, h: 1_981, floor: true },
  { name: "External door", w: 926, h: 2_040, floor: true },
  { name: "Patio or bifold doors", w: 3_000, h: 2_100, floor: true },
  { name: "Window", w: 1_200, h: 1_050, floor: false },
] as const;

/** What a line costs at its library rate, or null if it has no rate. */
export const lineCost = (serviceId: string | null, qty: number, rates: Map<string, number>) => (serviceId && rates.has(serviceId) ? Math.round(rates.get(serviceId)! * qty) : null);

export function QuantitiesPanel({
  ed,
  data,
  onDraw,
}: {
  ed: TakeoffEditor;
  data: PanelData;
  /** Called when drawing starts, so a phone can close the panel. */ onDraw?: () => void;
}) {
  useTakeoff(ed);
  return ed.item ? <ItemPanel key={ed.item.id} ed={ed} item={ed.item} data={data} onDraw={onDraw} /> : <ItemList ed={ed} data={data} onDraw={onDraw} />;
}

function Dot({ item }: { item: Item }) {
  return <span aria-hidden className={cn("size-3 flex-none", KIND_DOT[item.kind])} style={{ background: colourOf(item) }} />;
}

function ItemList({ ed, data, onDraw }: { ed: TakeoffEditor; data: PanelData; onDraw?: () => void }) {
  const { doc } = ed;
  const rates = useMemo(() => new Map(data.library.map((s) => [s.id, s.ratePence])), [data.library]);
  const sections = [...new Set(doc.items.map((i) => i.section.trim() || DEFAULT_SECTION))];
  const lines = doc.items.flatMap((i) => itemLines(doc, i)).filter((l) => l.qty > 0);
  const costs = lines.map((l) => lineCost(l.serviceId, l.qty, rates));
  const total = costs.reduce<number>((s, c) => s + (c ?? 0), 0);
  const unpriced = costs.filter((c) => c === null).length;
  const start = (kind: Kind) => {
    ed.select(null);
    ed.setTool(kind);
    onDraw?.();
  };
  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <div className="flex flex-none items-center gap-2 px-4 pt-3.5 pb-2">
        <h2 className="flex-1 text-[13.5px] font-semibold">Quantities</h2>
        {!ed.readOnly && doc.sheets.length > 0 && (
          <DropdownMenu.Root>
            <DropdownMenu.Trigger asChild>
              <Button variant="secondary" className="h-7">
                <Plus />
                Measure
              </Button>
            </DropdownMenu.Trigger>
            <DropdownMenu.Portal>
              <DropdownMenu.Content align="end" sideOffset={6} className="z-50 w-[250px] rounded-xl bg-popover p-1 text-[13px] text-ink shadow-pop">
                {KINDS.map((k) => (
                  <DropdownMenu.Item key={k} onSelect={() => start(k)} className="cursor-default rounded-md px-2.5 py-2 outline-none data-[highlighted]:bg-hover">
                    <span className="block font-medium">{KIND_LABEL[k]}</span>
                    <span className="block text-[12px] text-subtle">{KIND_HINT[k]}</span>
                  </DropdownMenu.Item>
                ))}
              </DropdownMenu.Content>
            </DropdownMenu.Portal>
          </DropdownMenu.Root>
        )}
      </div>
      {doc.items.length === 0 ? (
        <div className="px-4 py-6 text-[12.5px] text-subtle">
          <p className="mb-2 font-medium text-ink-2">Nothing measured yet.</p>
          <p>Trace something once, such as a kitchen&apos;s walls, then add the work it needs: boarding, skim, paint and skirting all priced from the same line.</p>
        </div>
      ) : (
        <div className="min-h-0 flex-1 overflow-auto px-2 pb-3">
          {sections.map((name) => (
            <section key={name} className="mt-2 first:mt-0">
              <h3 className="px-2 py-1 text-[11.5px] font-medium text-subtle">{name}</h3>
              <ul>
                {doc.items
                  .filter((i) => (i.section.trim() || DEFAULT_SECTION) === name)
                  .map((i) => {
                    const m = ed.measure(i);
                    return (
                      <li key={i.id} className={cn("group flex items-center rounded-lg hover:bg-hover", i.hidden && "opacity-50")}>
                        <button type="button" onClick={() => ed.show(i.id)} className="flex min-w-0 flex-1 items-center gap-2.5 px-2 py-2 text-left">
                          <Dot item={i} />
                          <span className="min-w-0 flex-1">
                            <span className="block truncate font-medium">{i.name}</span>
                            <span className={cn("block truncate text-[12px]", m.unscaled || m.crossed || m.toCheck ? "text-warning" : "text-subtle")}>
                              {m.unscaled
                                ? "Needs a scale"
                                : m.crossed
                                  ? "Outline crosses itself"
                                  : m.toCheck
                                    ? `${m.toCheck} to check`
                                    : i.lines.length
                                      ? i.lines.map((l) => l.name).join(", ")
                                      : "No work added"}
                            </span>
                          </span>
                          <span className="flex-none text-[12.5px] tabular">{itemSummary(doc, i)}</span>
                        </button>
                        <IconButton
                          label={i.hidden ? `Show ${i.name}` : `Hide ${i.name}`}
                          className={cn("mr-0.5 size-7", !i.hidden && "opacity-0 group-hover:opacity-100 focus-visible:opacity-100 pointer-coarse:opacity-100")}
                          onClick={() => ed.patchItem(i.id, { hidden: !i.hidden })}
                        >
                          {i.hidden ? <EyeOff /> : <Eye />}
                        </IconButton>
                      </li>
                    );
                  })}
              </ul>
            </section>
          ))}
        </div>
      )}
      {lines.length > 0 && data.prices && (
        <div className="flex-none border-t border-hairline px-4 py-3">
          <div className="flex items-baseline justify-between">
            <span className="text-ink-2">At your library rates</span>
            <span className="text-[15px] font-semibold tabular">{formatGBP(total)}</span>
          </div>
          <p className="text-[12px] text-subtle">Before markup and VAT.{unpriced > 0 && ` ${unpriced} ${unpriced === 1 ? "line has" : "lines have"} no rate yet.`}</p>
        </div>
      )}
    </div>
  );
}

function ItemPanel({ ed, item, data, onDraw }: { ed: TakeoffEditor; item: Item; data: PanelData; onDraw?: () => void }) {
  const m = ed.measure(item);
  const main = mainMeasure(item.kind);
  const now = m.values[main] ?? 0;
  const patch = (change: Partial<Item>, key?: string) => ed.patchItem(item.id, change, key);
  const sections = [...new Set(ed.doc.items.map((i) => i.section.trim()).filter(Boolean))];
  const here = item.shapes.filter((s) => s.sheetId === ed.sheetId).length;
  const ro = ed.readOnly;
  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <div className="flex flex-none items-center gap-1.5 px-2 pt-2.5 pb-1">
        <IconButton label="All quantities" className="size-8" onClick={() => ed.select(null)}>
          <ArrowLeft />
        </IconButton>
        <span className="flex-1 text-[12.5px] text-subtle">{KIND_LABEL[item.kind]}</span>
        {!ro && (
          <IconButton
            label={`Delete ${item.name}`}
            className="size-8"
            onClick={() => {
              ed.commit({ ...ed.saved, items: ed.saved.items.filter((i) => i.id !== item.id) });
              ed.say(`${item.name} deleted. Undo brings it back.`);
            }}
          >
            <Trash2 />
          </IconButton>
        )}
      </div>
      <fieldset disabled={ro} className="flex min-h-0 flex-1 flex-col gap-4 overflow-auto px-4 pb-5">
        <div className="flex flex-col gap-2.5">
          <Field label="Name">
            <input className={control} value={item.name} maxLength={200} onChange={(e) => e.target.value.trim() && patch({ name: e.target.value }, `name:${item.id}`)} />
          </Field>
          <Field label="Section on the quote">
            <input
              className={control}
              list="takeoff-sections"
              value={item.section}
              maxLength={200}
              placeholder={DEFAULT_SECTION}
              onChange={(e) => patch({ section: e.target.value }, `section:${item.id}`)}
            />
          </Field>
          <datalist id="takeoff-sections">
            {sections.map((s) => (
              <option key={s} value={s} />
            ))}
          </datalist>
          <div className="flex gap-1.5" role="radiogroup" aria-label="Colour">
            {COLOURS.map((c, i) => (
              <button
                key={c}
                type="button"
                role="radio"
                aria-checked={item.colour === i}
                aria-label={`Colour ${i + 1}`}
                onClick={() => patch({ colour: i })}
                className={cn("flex size-6 items-center justify-center rounded-full text-white", item.colour === i && "outline-2 outline-offset-2 outline-ink")}
                style={{ background: c }}
              >
                {item.colour === i && <Check className="size-3.5" />}
              </button>
            ))}
          </div>
        </div>

        <div className="rounded-xl bg-surface-2 p-3">
          <div className="flex items-baseline justify-between gap-2">
            <span className="text-ink-2">{MEASURE[main].label}</span>
            <span className="text-[17px] font-semibold tabular">{fmtMeasure(main, now)}</span>
          </div>
          {item.was !== null && Math.abs(item.was - now) >= 0.005 && (
            <p className="mt-0.5 text-right text-[12px] text-warning tabular">
              {now > item.was ? "Up" : "Down"} from {fmtMeasure(main, item.was)} before the drawing changed
            </p>
          )}
          {m.unscaled > 0 && <p className="mt-1.5 text-[12.5px] text-warning">Set the scale on the drawing, and this fills in.</p>}
          {m.crossed && <p className="mt-1.5 text-[12.5px] text-danger">An outline crosses itself, so its area is wrong. Drag its corners back into order.</p>}
          {m.toCheck > 0 && !ro && (
            <div className="mt-2 flex items-center justify-between gap-2 text-[12.5px] text-warning">
              {m.toCheck} carried over to check
              <Button variant="secondary" className="h-7" onClick={() => ed.commit(confirmShapes(ed.saved, (_, __, i) => i === item.id))}>
                <Check />
                Looks right
              </Button>
            </div>
          )}
          <dl className="mt-2 grid grid-cols-[1fr_auto] gap-x-3 gap-y-0.5 text-[12.5px] text-subtle tabular">
            {MEASURES_FOR[item.kind]
              .slice(1)
              .filter(
                (k) =>
                  (m.values[k] ?? 0) > 0 &&
                  !(k === "flat" && !item.pitch) &&
                  !(k === "side" && item.sides === 1) &&
                  !(k === "gross" && !item.openings.length) &&
                  !(k === "count" && item.kind !== "count") &&
                  !(k === "base" && !item.openings.some((o) => o.floor) && item.sides === 1),
              )
              .map((k) => (
                <div key={k} className="contents">
                  <dt>{MEASURE[k].label}</dt>
                  <dd>{fmtMeasure(k, m.values[k]!)}</dd>
                </div>
              ))}
          </dl>
          {!ro && (
            <Button
              variant="secondary"
              className="mt-3 w-full"
              onClick={() => {
                ed.setTool(item.kind);
                onDraw?.();
              }}
            >
              <Plus />
              {item.shapes.length ? "Measure more of this" : "Measure it on the drawing"}
            </Button>
          )}
          {item.shapes.length > 0 && (
            <p className="mt-2 text-center text-[12px] text-subtle">
              {item.kind === "count" ? "" : `${item.shapes.length} ${item.shapes.length === 1 ? "shape" : "shapes"}${here < item.shapes.length ? `, ${here} on this drawing` : ""}`}
            </p>
          )}
        </div>

        <Sizes item={item} patch={patch} />
        {item.kind === "wall" && <Openings item={item} patch={patch} />}
        <Work ed={ed} item={item} data={data} />
        {item.kind === "area" && !ro && item.shapes.length > 0 && (
          <Button
            variant="ghost"
            className="self-start"
            onClick={() =>
              ed.addItem(
                ed.freshItem("wall", `${item.name.slice(0, 190)}, walls`, {
                  section: item.section,
                  times: item.times,
                  shapes: item.shapes.map((s) => ({ ...s, id: newKey(), holes: [], closed: true })),
                }),
              )
            }
          >
            <Layers />
            Make walls from this outline
          </Button>
        )}
      </fieldset>
    </div>
  );
}

function Sizes({ item, patch }: { item: Item; patch: (c: Partial<Item>) => void }) {
  return (
    <div className="grid grid-cols-2 gap-x-3 gap-y-2.5">
      {item.kind === "wall" && (
        <>
          <Field label="Wall height">
            <LengthInput value={item.height} onSave={(height) => patch({ height })} />
          </Field>
          <Field label="Sides">
            <select className={control} value={item.sides} onChange={(e) => patch({ sides: e.target.value === "2" ? 2 : 1 })}>
              <option value={1}>One side</option>
              <option value={2}>Both sides</option>
            </select>
          </Field>
        </>
      )}
      {(item.kind === "area" || item.kind === "line") && (
        <Field label={item.kind === "area" ? "Roof pitch" : "Slope"}>
          <NumberInput value={item.pitch} blank max={80} placeholder="Flat" onSave={(pitch) => patch({ pitch })} aria-label="Pitch in degrees" />
        </Field>
      )}
      {item.kind === "line" && (
        <Field label="Width">
          <LengthInput value={item.width} zero placeholder="e.g. 600" onSave={(width) => patch({ width })} />
        </Field>
      )}
      {(item.kind === "area" || item.kind === "line") && (
        <Field label={item.kind === "area" ? "Thickness" : "Depth"}>
          <LengthInput value={item.depth} zero placeholder="For volume" onSave={(depth) => patch({ depth })} />
        </Field>
      )}
      <Field label="Repeat">
        <NumberInput value={item.times} min={1} max={999} whole onSave={(times) => patch({ times })} />
      </Field>
      {item.pitch > 0 && (
        <p className="col-span-2 text-[12px] text-subtle">
          At {item.pitch}°, {item.kind === "area" ? "the sloping area is" : "it's"} {(100 * (1 / Math.cos((item.pitch * Math.PI) / 180) - 1)).toFixed(0)}% more than on the plan.
        </p>
      )}
    </div>
  );
}

function Openings({ item, patch }: { item: Item; patch: (c: Partial<Item>) => void }) {
  const set = (id: string, change: Partial<Item["openings"][number]>) => patch({ openings: item.openings.map((o) => (o.id === id ? { ...o, ...change } : o)) });
  return (
    <div>
      <h3 className="mb-1.5 text-[12.5px] font-medium">Doors and windows to take off</h3>
      {item.openings.length > 0 && (
        <ul className="mb-2 flex flex-col gap-1.5">
          {item.openings.map((o) => (
            <li key={o.id} className="grid grid-cols-[1fr_28px] gap-1.5 rounded-lg bg-surface-2 p-2">
              <input aria-label="Name" className={cn(control, "h-7")} value={o.name} maxLength={80} onChange={(e) => set(o.id, { name: e.target.value })} />
              <IconButton label={`Remove ${o.name}`} className="size-7" onClick={() => patch({ openings: item.openings.filter((x) => x.id !== o.id) })}>
                <X />
              </IconButton>
              <div className="col-span-2 flex items-center gap-1.5 text-subtle">
                <NumberInput aria-label="How many" className="h-7 w-11 flex-none px-1.5 text-center" value={o.n} min={1} max={999} whole onSave={(n) => set(o.id, { n })} />
                <span aria-hidden>of</span>
                <LengthInput aria-label="Width" className="h-7" value={o.w} onSave={(w) => set(o.id, { w })} />
                <span aria-hidden>×</span>
                <LengthInput aria-label="Height" className="h-7" value={o.h} onSave={(h) => set(o.id, { h })} />
              </div>
              <label className="col-span-2 flex items-center gap-2 text-[12px] text-ink-2">
                <input type="checkbox" className="size-3.5 accent-(--brand)" checked={o.floor} onChange={(e) => set(o.id, { floor: e.target.checked })} />
                No skirting across it
              </label>
            </li>
          ))}
        </ul>
      )}
      <select
        aria-label="Add a door or window"
        className={control}
        value=""
        onChange={(e) => {
          const o = OPENINGS[Number(e.target.value)];
          if (o) patch({ openings: [...item.openings, { ...o, id: newKey(), n: 1 }] });
        }}
      >
        <option value="">Add a door or window…</option>
        {OPENINGS.map((o, i) => (
          <option key={o.name} value={i}>
            {o.name} ({o.w} × {o.h})
          </option>
        ))}
      </select>
    </div>
  );
}

// ── Work ─────────────────────────────────────────────────────────────────────

function Work({ ed, item, data }: { ed: TakeoffEditor; item: Item; data: PanelData }) {
  const [open, setOpen] = useState<string | null>(null);
  const [query, setQuery] = useState("");
  const [saving, setSaving] = useState<string | null>(null);
  const [message, setMessage] = useState("");
  const [pending, begin] = useTransition();
  const { values } = ed.measure(item);
  const rates = useMemo(() => new Map(data.library.map((s) => [s.id, s.ratePence])), [data.library]);
  const setLines = (lines: WorkLine[], key?: string, more: Partial<Item> = {}) => ed.patchItem(item.id, { lines: lines.slice(0, 30), ...more }, key);
  const patch = (id: string, change: Partial<WorkLine>, key?: string) =>
    setLines(
      item.lines.map((l) => (l.id === id ? { ...l, ...change } : l)),
      key,
    );
  const found = useMemo(() => searchLibrary(data.library, query, 6), [data.library, query]);
  const line = (name: string, unit: string, serviceId: string | null, per = 1): WorkLine => ({
    id: newKey(),
    name: name.slice(0, 300),
    unit: unit || MEASURE[mainMeasure(item.kind)].unit,
    measure: measureForUnit(item.kind, unit),
    per,
    every: 1,
    waste: 0,
    roundUp: false,
    serviceId,
  });
  const pick = (o: LibraryPickOption) => {
    setLines([...item.lines, ...(o.kind === "bundle" ? o.items.map((i) => line(i.name, i.unit, i.serviceId, i.qty > 0 ? i.qty : 1)) : [line(o.name, o.unit, o.id)])]);
    setQuery("");
  };
  const applySet = (s: WorkSet) => {
    const plain = item.name.startsWith(START_NAMES[item.kind]) && item.lines.length === 0;
    // Rates come from library services of the same name, if there are any.
    const byName = new Map(data.library.filter((l) => l.kind === "service").map((l) => [l.name.toLowerCase(), l]));
    const known = new Set(data.library.map((l) => l.id));
    const lines = freshLines(s.lines).map((l) => {
      const match = l.serviceId ? null : byName.get(l.name.toLowerCase());
      return match && unitOf(match.unit) === MEASURE[l.measure].unit
        ? { ...l, serviceId: match.id, unit: match.unit }
        : { ...l, serviceId: l.serviceId && known.has(l.serviceId) ? l.serviceId : null };
    });
    setLines([...item.lines, ...lines], undefined, plain ? setChanges(s) : {});
  };
  const mine = data.sets.filter((s) => s.kind === item.kind);
  const starters = STARTER_SETS.filter((s) => s.kind === item.kind);

  return (
    <div>
      <h3 className="text-[12.5px] font-medium">Work to price from it</h3>
      <p className="mb-2 text-[12px] text-subtle">
        {item.lines.length ? "Each line goes on the quote with its own quantity." : "Add as many as you like: they're all worked out from the same measurement."}
      </p>
      <ul className="flex flex-col gap-1.5">
        {item.lines.map((l) => {
          const qty = lineQty(l, values);
          const cost = data.prices ? lineCost(l.serviceId, qty, rates) : null;
          const odd = unitOf(l.unit) !== null && l.per === 1 && l.every === 1 && unitOf(l.unit) !== MEASURE[l.measure].unit;
          return (
            <li key={l.id} className="rounded-lg shadow-ring">
              <button
                type="button"
                aria-expanded={open === l.id}
                onClick={() => setOpen(open === l.id ? null : l.id)}
                className="flex w-full items-center gap-2 px-2.5 py-2 text-left"
              >
                <span className="min-w-0 flex-1">
                  <span className="block truncate font-medium">{l.name}</span>
                  <span className={cn("block text-[12px]", odd ? "text-warning" : "text-subtle")}>
                    {odd
                      ? `Priced per ${l.unit}, measured in ${MEASURE[l.measure].unit}`
                      : [MEASURE[l.measure].label, l.waste ? `${l.waste}% waste` : "", data.prices && cost === null ? "no rate" : ""].filter(Boolean).join(" · ")}
                  </span>
                </span>
                <span className="flex-none text-right tabular">
                  <span className="block">
                    {fmtQty(qty)} {l.unit}
                  </span>
                  {cost !== null && <span className="block text-[12px] text-subtle">{formatGBP(cost)}</span>}
                </span>
                <ChevronDown className={cn("size-3.5 flex-none text-subtle", open === l.id && "rotate-180")} />
              </button>
              {open === l.id && (
                <div className="grid grid-cols-2 gap-x-3 gap-y-2.5 border-t border-hairline p-2.5">
                  <Field label="Name on the quote" className="col-span-2">
                    <input className={control} value={l.name} maxLength={300} onChange={(e) => e.target.value.trim() && patch(l.id, { name: e.target.value }, `line:${l.id}`)} />
                  </Field>
                  <Field label="Rate from your library" className="col-span-2">
                    <select
                      className={control}
                      value={l.serviceId ?? ""}
                      onChange={(e) => {
                        const s = data.library.find((x) => x.id === e.target.value);
                        patch(
                          l.id,
                          s
                            ? {
                                serviceId: s.id,
                                name: s.name,
                                unit: s.unit,
                                ...(unitOf(s.unit) && unitOf(s.unit) !== MEASURE[l.measure].unit ? { measure: measureForUnit(item.kind, s.unit) } : {}),
                              }
                            : { serviceId: null },
                        );
                      }}
                    >
                      <option value="">No rate yet</option>
                      {data.library
                        .filter((s) => s.kind === "service")
                        .map((s) => (
                          <option key={s.id} value={s.id}>
                            {s.name} (per {s.unit})
                          </option>
                        ))}
                    </select>
                  </Field>
                  <Field label="Priced from">
                    <select className={control} value={l.measure} onChange={(e) => patch(l.id, { measure: e.target.value as WorkLine["measure"] })}>
                      {MEASURES_FOR[item.kind].map((k) => (
                        <option key={k} value={k}>
                          {MEASURE[k].label}
                        </option>
                      ))}
                    </select>
                  </Field>
                  <Field label="Unit">
                    <Typed value={l.unit} show={(v) => v} read={(t) => (t && t.length <= 50 ? t : null)} onSave={(unit) => patch(l.id, { unit })} disabled={l.serviceId !== null} />
                  </Field>
                  <Field label="Waste %">
                    <NumberInput value={l.waste} max={100} onSave={(waste) => patch(l.id, { waste })} />
                  </Field>
                  <label className="flex items-center gap-2 self-end pb-1.5 text-[12.5px]">
                    <input type="checkbox" className="size-4 accent-(--brand)" checked={l.roundUp} onChange={(e) => patch(l.id, { roundUp: e.target.checked })} />
                    Round up to whole
                  </label>
                  <div className="col-span-2 flex flex-wrap items-center gap-1.5 text-[12.5px] text-ink-2">
                    <NumberInput aria-label="How many of the unit" className="w-16" value={l.per} min={0.0001} max={100_000} onSave={(per) => patch(l.id, { per })} />
                    {l.unit} for every
                    <NumberInput aria-label="For every so much measured" className="w-16" value={l.every} min={0.0001} max={100_000} onSave={(every) => patch(l.id, { every })} />
                    {MEASURE[l.measure].unit === "each" ? "counted" : MEASURE[l.measure].unit}
                  </div>
                  <Button variant="ghost" className="col-span-2 justify-self-start text-danger" onClick={() => setLines(item.lines.filter((x) => x.id !== l.id))}>
                    <Trash2 />
                    Remove
                  </Button>
                </div>
              )}
            </li>
          );
        })}
      </ul>

      {!ed.readOnly && item.lines.length < 30 && (
        <form
          className="relative mt-2"
          onSubmit={(e) => {
            e.preventDefault();
            if (found[0] && found[0].name.toLowerCase() === query.trim().toLowerCase()) pick(found[0]);
            else if (query.trim()) {
              setLines([...item.lines, line(query.trim(), "", null)]);
              setQuery("");
            }
          }}
        >
          <input className={control} aria-label="Add work" placeholder="Add work: search your library, or type it" value={query} onChange={(e) => setQuery(e.target.value)} />
          {query.trim() && (
            <div className="mt-1 overflow-hidden rounded-lg bg-popover shadow-pop">
              {found.map((o) => (
                <button key={o.id} type="button" onClick={() => pick(o)} className="flex w-full items-baseline gap-2 px-2.5 py-2 text-left hover:bg-hover">
                  <span className="min-w-0 flex-1 truncate">{o.name}</span>
                  <span className="flex-none text-[12px] text-subtle">
                    {o.kind === "bundle" ? "Bundle" : data.prices ? `${formatGBP(o.ratePence)} per ${o.unit}` : `per ${o.unit}`}
                  </span>
                </button>
              ))}
              <button type="submit" className="flex w-full items-center gap-1.5 border-t border-hairline px-2.5 py-2 text-left text-ink-2 first:border-0 hover:bg-hover">
                <Plus className="size-3.5" />
                <span className="truncate">Add “{query.trim()}” without a rate</span>
              </button>
            </div>
          )}
        </form>
      )}

      {!ed.readOnly && (
        <div className="mt-2 flex flex-wrap gap-1.5">
          <DropdownMenu.Root>
            <DropdownMenu.Trigger asChild>
              <Button variant="secondary" className="h-7">
                <Layers />
                Add a set
              </Button>
            </DropdownMenu.Trigger>
            <DropdownMenu.Portal>
              <DropdownMenu.Content
                align="start"
                sideOffset={6}
                className="z-50 max-h-[min(420px,var(--radix-dropdown-menu-content-available-height))] w-[280px] overflow-auto rounded-xl bg-popover p-1 text-[13px] text-ink shadow-pop"
              >
                {[
                  ["Your sets", mine],
                  ["Ready-made", starters],
                ].map(([title, sets]) =>
                  (sets as WorkSet[]).length ? (
                    <DropdownMenu.Group key={title as string}>
                      <DropdownMenu.Label className="px-2.5 pt-2 pb-1 text-[11.5px] text-subtle">{title as string}</DropdownMenu.Label>
                      {(sets as WorkSet[]).map((s) => (
                        <DropdownMenu.Item key={s.id} onSelect={() => applySet(s)} className="cursor-default rounded-md px-2.5 py-2 outline-none data-[highlighted]:bg-hover">
                          <span className="block font-medium">{s.name}</span>
                          <span className="block text-[12px] text-subtle">{s.lines.map((l) => l.name).join(", ")}</span>
                        </DropdownMenu.Item>
                      ))}
                    </DropdownMenu.Group>
                  ) : null,
                )}
              </DropdownMenu.Content>
            </DropdownMenu.Portal>
          </DropdownMenu.Root>
          {item.lines.length > 0 && saving === null && (
            <Button variant="ghost" className="h-7" onClick={() => (setSaving(item.name), setMessage(""))}>
              Save as a set
            </Button>
          )}
        </div>
      )}
      {saving !== null && (
        <form
          ref={(el) => el?.scrollIntoView({ block: "nearest" })}
          className="mt-2 flex flex-col gap-2 rounded-lg bg-surface-2 p-2.5"
          onSubmit={(e) => {
            e.preventDefault();
            const name = saving.trim();
            if (!name) return;
            begin(async () => {
              const r = await saveSetAction({ name, kind: item.kind, lines: item.lines }).catch(() => ({
                ok: false as const,
                message: "Couldn't save it. Check your connection.",
              }));
              if (!r.ok) return setMessage(r.message);
              data.setSets([...data.sets.filter((s) => s.id !== r.id), { id: r.id, name, kind: item.kind, lines: item.lines }].sort((a, b) => a.name.localeCompare(b.name)));
              setSaving(null);
              setMessage("Saved. It's under Add a set from now on.");
            });
          }}
        >
          <Field label="Set name" hint="Same name as one of yours? It replaces it.">
            <input className={control} autoFocus value={saving} maxLength={200} onChange={(e) => setSaving(e.target.value)} />
          </Field>
          <div className="flex gap-1.5">
            <Button type="submit" className="h-7" disabled={pending}>
              Save set
            </Button>
            <Button variant="ghost" className="h-7" onClick={() => setSaving(null)}>
              Cancel
            </Button>
          </div>
          {mine.length > 0 && (
            <div className="border-t border-hairline pt-2 text-[12px]">
              <p className="text-subtle">Your sets for this kind of measurement:</p>
              {mine.map((s) => (
                <div key={s.id} className="flex items-center justify-between">
                  <span className="truncate">{s.name}</span>
                  <IconButton
                    label={`Delete the set ${s.name}`}
                    className="size-7"
                    onClick={() =>
                      begin(async () => {
                        const r = await deleteSetAction(s.id).catch(() => null);
                        if (r?.ok) data.setSets(data.sets.filter((x) => x.id !== s.id));
                      })
                    }
                  >
                    <Trash2 />
                  </IconButton>
                </div>
              ))}
            </div>
          )}
        </form>
      )}
      {message && (
        <p role="status" className="mt-2 text-[12.5px] text-ink-2">
          {message}
        </p>
      )}
    </div>
  );
}
