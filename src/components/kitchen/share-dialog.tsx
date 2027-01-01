"use client";

import { useState, useTransition } from "react";
import { Check, Copy, ExternalLink } from "lucide-react";
import { shareKitchenAction, stopSharingKitchenAction } from "@/app/app/floor-plans/kitchen-actions";
import { HANDLES } from "@/core/kitchen/finishes";
import type { Kitchen } from "@/core/kitchen/model";
import { describeChange, finishesFor, type Finishes, type KitchenRange, type ShareSettings, type StyleChange } from "@/core/kitchen/share";
import { Field, control } from "@/components/app/form-fields";
import type { Check as Found } from "@/core/kitchen/checks";
import { CheckedFirst } from "./problems";
import { Button } from "@/components/ui/button";
import { DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { cn } from "@/lib/utils";
import { Swatch } from "./swatch";
import { swatchStyle } from "./swatch-style";

export type Feedback = { id: string; name: string; message: string; style: StyleChange | null; createdAt: Date };
export type Shared = { url: string; at: Date } | null;

const GROUPS: { id: keyof Finishes; label: string; max: number }[] = [
  { id: "fronts", label: "Door colours", max: 60 },
  { id: "handles", label: "Handles", max: 30 },
  { id: "worktops", label: "Worktops", max: 40 },
  { id: "floors", label: "Floors", max: 30 },
];
const idOf = (x: { name: string; style?: string; colour: string }) => `${x.name}|${x.style ?? ""}|${x.colour}`;

/** Turns on a private link, and says what the client may swap. */
export function ShareKitchen({
  planId,
  kitchen,
  range,
  share,
  shared,
  canPrice,
  problems,
  onShow,
  beforeSend,
  onShared,
}: {
  planId: string;
  kitchen: Kitchen;
  range: KitchenRange | null;
  share: ShareSettings | null;
  shared: Shared;
  canPrice: boolean;
  problems: Found[];
  onShow: () => void;
  beforeSend: () => Promise<boolean>;
  onShared: (s: Shared, settings: ShareSettings | null) => void;
}) {
  const offer = finishesFor(kitchen.style, range);
  const [picked, setPicked] = useState<Record<keyof Finishes, Set<string>>>(() => {
    const from = (id: keyof Finishes) => new Set((share ? share.choices[id] : offer[id]).map(idOf));
    return { fronts: from("fronts"), handles: from("handles"), worktops: from("worktops"), floors: from("floors") };
  });
  const [showPrice, setShowPrice] = useState(share?.showPrice ?? false);
  const [message, setMessage] = useState(share?.message ?? "");
  const [error, setError] = useState("");
  const [checked, setChecked] = useState(false);
  const [copied, setCopied] = useState(false);
  const [pending, start] = useTransition();
  const list = (id: keyof Finishes, max: number) => (offer[id] as { name: string; style?: string; colour: string }[]).slice(0, max);

  const send = () =>
    start(async () => {
      setError("");
      try {
        if (!(await beforeSend())) return setError("The kitchen hasn't saved yet. Check your connection and try again.");
        const choices = Object.fromEntries(GROUPS.map((g) => [g.id, list(g.id, g.max).filter((x) => picked[g.id].has(idOf(x)))])) as ShareSettings["choices"];
        const settings = { choices, showPrice, message: message.trim() };
        const r = await shareKitchenAction(planId, settings);
        if (!r.ok) return setError(r.message);
        onShared({ url: r.url, at: new Date() }, settings);
      } catch {
        setError("That didn't work. Check your connection and try again.");
      }
    });

  return (
    <div className="flex flex-col gap-5 text-[13px]">
      <div>
        <DialogTitle>Share with your client</DialogTitle>
        <DialogDescription>A private link, with no login. They can look round the kitchen in 3D, try the finishes you allow, and send you their favourite.</DialogDescription>
      </div>
      <CheckedFirst problems={problems} ok={checked} onOk={setChecked} onShow={onShow} />
      {shared && (
        <div className="flex flex-col gap-2 rounded-xl bg-surface-2 p-3">
          <div className="flex gap-2">
            <input readOnly aria-label="Client's link" className={cn(control, "flex-1")} value={shared.url} onFocus={(e) => e.currentTarget.select()} />
            <Button
              type="button"
              onClick={async () => {
                await navigator.clipboard.writeText(shared.url).catch(() => undefined);
                setCopied(true);
                window.setTimeout(() => setCopied(false), 2_000);
              }}
            >
              {copied ? <Check /> : <Copy />}
              {copied ? "Copied" : "Copy"}
            </Button>
            <Button variant="secondary" size="icon" asChild>
              <a href={shared.url} target="_blank" rel="noopener" aria-label="Open the client's page">
                <ExternalLink />
              </a>
            </Button>
          </div>
          <p className="text-[12px] text-subtle">
            They see the kitchen as it was on {shared.at.toLocaleString("en-GB", { day: "numeric", month: "long", hour: "2-digit", minute: "2-digit" })}. Press Update after you
            change it.
          </p>
        </div>
      )}
      <div className="flex flex-col gap-3">
        <h3 className="font-medium">What they can try</h3>
        {GROUPS.map((g) => {
          const all = list(g.id, g.max);
          const n = all.filter((x) => picked[g.id].has(idOf(x))).length;
          const set = (next: Set<string>) => setPicked({ ...picked, [g.id]: next });
          return (
            <div key={g.id} className="relative rounded-xl px-3 py-2.5 shadow-ring">
              <label className="absolute left-3 top-2.5 flex items-center gap-2.5">
                <input type="checkbox" className="size-4 accent-(--brand)" checked={n > 0} onChange={(e) => set(new Set(e.target.checked ? all.map(idOf) : []))} />
                {g.label}
              </label>
              <details>
                <summary aria-label={`Choose ${g.label.toLowerCase()}`} className="flex cursor-pointer list-none justify-end [&::-webkit-details-marker]:hidden">
                  <span className="text-[12px] leading-5 text-subtle">{n ? `${n} of ${all.length}, choose` : "Fixed"}</span>
                </summary>
                <div className={cn("mt-3 grid gap-2", g.id === "handles" ? "grid-cols-2" : "grid-cols-4 sm:grid-cols-5")}>
                  {all.map((x) => {
                    const key = idOf(x);
                    const on = picked[g.id].has(key);
                    const toggle = () => {
                      const next = new Set(picked[g.id]);
                      if (on) next.delete(key);
                      else next.add(key);
                      set(next);
                    };
                    return g.id === "handles" ? (
                      <label key={key} className="flex items-center gap-2">
                        <input type="checkbox" className="size-4 accent-(--brand)" checked={on} onChange={toggle} />
                        {range?.finishes.handles.length ? x.name : HANDLES.find((h) => h.id === x.style)?.label}
                      </label>
                    ) : (
                      <Swatch key={key} look={swatchStyle(x)} name={x.name} caption={x.name} size={cn("h-8 w-full", !on && "opacity-25")} active={on} onClick={toggle} />
                    );
                  })}
                </div>
              </details>
            </div>
          );
        })}
      </div>
      {canPrice && (
        <label className="flex cursor-pointer items-start gap-2.5">
          <input type="checkbox" className="mt-0.5 size-4 accent-(--brand)" checked={showPrice} onChange={(e) => setShowPrice(e.target.checked)} />
          <span>
            Show a guide price
            <span className="block text-[12px] text-subtle">One total before VAT, with your markup included. Your costs and each item&apos;s price never show.</span>
          </span>
        </label>
      )}
      <Field label="Message to them (optional)">
        <textarea
          className={cn(control, "h-auto min-h-[68px] py-2")}
          maxLength={1_000}
          value={message}
          onChange={(e) => setMessage(e.target.value)}
          placeholder="Have a look round and tell us which colours you like."
        />
      </Field>
      <div className="flex flex-wrap items-center gap-2">
        {error && (
          <p role="alert" className="w-full text-danger">
            {error}
          </p>
        )}
        {shared && (
          <Button
            variant="ghost"
            className="text-danger"
            disabled={pending}
            onClick={() =>
              start(async () => {
                const r = await stopSharingKitchenAction(planId);
                if (!r.ok) return setError(r.message);
                onShared(null, null);
              })
            }
          >
            Switch the link off
          </Button>
        )}
        <Button className="ml-auto" disabled={pending || (problems.length > 0 && !checked)} onClick={send}>
          {pending ? "Saving…" : shared ? "Update what they see" : "Make the link"}
        </Button>
      </div>
    </div>
  );
}

export function KitchenReplies({ feedback, onUse }: { feedback: Feedback[]; onUse: (c: StyleChange) => void }) {
  return (
    <div className="flex flex-col gap-4 text-[13px]">
      <div>
        <DialogTitle>Replies</DialogTitle>
        <DialogDescription>
          {feedback.length ? "What people with the link have said and chosen." : "Nothing yet. Share the kitchen, and what your client says appears here."}
        </DialogDescription>
      </div>
      {feedback.map((f) => (
        <article key={f.id} className="flex flex-col gap-2 rounded-xl p-3 shadow-ring">
          <p className="flex justify-between gap-3">
            <b className="font-semibold">{f.name}</b>
            <span className="text-[12px] text-subtle">{new Date(f.createdAt).toLocaleDateString("en-GB", { day: "numeric", month: "long" })}</span>
          </p>
          {f.message && <p className="break-words whitespace-pre-line text-ink-2">{f.message}</p>}
          {f.style && (
            <>
              <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1 text-[12.5px]">
                {describeChange(f.style).map(([a, b]) => (
                  <div key={a} className="contents">
                    <dt className="text-subtle">{a}</dt>
                    <dd>{b}</dd>
                  </div>
                ))}
              </dl>
              <Button variant="secondary" className="self-start" onClick={() => onUse(f.style!)}>
                Use these finishes
              </Button>
            </>
          )}
        </article>
      ))}
    </div>
  );
}
