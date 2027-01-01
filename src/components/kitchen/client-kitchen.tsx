"use client";

import { useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { CircleCheck } from "lucide-react";
import { replyToKitchenAction } from "@/app/kitchen/actions";
import type { PlanDoc } from "@/core/floorplan/plan";
import { unitType } from "@/core/kitchen/catalogue";
import { HANDLES } from "@/core/kitchen/finishes";
import { kitchenOf } from "@/core/kitchen/place";
import { applyStyle, describeChange, isEmptyChange, resolvePicks, type PickId, type Picks, type ShareSettings } from "@/core/kitchen/share";
import { formatGBP } from "@/core/money";
import { cn } from "@/lib/utils";
import { Swatch } from "./swatch";
import { swatchStyle } from "./swatch-style";
import { KitchenViewer } from "./viewer";

const field = "w-full rounded-xl bg-surface px-3.5 text-[15px] shadow-ring-input outline-none focus-visible:shadow-[0_0_0_1.5px_var(--ink)]";

/** What a client gets from the link: a look round, the finishes they may try, and a way to reply. */
export function ClientKitchen({ token, doc, choices, message, pricePence, company, formToken }: { token: string; doc: PlanDoc; choices: ShareSettings["choices"]; message: string; pricePence: number | null; company: string; formToken: string }) {
  const router = useRouter();
  const [picks, setPicks] = useState<Picks>({});
  const [name, setName] = useState("");
  const [text, setText] = useState("");
  const [website, setWebsite] = useState("");
  const [error, setError] = useState("");
  const [sent, setSent] = useState(false);
  const [pending, start] = useTransition();
  const k = kitchenOf(doc);
  const change = useMemo(() => resolvePicks(choices, picks), [choices, picks]);
  const shown = useMemo(() => (change && doc.kitchen ? { ...doc, kitchen: applyStyle(doc.kitchen, change) } : doc), [doc, change]);
  const picked = change && !isEmptyChange(change) ? describeChange(change) : [];
  const split = Boolean(k.style.fronts.wall ?? k.style.fronts.tall ?? k.style.fronts.island);
  const has = (mount: string) => k.units.some((u) => unitType(u.type).mount === mount && !u.front);
  const parts = ([["base", split ? "Base units" : "All doors", true], ["wall", "Wall units", has("wall")], ["tall", "Tall units", has("tall")], ["island", "Island", k.units.some((u) => u.island)]] as const).filter((p) => p[2]);
  const [part, setPart] = useState<"base" | "wall" | "tall" | "island">("base");
  const set = (id: PickId, i: number) => {
    setSent(false);
    setPicks((p) => {
      const next = { ...p };
      if (p[id] === i) delete next[id];
      else next[id] = i;
      return next;
    });
  };
  const any = choices.fronts.length + choices.handles.length + choices.worktops.length + choices.floors.length > 0;
  const group = (title: string, now: string, body: React.ReactNode) => (
    <section className="border-b border-line py-4 first:pt-0 last:border-0">
      <h3 className="flex justify-between gap-3 text-[14px] font-semibold">
        {title}
        <span className="truncate font-normal text-subtle">{now}</span>
      </h3>
      <div className="mt-3">{body}</div>
    </section>
  );
  const s = (shown.kitchen ?? k).style;
  const grid = "grid grid-cols-4 gap-2.5";
  return (
    <div className="mx-auto grid w-full max-w-[1320px] gap-5 px-4 pb-12 sm:px-6 lg:grid-cols-[1fr_360px]">
      <div className={cn("z-10 min-w-0 self-start lg:sticky lg:top-4", any && "sticky top-2")}>
        <KitchenViewer doc={shown} className="h-[46dvh] min-h-[300px] lg:h-[calc(100dvh-120px)]" />
      </div>
      <div className="flex flex-col gap-4">
        {message && <p className="rounded-2xl bg-card p-5 text-[15px] leading-relaxed whitespace-pre-line shadow-ring">{message}</p>}
        {pricePence !== null && (
          <div className="rounded-2xl bg-card p-5 shadow-ring">
            <p className="text-[13.5px] text-ink-2">Guide price, before VAT</p>
            <p className="text-[26px] font-semibold tracking-[-0.03em] tabular">{formatGBP(pricePence)}</p>
            <p className="mt-1 text-[12.5px] text-subtle">For the kitchen as {company} planned it. Different finishes may change the price, and only a written quote is final.</p>
          </div>
        )}
        {any && (
          <div className="rounded-2xl bg-card p-5 shadow-ring">
            <div className="mb-4 flex items-start justify-between gap-3">
              <div>
                <h2 className="text-[17px] font-semibold tracking-[-0.02em]">Try some finishes</h2>
                <p className="mt-0.5 text-[13.5px] text-ink-2">Pick one and the kitchen changes. Nothing is ordered.</p>
              </div>
              {picked.length > 0 && (
                <button type="button" onClick={() => setPicks({})} className="flex-none text-[13px] text-ink-2 underline underline-offset-2 hover:text-ink">
                  Start again
                </button>
              )}
            </div>
            {choices.fronts.length > 0 &&
              group(
                "Doors",
                (s.fronts[part] ?? s.fronts.base).name,
                <>
                  {parts.length > 1 && (
                    <div role="group" aria-label="Which doors" className="mb-3 flex flex-wrap gap-1.5">
                      {parts.map(([id, label]) => (
                        <button key={id} type="button" aria-pressed={part === id} onClick={() => setPart(id)} className={cn("h-8 rounded-full px-3 text-[13px] font-medium", part === id ? "bg-ink text-on-ink" : "text-ink-2 shadow-ring hover:bg-hover")}>
                          {label}
                        </button>
                      ))}
                    </div>
                  )}
                  <div className={grid}>
                    {choices.fronts.map((f, i) => (
                      <Swatch key={i} look={swatchStyle(f)} name={f.name} caption={f.name} size="h-10 w-full" active={picks[part] === i} onClick={() => set(part, i)} />
                    ))}
                  </div>
                </>,
              )}
            {choices.worktops.length > 0 && group("Worktop", s.worktop.name, <div className={grid}>{choices.worktops.map((w, i) => <Swatch key={i} look={swatchStyle(w)} name={w.name} caption={w.name} size="h-10 w-full" active={picks.worktop === i} onClick={() => set("worktop", i)} />)}</div>)}
            {choices.worktops.length > 0 && s.islandTop && group("Island worktop", s.islandTop.name, <div className={grid}>{choices.worktops.map((w, i) => <Swatch key={i} look={swatchStyle(w)} name={w.name} caption={w.name} size="h-10 w-full" active={picks.islandTop === i} onClick={() => set("islandTop", i)} />)}</div>)}
            {choices.handles.length > 0 &&
              group(
                "Handles",
                HANDLES.find((h) => h.id === s.handle.style)?.label ?? "",
                <div className="flex flex-wrap gap-1.5">
                  {choices.handles.map((h, i) => (
                    <button key={i} type="button" aria-pressed={picks.handle === i} onClick={() => set("handle", i)} className={cn("flex h-9 items-center gap-2 rounded-full px-3 text-[13px] font-medium", picks.handle === i ? "bg-ink text-on-ink" : "text-ink-2 shadow-ring hover:bg-hover")}>
                      <span className="size-3 rounded-full" style={{ background: h.colour }} />
                      {HANDLES.find((x) => x.id === h.style)?.label}
                    </button>
                  ))}
                </div>,
              )}
            {choices.floors.length > 0 && group("Floor", s.floor.name, <div className={grid}>{choices.floors.map((f, i) => <Swatch key={i} look={swatchStyle(f)} name={f.name} caption={f.name} size="h-10 w-full" active={picks.floor === i} onClick={() => set("floor", i)} />)}</div>)}
          </div>
        )}
        <form
          className="flex flex-col gap-3 rounded-2xl bg-card p-5 shadow-ring"
          onSubmit={(e) => {
            e.preventDefault();
            setError("");
            start(async () => {
              try {
                const r = await replyToKitchenAction(token, { name, message: text, picks: picked.length ? picks : undefined, website: website || undefined, formToken });
                if (r.ok) {
                  setSent(true);
                  setText("");
                  router.refresh();
                  return;
                }
                setError(r.message);
                if (r.reload) router.refresh();
              } catch {
                setError("That didn't send. Check your connection and try again.");
              }
            });
          }}
        >
          <h2 className="text-[17px] font-semibold tracking-[-0.02em]">{picked.length ? "Send your favourite" : "Tell us what you think"}</h2>
          {picked.length > 0 && (
            <ul className="text-[14px] text-ink-2">
              {picked.map(([a, b]) => (
                <li key={a}>
                  {a}: <span className="text-ink">{b}</span>
                </li>
              ))}
            </ul>
          )}
          <label className="flex flex-col gap-1 text-[13px] font-medium">
            Your name
            <input required maxLength={200} autoComplete="name" className={cn(field, "h-12 font-normal")} value={name} onChange={(e) => setName(e.target.value)} />
          </label>
          <label className="flex flex-col gap-1 text-[13px] font-medium">
            {picked.length ? "Anything to add? (optional)" : "Your message"}
            <textarea maxLength={2_000} required={!picked.length} className={cn(field, "min-h-[96px] py-3 font-normal")} value={text} onChange={(e) => setText(e.target.value)} />
          </label>
          <input value={website} onChange={(e) => setWebsite(e.target.value)} tabIndex={-1} autoComplete="off" aria-hidden className="absolute -left-[9999px] h-0 w-0 opacity-0" name="website" />
          {error && <p role="alert" className="text-[14px] text-danger">{error}</p>}
          {sent ? (
            <p role="status" className="flex items-center gap-2 text-[14.5px] font-medium">
              <CircleCheck className="size-5 flex-none text-success" /> Sent to {company}. Thank you.
            </p>
          ) : (
            <button type="submit" disabled={pending} className="h-12 rounded-xl bg-(--shop) font-semibold text-(--on-shop) disabled:opacity-60">
              {pending ? "Sending…" : `Send to ${company}`}
            </button>
          )}
        </form>
      </div>
    </div>
  );
}
