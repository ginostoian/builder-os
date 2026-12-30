"use client";

import { useState } from "react";
import { DropdownMenu } from "radix-ui";
import { Check, Ellipsis, FileText, Plus, Trash2 } from "lucide-react";
import { control } from "@/components/app/form-fields";
import { Button } from "@/components/ui/button";
import { TAKEOFF_LIMITS, type Sheet } from "@/core/takeoff/doc";
import { showScale } from "@/core/takeoff/measure";
import { SAME, confirmShapes, realign } from "@/core/takeoff/revise";
import { cn } from "@/lib/utils";
import { useTakeoff, type TakeoffEditor } from "./editor";
import { ScaleStatus } from "./scale-bar";

const item = "flex w-full cursor-default items-center gap-2.5 rounded-md px-2.5 py-2 outline-none data-[highlighted]:bg-hover data-[disabled]:opacity-40 [&_svg]:size-3.5";

export const toCheck = (ed: TakeoffEditor, sheetId: string) => ed.doc.items.reduce((n, i) => n + i.shapes.filter((s) => s.sheetId === sheetId && s.check).length, 0);

export function SheetsPanel({ ed, onAdd, onRevise, onPick }: { ed: TakeoffEditor; onAdd: () => void; onRevise: (s: Sheet) => void; onPick?: () => void }) {
  useTakeoff(ed);
  const [naming, setNaming] = useState<string | null>(null);
  const { sheets, items } = ed.doc;
  const remove = (s: Sheet) => {
    const used = items.some((i) => i.shapes.some((x) => x.sheetId === s.id));
    ed.commit({
      ...ed.saved,
      sheets: ed.saved.sheets.filter((x) => x.id !== s.id),
      items: ed.saved.items.map((i) => (i.shapes.some((x) => x.sheetId === s.id) ? { ...i, shapes: i.shapes.filter((x) => x.sheetId !== s.id) } : i)),
    });
    if (ed.sheetId !== s.id) ed.openSheet(ed.sheetId);
    else ed.fit();
    ed.say(`${s.name} removed${used ? ", with what was measured on it" : ""}. Undo brings it back.`);
  };
  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <div className="flex flex-none items-center px-4 pt-3.5 pb-2">
        <h2 className="flex-1 text-[13.5px] font-semibold">Drawings</h2>
        {!ed.readOnly && sheets.length < TAKEOFF_LIMITS.sheets && (
          <Button variant="secondary" className="h-7" onClick={onAdd}>
            <Plus />
            Add
          </Button>
        )}
      </div>
      <ul className="min-h-0 flex-1 overflow-auto px-2 pb-3">
        {sheets.map((s) => {
          const on = s.id === ed.sheetId;
          const waiting = toCheck(ed, s.id);
          return (
            <li key={s.id} className={cn("mb-1 rounded-lg", on ? "bg-surface-2 shadow-ring" : "hover:bg-hover")}>
              <div className="flex items-center">
                {naming === s.id ? (
                  <input
                    autoFocus
                    aria-label="Drawing name"
                    className={cn(control, "m-1.5 h-8")}
                    defaultValue={s.name}
                    maxLength={200}
                    onBlur={(e) => {
                      const name = e.target.value.trim();
                      if (name && name !== s.name) ed.patchSheet(s.id, { name });
                      setNaming(null);
                    }}
                    onKeyDown={(e) => {
                      if (e.key === "Enter") e.currentTarget.blur();
                      if (e.key === "Escape") setNaming(null);
                    }}
                  />
                ) : (
                  <button
                    type="button"
                    aria-current={on || undefined}
                    onClick={() => {
                      if (!on) ed.openSheet(s.id);
                      onPick?.();
                    }}
                    onDoubleClick={() => !ed.readOnly && setNaming(s.id)}
                    className="flex min-w-0 flex-1 items-start gap-2.5 px-2.5 py-2 text-left"
                  >
                    <FileText className="mt-0.5 size-4 flex-none text-subtle" />
                    <span className="min-w-0">
                      <span className="line-clamp-2 font-medium break-words">{s.name}</span>
                      <span className={cn("block text-[12px]", s.scale ? "text-subtle" : "text-warning")}>{showScale(s.scale)}</span>
                    </span>
                  </button>
                )}
                {!ed.readOnly && (
                  <DropdownMenu.Root>
                    <DropdownMenu.Trigger
                      aria-label={`Options for ${s.name}`}
                      className="mr-1.5 flex size-7 flex-none items-center justify-center rounded-md text-subtle hover:bg-hover hover:text-ink"
                    >
                      <Ellipsis className="size-4" />
                    </DropdownMenu.Trigger>
                    <DropdownMenu.Portal>
                      <DropdownMenu.Content align="end" sideOffset={4} className="z-50 w-[220px] rounded-xl bg-popover p-1 text-[13px] text-ink shadow-pop">
                        <DropdownMenu.Item className={item} onSelect={() => window.setTimeout(() => setNaming(s.id), 0)}>
                          Rename
                        </DropdownMenu.Item>
                        <DropdownMenu.Item
                          className={item}
                          onSelect={() => {
                            ed.openSheet(s.id);
                            ed.setTool("scale");
                            onPick?.();
                          }}
                        >
                          {s.scale ? "Change the scale" : "Set the scale"}
                        </DropdownMenu.Item>
                        <DropdownMenu.Item className={item} onSelect={() => onRevise(s)}>
                          Replace with a revised drawing
                        </DropdownMenu.Item>
                        <DropdownMenu.Item className={cn(item, "text-danger")} onSelect={() => remove(s)}>
                          <Trash2 />
                          Remove
                        </DropdownMenu.Item>
                      </DropdownMenu.Content>
                    </DropdownMenu.Portal>
                  </DropdownMenu.Root>
                )}
              </div>
              {on && (
                <div className="flex flex-col gap-2 px-2.5 pb-2.5">
                  <ScaleStatus ed={ed} sheet={s} />
                  {s.prev && <Revision ed={ed} sheet={s} waiting={waiting} onPick={onPick} />}
                </div>
              )}
            </li>
          );
        })}
      </ul>
    </div>
  );
}

