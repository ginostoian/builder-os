"use client";

import { useState } from "react";
import { Copy, FlipHorizontal2, FlipVertical2, RotateCw, Scissors, Trash2 } from "lucide-react";
import { OPENINGS, itemType, openingType } from "@/core/floorplan/catalogue";
import { duplicate, nameRoom, patch, remove, rotateItems, splitWall } from "@/core/floorplan/edit";
import { formatArea, formatLength, lerp, parseLength, turn } from "@/core/floorplan/geometry";
import { PLAN_LIMITS, WALL_KINDS, WALL_KIND_LABEL, type Item, type Label, type Opening, type Wall } from "@/core/floorplan/plan";
import { planTotals, type Room } from "@/core/floorplan/rooms";
import { insideLength, setInsideLength } from "@/core/floorplan/walls";
import { control } from "@/components/app/form-fields";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { useEditor, type PlanEditor } from "./editor";

/** Commits when you press Enter or leave the box; puts the old value back if it makes no sense. */
export function Commit({ label, value, onCommit, suffix, className, autoFocus, maxLength = 12, numeric = false }: { label: string; value: string; onCommit: (text: string) => boolean | void; suffix?: string; className?: string; autoFocus?: boolean; maxLength?: number; numeric?: boolean }) {
  const [draft, setDraft] = useState<string | null>(null);
  const done = () => {
    if (draft !== null && draft !== value) onCommit(draft);
    setDraft(null);
  };
  return (
    <label className={cn("flex flex-col gap-1", className)}>
      <span className="text-[12px] text-ink-2">{label}</span>
      <span className="relative">
        <input
          value={draft ?? value}
          inputMode={numeric ? "decimal" : undefined}
          maxLength={maxLength}
          autoFocus={autoFocus}
          onFocus={(e) => e.target.select()}
          onChange={(e) => setDraft(e.target.value)}
          onBlur={done}
          onKeyDown={(e) => {
            if (e.key === "Enter") e.currentTarget.blur();
            if (e.key === "Escape") {
              e.stopPropagation();
              setDraft(null);
            }
          }}
          className={cn(control, suffix && "pr-9", numeric && "tabular")}
        />
        {suffix && <span className="pointer-events-none absolute top-1/2 right-2.5 -translate-y-1/2 text-[12px] text-subtle">{suffix}</span>}
      </span>
    </label>
  );
}

/** A size in millimetres. Also takes "3.2m". */
export function Size({ label, value, min, max, onChange }: { label: string; value: number; min: number; max: number; onChange: (mm: number) => void }) {
  return (
    <Commit
      label={label}
      value={String(value)}
      suffix="mm"
      numeric
      onCommit={(text) => {
        const plain = /^\d+$/.test(text.trim()) ? Number(text) : parseLength(text);
        if (plain !== null && plain >= min && plain <= max) onChange(plain);
      }}
    />
  );
}

export function Chips<T extends string | number>({ label, options, value, onChange }: { label: string; options: { value: T; label: string }[]; value: T; onChange: (v: T) => void }) {
  return (
    <div className="flex flex-col gap-1" role="group" aria-label={label}>
      <span className="text-[12px] text-ink-2">{label}</span>
      <div className="flex flex-wrap gap-1">
        {options.map((o) => (
          <button key={o.value} type="button" aria-pressed={o.value === value} onClick={() => onChange(o.value)} className={cn("h-7 rounded-md px-2.5 text-[12px] font-medium", o.value === value ? "bg-ink text-on-ink" : "bg-card text-ink-2 shadow-ring hover:bg-hover")}>
            {o.label}
          </button>
        ))}
      </div>
    </div>
  );
}

export const Heading = ({ title, hint }: { title: string; hint?: string }) => (
  <div>
    <h2 className="text-[13.5px] font-semibold">{title}</h2>
    {hint && <p className="text-[12px] text-subtle">{hint}</p>}
  </div>
);
const Fact = ({ label, value }: { label: string; value: string }) => (
  <div className="flex justify-between gap-3">
    <dt className="text-ink-2">{label}</dt>
    <dd className="tabular">{value}</dd>
  </div>
);

const THICKNESS = [100, 150, 215, 300].map((t) => ({ value: t, label: String(t) }));
const KINDS = WALL_KINDS.map((k) => ({ value: k, label: WALL_KIND_LABEL[k] }));

