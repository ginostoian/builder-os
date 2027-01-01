"use client";

import { useMemo } from "react";
import { CircleAlert, TriangleAlert, WandSparkles, X } from "lucide-react";
import type { PlanDoc } from "@/core/floorplan/plan";
import type { Check } from "@/core/kitchen/checks";
import { fixesFor } from "@/core/kitchen/fixes";
import { kitchenOf } from "@/core/kitchen/place";
import { Button } from "@/components/ui/button";
import type { KitchenEditor } from "./editor";

export const problemCount = (n: number) => `${n} ${n === 1 ? "problem" : "problems"}`;

/** One thing to put right, with buttons that do it. */
export function Problem({ ed, doc, check, onPick }: { ed: KitchenEditor; doc: PlanDoc; check: Check; onPick?: () => void }) {
  const fixes = useMemo(() => fixesFor(doc, kitchenOf(doc), check), [doc, check]);
  const Icon = check.serious ? CircleAlert : TriangleAlert;
  const text = <span className="min-w-0 flex-1">{check.text}</span>;
  const icon = <Icon className={`mt-0.5 size-3.5 flex-none ${check.serious ? "text-danger" : "text-warning"}`} />;
  return (
    <li className={`rounded-lg px-2 py-1.5 text-[12.5px] leading-snug ${check.serious ? "bg-danger-soft" : ""}`}>
      {onPick && check.units[0] ? (
        <button type="button" onClick={onPick} className="flex w-full items-start gap-2 text-left hover:underline">
          {icon}
          {text}
        </button>
      ) : (
        <p className="flex items-start gap-2">
          {icon}
          {text}
        </p>
      )}
      {fixes.length > 0 && (
        <div className="mt-1.5 flex flex-wrap gap-1 pl-5.5">
          {fixes.map((f) => (
            <Button key={f.label} variant="secondary" className="h-auto min-h-8 max-w-full shrink px-2.5 py-1 text-left whitespace-normal" onClick={() => ed.commit(f.kitchen)}>
              <WandSparkles />
              {f.label}
            </Button>
          ))}
        </div>
      )}
    </li>
  );
}

/** Why something didn't go where it was dropped, over the view, until the next change. */
export function DropNotice({ ed }: { ed: KitchenEditor }) {
  const n = ed.notice;
  if (!n) return null;
  return (
    <div role="status" className="absolute inset-x-3 bottom-3 z-10 mx-auto flex max-w-[440px] flex-col gap-2.5 rounded-xl bg-card p-3 text-[13px] shadow-pop sm:bottom-14">
      <div className="flex items-start gap-2">
        <TriangleAlert className="mt-0.5 size-4 flex-none text-warning" />
        <p className="flex-1 leading-snug">{n.text}</p>
        <button type="button" aria-label="Dismiss" className="text-ink-2 hover:text-ink" onClick={ed.dismiss}>
          <X className="size-4" />
        </button>
      </div>
      {n.fix && (
        <Button className="self-start" onClick={() => ed.commit(n.fix!.kitchen)}>
          <WandSparkles />
          {n.fix.label}
        </Button>
      )}
    </div>
  );
}

/** Before a kitchen leaves the company: say what's wrong, and make sure it's been seen. */
export function CheckedFirst({ problems, ok, onOk, onShow }: { problems: Check[]; ok: boolean; onOk: (ok: boolean) => void; onShow: () => void }) {
  if (!problems.length) return null;
  return (
    <div className="flex flex-col gap-2.5 rounded-xl bg-danger-soft p-3">
      <p className="flex items-center gap-2 font-medium">
        <CircleAlert className="size-4 flex-none text-danger" />
        This kitchen has {problemCount(problems.length)}
      </p>
      <ul className="flex list-disc flex-col gap-1 pl-10 text-[12.5px] leading-snug">
        {problems.slice(0, 4).map((c) => (
          <li key={c.id}>{c.text}</li>
        ))}
        {problems.length > 4 && <li>And {problems.length - 4} more.</li>}
      </ul>
      <div className="flex flex-wrap items-center justify-between gap-3 pl-6">
        <label className="flex cursor-pointer items-center gap-2.5">
          <input type="checkbox" className="size-4 accent-(--brand)" checked={ok} onChange={(e) => onOk(e.target.checked)} />
          I&apos;ve checked, carry on anyway
        </label>
        <Button type="button" variant="secondary" onClick={onShow}>
          Show me
        </Button>
      </div>
    </div>
  );
}
