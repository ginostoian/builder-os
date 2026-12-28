"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { Bug, ImagePlus, Lightbulb, X } from "lucide-react";
import { sendFeedbackAction } from "@/app/feedback-actions";
import { shrinkPhoto } from "@/components/app/shrink-photo";
import { Field, control } from "@/components/app/form-fields";
import { Button } from "@/components/ui/button";
import { MAX_FEEDBACK_FILES, type FeedbackKind } from "@/core/feedback";
import { TEXT } from "@/core/limits";
import { cn } from "@/lib/utils";

const KINDS = [
  { id: "bug", label: "Report a bug", icon: Bug },
  { id: "idea", label: "Request a feature", icon: Lightbulb },
] as const;
const COPY: Record<FeedbackKind, { title: string; titleHint: string; body: string; bodyHint: string }> = {
  bug: { title: "What went wrong?", titleHint: "Quote total didn't update", body: "What were you doing, and what did you expect?", bodyHint: "I changed the quantity on the second line and the total stayed the same." },
  idea: { title: "What would you like?", titleHint: "Copy a payment plan to another quote", body: "What would it help you do?", bodyHint: "Most of my jobs use the same stages, so I type them in every time." },
};

type Picture = { id: number; file: File; url: string };

/** Report a bug or ask for a feature. `from`: the page they came from, sent along to help us find a bug. */
export function FeedbackForm({ initialKind, from, base, touch = false }: { initialKind: FeedbackKind; from: string | null; base: "/app/feedback" | "/m/feedback"; touch?: boolean }) {
  const router = useRouter();
  const [kind, setKind] = React.useState<FeedbackKind>(initialKind);
  const [title, setTitle] = React.useState("");
  const [body, setBody] = React.useState("");
  const [pictures, setPictures] = React.useState<Picture[]>([]);
  const [error, setError] = React.useState<string>();
  const [pending, start] = React.useTransition();
  const next = React.useRef(0);
  const copy = COPY[kind];
  const input = cn(control, touch && "h-11 text-[15px]");

  const add = (files: FileList | null) => {
    if (!files) return;
    const images = [...files].filter((f) => f.type.startsWith("image/")).slice(0, MAX_FEEDBACK_FILES - pictures.length);
    setPictures((p) => [...p, ...images.map((file) => ({ id: next.current++, file, url: URL.createObjectURL(file) }))]);
  };
  const remove = (p: Picture) => {
    URL.revokeObjectURL(p.url);
    setPictures((all) => all.filter((x) => x.id !== p.id));
  };

  const send = () =>
    start(async () => {
      setError(undefined);
      const form = new FormData();
      form.set("kind", kind);
      form.set("title", title);
      form.set("body", body);
      if (from) form.set("page", from);
      form.set("screen", `${window.innerWidth} × ${window.innerHeight}`);
      try {
        for (const p of pictures) form.append("files", new File([await shrinkPhoto(p.file)], "picture.jpg", { type: "image/jpeg" }));
      } catch {
        return setError("One of your pictures couldn't be read. Remove it and try another.");
      }
      const r = await sendFeedbackAction(form).catch(() => ({ ok: false as const, message: "That didn't send. Check your signal and try again." }));
      if (!r.ok) return setError(r.message);
      router.push(`${base}/${r.id}?sent=1`);
    });

  return (
    <form
      className="flex flex-col gap-4"
      onSubmit={(e) => {
        e.preventDefault();
        send();
      }}
    >
      <div role="radiogroup" aria-label="What is it?" className="grid grid-cols-2 gap-2">
        {KINDS.map((k) => (
          <button
            key={k.id}
            type="button"
            role="radio"
            aria-checked={kind === k.id}
            onClick={() => setKind(k.id)}
            className={cn("flex items-center justify-center gap-2 rounded-lg px-3 py-2.5 font-medium", kind === k.id ? "bg-ink text-on-ink" : "bg-card text-ink-2 shadow-ring hover:text-ink")}
          >
            <k.icon className="size-4" />
            {k.label}
          </button>
        ))}
      </div>
      <Field label={copy.title}>
        <input className={input} value={title} onChange={(e) => setTitle(e.target.value)} maxLength={TEXT.name} placeholder={copy.titleHint} required />
      </Field>
      <Field label={copy.body}>
        <textarea className={cn(control, "h-auto min-h-[120px] py-2", touch && "text-[15px]")} value={body} onChange={(e) => setBody(e.target.value)} maxLength={TEXT.description} placeholder={copy.bodyHint} required />
      </Field>
      <div className="flex flex-wrap items-center gap-2">
        {pictures.map((p) => (
          <span key={p.id} className="relative">
            {/* eslint-disable-next-line @next/next/no-img-element -- a picture on this device */}
            <img src={p.url} alt="Your picture" className="size-16 rounded-lg object-cover shadow-ring" />
            <button type="button" onClick={() => remove(p)} aria-label="Remove picture" className="absolute -top-1.5 -right-1.5 flex size-6 items-center justify-center rounded-full bg-ink text-on-ink">
              <X className="size-3.5" />
            </button>
          </span>
        ))}
        {pictures.length < MAX_FEEDBACK_FILES && (
          <label className="flex h-16 cursor-pointer items-center gap-2 rounded-lg border border-dashed border-line px-3 text-ink-2 hover:bg-hover">
            <ImagePlus className="size-4" />
            {pictures.length ? "Add another" : "Add screenshots"}
            <input
              type="file"
              accept="image/*"
              multiple
              className="sr-only"
              onChange={(e) => {
                add(e.target.files);
                e.target.value = "";
              }}
            />
          </label>
        )}
      </div>
      <p className="text-[12px] text-subtle">
        We also get your name and company, {from ? "the page you came from, " : ""}and your browser and screen size{from ? "" : ", to help us find the problem"}. Please cover up any client details in screenshots.
      </p>
      {error && (
        <p role="alert" className="text-danger">
          {error}
        </p>
      )}
      <Button type="submit" disabled={pending || !title.trim() || !body.trim()} className={cn("self-start", touch && "h-11 w-full text-[15px]")}>
        {pending ? "Sending…" : "Send"}
      </Button>
    </form>
  );
}