function Actions({ ed, children }: { ed: PlanEditor; children?: React.ReactNode }) {
  return (
    <div className="flex flex-wrap gap-1.5">
      {children}
      <Button
        variant="secondary"
        onClick={() => {
          const made = duplicate(ed.doc, ed.selection);
          ed.commit(made.doc);
          ed.select(made.refs);
        }}
      >
        <Copy />
        Duplicate
      </Button>
      <Button variant="secondary" className="text-danger" onClick={() => ed.commit(remove(ed.doc, ed.selection))}>
        <Trash2 />
        Delete
      </Button>
    </div>
  );
}

function WallPanel({ ed, w }: { ed: PlanEditor; w: Wall }) {
  const set = (change: Partial<Wall>) => ed.commit(patch(ed.doc, { kind: "wall", id: w.id }, change));
  return (
    <>
      <Heading title="Wall" hint="Length is inside, from wall to wall." />
      <Size label="Length" value={insideLength(w, ed.doc.walls)} min={50} max={PLAN_LIMITS.size * 3} onChange={(mm) => ed.commit(setInsideLength(ed.doc, w.id, mm))} />
      <Size label="Thickness" value={w.t} min={20} max={1_000} onChange={(t) => set({ t })} />
      <Chips label="This wall is" options={KINDS} value={w.kind} onChange={(kind) => set({ kind })} />
      <Actions ed={ed}>
        <Button variant="secondary" onClick={() => ed.commit(splitWall(ed.doc, w.id, lerp(w.a, w.b, 0.5)))}>
          <Scissors />
          Split
        </Button>
      </Actions>
    </>
  );
}

function OpeningPanel({ ed, o }: { ed: PlanEditor; o: Opening }) {
  const type = openingType(o.type);
  const set = (change: Partial<Opening>) => ed.commit(patch(ed.doc, { kind: "opening", id: o.id }, change));
  return (
    <>
      <Heading title={type.label} hint="Drag it along the wall, or onto another one." />
      <label className="flex flex-col gap-1">
        <span className="text-[12px] text-ink-2">Type</span>
        <select className={control} value={o.type} onChange={(e) => set({ type: e.target.value })}>
          {OPENINGS.filter((x) => x.category === type.category).map((x) => (
            <option key={x.id} value={x.id}>
              {x.label}
            </option>
          ))}
        </select>
      </label>
      <Size label="Width" value={o.w} min={200} max={10_000} onChange={(w) => set({ w })} />
      <Actions ed={ed}>
        <Button variant="secondary" onClick={() => set({ flip: !o.flip })}>
          <FlipHorizontal2 />
          Flip
        </Button>
        <Button variant="secondary" onClick={() => set({ swap: !o.swap })}>
          <FlipVertical2 />
          Other side
        </Button>
      </Actions>
    </>
  );
}

function ItemPanel({ ed, i }: { ed: PlanEditor; i: Item }) {
  const ref = { kind: "item" as const, id: i.id };
  const set = (change: Partial<Item>) => ed.commit(patch(ed.doc, ref, change));
  return (
    <>
      <Heading title={itemType(i.type).label} />
      <div className="grid grid-cols-2 gap-2.5">
        <Size label="Width" value={i.w} min={50} max={PLAN_LIMITS.size} onChange={(w) => set({ w })} />
        <Size label="Depth" value={i.d} min={50} max={PLAN_LIMITS.size} onChange={(d) => set({ d })} />
      </div>
      <Commit
        label="Angle"
        value={String(Math.round(i.r))}
        suffix="°"
        numeric
        onCommit={(t) => {
          const n = Number(t);
          if (t.trim() && Number.isFinite(n)) set({ r: turn(Math.round(n)) });
        }}
      />
      <Actions ed={ed}>
        <Button variant="secondary" onClick={() => ed.commit(rotateItems(ed.doc, [ref], 90))}>
          <RotateCw />
          Turn
        </Button>
        <Button variant="secondary" onClick={() => set({ flip: !i.flip })}>
          <FlipHorizontal2 />
          Flip
        </Button>
      </Actions>
    </>
  );
}

function LabelPanel({ ed, l }: { ed: PlanEditor; l: Label }) {
  const fresh = l.text === "Room" || l.text === "Note";
  return (
    <>
      <Heading title="Text" hint="Inside a room, this is the room's name." />
      <Commit
        label="Text"
        value={l.text}
        maxLength={PLAN_LIMITS.text}
        autoFocus={fresh}
        onCommit={(t) => {
          if (t.trim()) ed.commit(patch(ed.doc, { kind: "label", id: l.id }, { text: t.trim() }));
        }}
      />
      <Actions ed={ed} />
    </>
  );
}

