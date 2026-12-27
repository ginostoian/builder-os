"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { ArrowDown, ArrowUp, ArrowUpRight, Pencil } from "lucide-react";
import { renameCategoryAction, saveCatalogueAction } from "@/app/app/products/actions";
import { Panel } from "@/components/app/app-shell";
import { control, Field, SectionHeading } from "@/components/app/form-fields";
import { CopyButton } from "@/components/app/quotes/send-dialog";
import { Button } from "@/components/ui/button";
import { VAT_DISPLAY_LABEL, VAT_DISPLAYS, type CatalogueSettings, type VatDisplay } from "@/core/products";
import { cn } from "@/lib/utils";

const OFFLINE = "That didn't work. Check your connection and try again.";

export function CatalogueForm({ origin, slug: firstSlug, live: firstLive, settings, categories, company, liveProducts }: { origin: string; slug: string; live: boolean; settings: CatalogueSettings; categories: string[]; company: string; liveProducts: number }) {
  const router = useRouter();
  const [slug, setSlug] = React.useState(firstSlug);
  const [savedSlug, setSavedSlug] = React.useState(firstLive ? firstSlug : "");
  const [live, setLive] = React.useState(firstLive);
  const [s, setS] = React.useState({ ...settings, title: settings.title ?? "", categories });
  const [message, setMessage] = React.useState<{ ok: boolean; field?: string; text: string } | null>(null);
  const [pending, start] = React.useTransition();
  const base = `${origin.replace(/^https?:\/\//, "")}/catalogue/`;
  const link = savedSlug && `${origin}/catalogue/${savedSlug}`;
  const move = (i: number, by: number) =>
    setS((x) => {
      const next = [...x.categories];
      [next[i], next[i + by]] = [next[i + by], next[i]];
      return { ...x, categories: next };
    });
  const check = (key: "showPrices" | "showStock" | "findable", label: string, hint: string) => (
    <label className="flex cursor-pointer items-start gap-2.5">
      <input type="checkbox" className="mt-0.5 size-4 accent-(--brand)" checked={s[key]} onChange={(e) => setS((x) => ({ ...x, [key]: e.target.checked }))} />
      <span>
        <span className="font-medium">{label}</span>
        <span className="block text-[12px] text-subtle">{hint}</span>
      </span>
    </label>
  );

  return (
    <form
      className="flex max-w-[720px] flex-col gap-4"
      onSubmit={(e) => {
        e.preventDefault();
        setMessage(null);
        start(async () => {
          const r = await saveCatalogueAction({ slug, live, settings: { ...s, title: s.title.trim() || null } }).catch(() => ({ ok: false as const, message: OFFLINE, field: undefined }));
          if (!r.ok) return setMessage({ ok: false, field: r.field, text: r.message });
          setSlug(r.slug);
          setSavedSlug(live ? r.slug : "");
          setMessage({ ok: true, text: live ? "Saved. Your catalogue is on." : "Saved. Your catalogue is off." });
        });
      }}
    >
      <Panel className="flex flex-col gap-4 p-5">
        <label className="flex cursor-pointer items-start gap-3">
          <input type="checkbox" role="switch" className="mt-0.5 size-4 accent-(--brand)" checked={live} onChange={(e) => setLive(e.target.checked)} />
          <span>
            <span className="text-[13.5px] font-semibold">Catalogue on</span>
            <span className="block text-subtle">Anyone with the link can look through the products you&apos;ve chosen to show.{liveProducts === 0 && " None are shown yet, so open a product and tick “Show in the catalogue”."}</span>
          </span>
        </label>
        <Field label="Link" hint="Letters, numbers and dashes. If you change it, the old link stops working." error={message?.field === "slug" ? message.text : undefined}>
          <span className="flex min-w-0 items-center overflow-hidden rounded-md bg-surface shadow-ring-input">
            <span className="max-w-[55%] flex-none truncate px-2.5 text-subtle">{base}</span>
            <input className={cn(control, "rounded-l-none shadow-none")} value={slug} onChange={(e) => setSlug(e.target.value.toLowerCase().replace(/[^a-z0-9-]/g, "-"))} maxLength={50} spellCheck={false} />
          </span>
        </Field>
        {link && (
          <div className="flex flex-wrap gap-2">
            <CopyButton text={link} />
            <Button variant="secondary" asChild>
              <a href={link} target="_blank" rel="noreferrer">
                View it
                <ArrowUpRight className="text-ink-2" />
              </a>
            </Button>
          </div>
        )}
      </Panel>

      <Panel className="flex flex-col gap-4 p-5">
        <SectionHeading title="How it looks" hint="Your logo, colour and contact details come from Settings → Company." />
        <Field label="Heading">
          <input className={control} value={s.title} onChange={(e) => setS((x) => ({ ...x, title: e.target.value }))} maxLength={200} placeholder={company} />
        </Field>
        <Field label="Introduction" hint="A line or two under the heading.">
          <textarea className={cn(control, "h-20 py-2 leading-relaxed")} value={s.intro} onChange={(e) => setS((x) => ({ ...x, intro: e.target.value }))} maxLength={600} placeholder="Floors, taps and tiles we fit across Leeds. Save the ones you like and send us the code." />
        </Field>
      </Panel>

      <Panel className="flex flex-col gap-4 p-5">
        <SectionHeading title="Prices and stock" />
        {check("showPrices", "Show prices", "When this is off, every product says “Ask for a price”.")}
        {s.showPrices && (
          <Field label="VAT" className="max-w-[260px]" hint={s.vat === "ex" ? "If you sell to homeowners, show prices including VAT. This one suits trade customers." : undefined}>
            <select className={control} value={s.vat} onChange={(e) => setS((x) => ({ ...x, vat: e.target.value as VatDisplay }))}>
              {VAT_DISPLAYS.map((v) => (
                <option key={v} value={v}>
                  {VAT_DISPLAY_LABEL[v]}
                </option>
              ))}
            </select>
          </Field>
        )}
        {check("showStock", "Show stock", "Whether it's in stock, running low or out. Saving a basket doesn't reserve anything.")}
      </Panel>

      {categories.length > 0 && (
        <Panel className="flex flex-col gap-3 p-5">
          <SectionHeading title="Categories" hint="The order people see them in. New ones are made when you add a product." />
          <ul className="flex flex-col divide-y divide-hairline">
            {s.categories.map((name, i) => (
              <CategoryRow
                key={name}
                name={name}
                up={i > 0 ? () => move(i, -1) : undefined}
                down={i < s.categories.length - 1 ? () => move(i, 1) : undefined}
                renamed={(to) => {
                  setS((x) => ({ ...x, categories: [...new Set(x.categories.map((c) => (c === name ? to : c)))] }));
                  router.refresh();
                }}
              />
            ))}
          </ul>
        </Panel>
      )}

      <Panel className="p-5">{check("findable", "Let Google and other search engines list it", "Leave this off to share it only with people you give the link to.")}</Panel>

      <div className="flex items-center gap-3">
        <Button type="submit" disabled={pending}>
          {pending ? "Saving…" : "Save"}
        </Button>
        {message && (
          <p role={message.ok ? "status" : "alert"} className={message.ok ? "text-success" : "text-danger"}>
            {message.text}
          </p>
        )}
      </div>
    </form>
  );
}

