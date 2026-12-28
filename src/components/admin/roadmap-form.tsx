"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { deleteRoadmapAction, saveRoadmapAction } from "@/app/admin/feedback-actions";
import { Field, control } from "@/components/app/form-fields";
import { Button } from "@/components/ui/button";
import { TEXT } from "@/core/limits";
import { ROADMAP_AREAS, ROADMAP_LABEL, ROADMAP_STATUSES, type RoadmapStatus } from "@/core/roadmap";
import { cn } from "@/lib/utils";

type Values = { title: string; summary: string; area: string; status: RoadmapStatus; published: boolean; shippedOn: string; link: string };

export function RoadmapForm({ id, initial, from, today }: { id: string | null; initial: Values; from?: { orgId: string; feedbackId: string }; today: string }) {
  const router = useRouter();
  const [v, setV] = React.useState(initial);
  const [error, setError] = React.useState<string>();
  const [sure, setSure] = React.useState(false);
  const [pending, start] = React.useTransition();
  const set = <K extends keyof Values>(k: K, value: Values[K]) => setV((x) => ({ ...x, [k]: value }));
  const done = v.status === "done";
  return (
    <form
      className="flex flex-col gap-4"
      onSubmit={(e) => {
        e.preventDefault();
        start(async () => {
          const r = await saveRoadmapAction(id, { ...v, shippedOn: done ? v.shippedOn || today : null, link: v.link.trim() || null }, from);
          if (!r.ok) return setError(r.message);
          router.push("/admin/roadmap");
        });
      }}
    >
      <Field label="Title" hint="What it does for them, in a few words.">
        <input className={control} value={v.title} onChange={(e) => set("title", e.target.value)} maxLength={TEXT.name} required />
      </Field>
      <Field label="Description" hint={done ? "Shown under What's new. Say what they can do now." : "A sentence or two. Don't promise a date unless you're sure."}>
        <textarea className={cn(control, "h-auto min-h-[110px] py-2")} value={v.summary} onChange={(e) => set("summary", e.target.value)} maxLength={TEXT.description} />
      </Field>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Part of the app">
          <select className={control} value={v.area} onChange={(e) => set("area", e.target.value)}>
            {ROADMAP_AREAS.map((a) => (
              <option key={a}>{a}</option>
            ))}
          </select>
        </Field>
        <Field label="Status">
          <select className={control} value={v.status} onChange={(e) => set("status", e.target.value as RoadmapStatus)}>
            {ROADMAP_STATUSES.map((s) => (
              <option key={s} value={s}>
                {ROADMAP_LABEL[s]}
              </option>
            ))}
          </select>
        </Field>
        {done && (
          <>
            <Field label="Finished on">
              <input type="date" className={control} value={v.shippedOn || today} max={today} onChange={(e) => set("shippedOn", e.target.value)} />
            </Field>
            <Field label="Link (optional)" hint="A page that shows how, such as /help/floor-plans">
              <input className={control} value={v.link} onChange={(e) => set("link", e.target.value)} maxLength={200} />
            </Field>
          </>
        )}
      </div>
      <label className="flex items-start gap-2.5">
        <input type="checkbox" className="mt-0.5 size-4 accent-[var(--brand)]" checked={v.published} onChange={(e) => set("published", e.target.checked)} />
        <span>
          <span className="font-medium">Published</span>
          <span className="block text-subtle">{done ? "Everyone who asked for it or voted for it is told, once." : "Anyone can see it, on the website and in the app."}</span>
        </span>
      </label>
      {error && (
        <p role="alert" className="text-danger">
          {error}
        </p>
      )}
      <div className="flex flex-wrap items-center gap-2">
        <Button type="submit" disabled={pending}>
          {pending ? "Saving…" : "Save"}
        </Button>
        {id && (
          <Button
            type="button"
            variant="ghost"
            disabled={pending}
            onClick={() => {
              if (!sure) return setSure(true);
              start(async () => {
                const r = await deleteRoadmapAction(id);
                if (!r.ok) return setError(r.message);
                router.push("/admin/roadmap");
              });
            }}
          >
            {sure ? "Delete it and its votes?" : "Delete"}
          </Button>
        )}
      </div>
    </form>
  );
}