/** After a drawing's been replaced: see what moved, line the two up, and tick off what was carried over. */
function Revision({ ed, sheet, waiting, onPick }: { ed: TakeoffEditor; sheet: Sheet; waiting: number; onPick?: () => void }) {
  const { t } = sheet.prev!;
  return (
    <div className="flex flex-col gap-2 rounded-lg bg-card p-2.5 text-[12.5px] shadow-ring">
      <label className="flex items-start gap-2">
        <input type="checkbox" className="mt-0.5 size-3.5 accent-(--brand)" checked={ed.options.compare} onChange={(e) => ed.setOptions({ compare: e.target.checked })} />
        <span>
          Compare with the old drawing
          <span className="mt-0.5 block text-[12px] text-subtle">
            <b className="font-medium text-[#dc2626] dark:text-[#f87171]">Red</b> was taken out, <b className="font-medium text-[#2563eb] dark:text-[#60a5fa]">blue</b> is new. Dark
            is the same on both.
          </span>
        </span>
      </label>
      {!ed.readOnly && (
        <div className="flex flex-wrap gap-1.5">
          <Button
            variant="secondary"
            className="h-7"
            onClick={() => {
              ed.setOptions({ compare: true });
              ed.setTool("align");
              onPick?.();
            }}
          >
            Line them up
          </Button>
          {(t.b !== 0 || t.x !== 0 || t.y !== 0) && (
            <Button variant="ghost" className="h-7" onClick={() => ed.commit(realign(ed.saved, sheet.id, SAME))}>
              Reset
            </Button>
          )}
        </div>
      )}
      {waiting > 0 ? (
        <div className="flex flex-col items-start gap-1.5 border-t border-hairline pt-2">
          <span className="text-warning">
            {waiting} {waiting === 1 ? "measurement" : "measurements"} carried over, shown dashed. Move any that changed.
          </span>
          {!ed.readOnly && (
            <Button variant="secondary" className="h-7" onClick={() => ed.commit(confirmShapes(ed.saved, (_, on) => on === sheet.id))}>
              <Check />
              All checked
            </Button>
          )}
        </div>
      ) : (
        !ed.readOnly && (
          <button
            type="button"
            className="self-start text-[12px] text-subtle underline underline-offset-2 hover:text-ink"
            onClick={() =>
              ed.commit({
                ...ed.saved,
                sheets: ed.saved.sheets.map((s) => (s.id === sheet.id ? { ...s, prev: null } : s)),
                items: ed.saved.items.map((i) => (i.was === null ? i : { ...i, was: null })),
              })
            }
          >
            Finished: forget the old drawing
          </button>
        )
      )}
    </div>
  );
}