function CategoryRow({ name, up, down, renamed }: { name: string; up?: () => void; down?: () => void; renamed: (to: string) => void }) {
  const [editing, setEditing] = React.useState<string | null>(null);
  const [error, setError] = React.useState("");
  const [pending, start] = React.useTransition();
  const save = () =>
    start(async () => {
      const to = editing!.trim();
      if (to === name) return setEditing(null);
      const r = await renameCategoryAction(name, to).catch(() => ({ ok: false as const, message: OFFLINE }));
      if (!r.ok) return setError(r.message);
      setEditing(null);
      renamed(to);
    });
  return (
    <li className="flex items-center gap-1 py-1.5">
      {editing === null ? (
        <span className="min-w-0 flex-1 truncate">{name}</span>
      ) : (
        <input
          aria-label={`New name for ${name}`}
          className={cn(control, "flex-1")}
          value={editing}
          maxLength={200}
          autoFocus
          onChange={(e) => setEditing(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter") (e.preventDefault(), save());
            if (e.key === "Escape") setEditing(null);
          }}
        />
      )}
      {error && <span role="alert" className="text-[12px] text-danger">{error}</span>}
      {editing === null ? (
        <>
          <Button type="button" variant="ghost" size="icon" aria-label={`Rename ${name}`} onClick={() => (setEditing(name), setError(""))}>
            <Pencil />
          </Button>
          <Button type="button" variant="ghost" size="icon" aria-label={`Move ${name} up`} disabled={!up} onClick={up}>
            <ArrowUp />
          </Button>
          <Button type="button" variant="ghost" size="icon" aria-label={`Move ${name} down`} disabled={!down} onClick={down}>
            <ArrowDown />
          </Button>
        </>
      ) : (
        <Button type="button" variant="secondary" disabled={pending || !editing.trim()} onClick={save}>
          {pending ? "Renaming…" : "Rename"}
        </Button>
      )}
    </li>
  );
}