function RoomPanel({ ed, r }: { ed: PlanEditor; r: Room }) {
  const h = ed.doc.settings.ceiling;
  return (
    <>
      <Heading title={r.label?.text ?? "Room"} hint="Measured inside the walls." />
      <Commit label="Name" value={r.label?.text ?? ""} maxLength={PLAN_LIMITS.text} onCommit={(t) => ed.commit(nameRoom(ed.doc, r, t))} />
      <dl className="flex flex-col gap-1.5">
        <Fact label="Floor" value={formatArea(r.area)} />
        <Fact label="Around the walls" value={formatLength(r.perimeter)} />
        <Fact label={`Walls at ${(h / 1000).toFixed(2)} m high`} value={formatArea(r.perimeter * h)} />
      </dl>
      <p className="text-[12px] text-subtle">Wall area is before taking off doors and windows.</p>
    </>
  );
}

function DrawPanel({ ed }: { ed: PlanEditor }) {
  const o = ed.options;
  return (
    <>
      <Heading title="New walls" hint="Used for the next ones you draw." />
      <Chips label="Thickness (mm)" options={THICKNESS} value={o.thickness} onChange={(thickness) => ed.setOptions({ thickness })} />
      <Size label="Or another thickness" value={o.thickness} min={20} max={1_000} onChange={(thickness) => ed.setOptions({ thickness })} />
      <Chips label="They are" options={KINDS} value={o.wallKind} onChange={(wallKind) => ed.setOptions({ wallKind })} />
    </>
  );
}

function PlanPanel({ ed }: { ed: PlanEditor }) {
  const totals = planTotals(ed.doc, ed.rooms);
  return (
    <>
      <Heading title="This plan" />
      {ed.rooms.length === 0 ? (
        <p className="text-ink-2">Rooms show up here with their floor area once their walls join all the way round.</p>
      ) : (
        <>
          <ul className="-mx-2 flex flex-col">
            {ed.rooms.map((r, i) => (
              <li key={i}>
                <button type="button" onClick={() => ed.select([], r.centre)} className="flex w-full justify-between gap-3 rounded-md px-2 py-1.5 text-left hover:bg-hover">
                  <span className={cn("truncate", !r.label && "text-subtle")}>{r.label?.text ?? "Unnamed room"}</span>
                  <span className="tabular">{formatArea(r.area)}</span>
                </button>
              </li>
            ))}
          </ul>
          <dl className="border-t border-hairline pt-2.5 font-medium">
            <Fact label="Total floor" value={formatArea(totals.floor)} />
          </dl>
        </>
      )}
      <Size label="Ceiling height" value={ed.doc.settings.ceiling} min={1_000} max={10_000} onChange={(ceiling) => ed.commit({ ...ed.doc, settings: { ...ed.doc.settings, ceiling } })} />
    </>
  );
}

/** Details of whatever's selected. Keyed, so half-typed values never carry over to the next thing. */
export function Inspector({ ed }: { ed: PlanEditor }) {
  useEditor(ed);
  const [ref] = ed.selection;
  const body = () => {
    if (ed.selection.length > 1)
      return (
        <>
          <Heading title={`${ed.selection.length} things selected`} hint="Drag any of them to move them all." />
          <Actions ed={ed} />
        </>
      );
    const find = <T extends { id: string }>(list: T[]) => list.find((x) => x.id === ref?.id);
    if (ref?.kind === "wall") {
      const w = find(ed.doc.walls);
      return w && <WallPanel ed={ed} w={w} />;
    }
    if (ref?.kind === "opening") {
      const o = find(ed.doc.openings);
      return o && <OpeningPanel ed={ed} o={o} />;
    }
    if (ref?.kind === "item") {
      const i = find(ed.doc.items);
      return i && <ItemPanel ed={ed} i={i} />;
    }
    if (ref?.kind === "label") {
      const l = find(ed.doc.labels);
      return l && <LabelPanel ed={ed} l={l} />;
    }
    if (ed.toolId === "wall" || ed.toolId === "room") return <DrawPanel ed={ed} />;
    return ed.room ? <RoomPanel ed={ed} r={ed.room} /> : <PlanPanel ed={ed} />;
  };
  return (
    <div key={ed.selection.map((r) => r.id).join() || `${ed.toolId}:${ed.roomPoint?.x}:${ed.roomPoint?.y}`} className="flex flex-col gap-3.5 p-4">
      {body()}
    </div>
  );
}
