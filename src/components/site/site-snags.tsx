"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { Camera, Check } from "lucide-react";
import { addSiteSnagAction, setSiteSnagStatusAction, uploadSiteSnagPhotoAction } from "@/app/m/snag-actions";
import { shrinkPhoto } from "@/components/app/shrink-photo";
import { StoredImage } from "@/components/stored-image";
import { TEXT } from "@/core/limits";

type Snag = { id: string; title: string; location: string | null; mine: boolean; workerName: string | null; photos: { url: string; after: boolean }[] };

const NO_SIGNAL = "That didn't go through. Check your signal and try again.";

async function sendPhoto(projectId: string, snagId: string, file: File, after: boolean): Promise<string | undefined> {
  try {
    const form = new FormData();
    form.set("projectId", projectId);
    form.set("snagId", snagId);
    form.set("photo", new File([await shrinkPhoto(file)], "photo.jpg", { type: "image/jpeg" }));
    if (after) form.set("after", "1");
    const r = await uploadSiteSnagPhotoAction(form);
    return r.ok ? undefined : r.message;
  } catch {
    return "The photo didn't go up. Try again.";
  }
}

/** The job's snags on a phone: add one with a photo, or mark one fixed. Needs signal, unlike updates. */
export function SiteSnags({ projectId, snags, photosEnabled }: { projectId: string; snags: Snag[]; photosEnabled: boolean }) {
  const router = useRouter();
  const [title, setTitle] = React.useState("");
  const [location, setLocation] = React.useState("");
  const [photo, setPhoto] = React.useState<File>();
  const [message, setMessage] = React.useState<{ ok: boolean; text: string }>();
  const [pending, startTransition] = React.useTransition();

  const fix = (s: Snag, file?: File) =>
    startTransition(async () => {
      setMessage(undefined);
      const problem = file ? await sendPhoto(projectId, s.id, file, true) : undefined;
      const r = await setSiteSnagStatusAction(projectId, s.id, "fixed").catch(() => ({ ok: false as const, message: NO_SIGNAL }));
      setMessage(r.ok ? { ok: !problem, text: problem ? `Marked as fixed, but: ${problem}` : `Fixed: ${s.title}` } : { ok: false, text: r.message });
      router.refresh();
    });

  return (
    <div className="flex flex-col gap-2">
      {snags.length > 0 && (
        <ul className="overflow-hidden rounded-2xl bg-white shadow-ring">
          {snags.map((s) => (
            <li key={s.id} className="flex flex-col gap-2 border-b border-line px-4 py-3 last:border-0">
              <div>
                <span className="block font-medium">{s.title}</span>
                <span className="block text-xs text-subtle">{[s.location, s.mine ? "For you" : s.workerName].filter(Boolean).join(" · ")}</span>
              </div>
              {s.photos.length > 0 && (
                <div className="flex gap-1.5 overflow-x-auto">
                  {s.photos.map((p) => (
                    <a key={p.url} href={p.url} target="_blank" rel="noreferrer" className="size-16 flex-none overflow-hidden rounded-lg bg-muted">
                      <StoredImage src={p.url} alt="Snag photo" className="size-full object-cover" />
                    </a>
                  ))}
                </div>
              )}
              <div className="flex gap-2">
                <button type="button" disabled={pending} onClick={() => fix(s)} className="flex h-11 flex-1 items-center justify-center gap-2 rounded-xl bg-surface font-semibold shadow-ring disabled:opacity-50">
                  <Check className="size-4" />
                  Fixed
                </button>
                {photosEnabled && (
                  <label className="flex h-11 flex-1 cursor-pointer items-center justify-center gap-2 rounded-xl bg-surface font-semibold shadow-ring has-[:disabled]:opacity-50">
                    <Camera className="size-4" />
                    Fixed, with photo
                    <input
                      type="file"
                      accept="image/*"
                      disabled={pending}
                      className="sr-only"
                      onChange={(e) => {
                        const [file] = [...(e.target.files ?? [])];
                        e.target.value = "";
                        if (file) fix(s, file);
                      }}
                    />
                  </label>
                )}
              </div>
            </li>
          ))}
        </ul>
      )}
      <form
        className="flex flex-col gap-2.5 rounded-2xl bg-white p-3.5 shadow-ring"
        onSubmit={(e) => {
          e.preventDefault();
          startTransition(async () => {
            setMessage(undefined);
            const r = await addSiteSnagAction(projectId, { title, location }).catch(() => ({ ok: false as const, message: NO_SIGNAL }));
            if (!r.ok) return setMessage({ ok: false, text: r.message });
            const problem = photo && r.id ? await sendPhoto(projectId, r.id, photo, false) : undefined;
            setTitle("");
            setPhoto(undefined);
            setMessage(problem ? { ok: false, text: `Added, but: ${problem}` } : { ok: true, text: "Added to the snag list." });
            router.refresh();
          });
        }}
      >
        <input value={title} onChange={(e) => setTitle(e.target.value)} maxLength={TEXT.line} placeholder="What needs putting right?" aria-label="What needs putting right" className="h-12 w-full rounded-xl bg-surface px-3 text-[15px] shadow-ring-input outline-none" />
        <input value={location} onChange={(e) => setLocation(e.target.value)} maxLength={TEXT.name} placeholder="Where? e.g. Bathroom" aria-label="Where" className="h-12 w-full rounded-xl bg-surface px-3 text-[15px] shadow-ring-input outline-none" />
        <div className="flex gap-2">
          {photosEnabled && (
            <label className="flex h-12 flex-1 cursor-pointer items-center justify-center gap-2 rounded-xl bg-surface font-semibold shadow-ring">
              <Camera className="size-[17px]" />
              {photo ? "1 photo" : "Photo"}
              <input
                type="file"
                accept="image/*"
                className="sr-only"
                onChange={(e) => {
                  const [file] = [...(e.target.files ?? [])];
                  e.target.value = "";
                  setPhoto(file);
                }}
              />
            </label>
          )}
          <button type="submit" disabled={pending || !title.trim()} className="h-12 flex-1 rounded-xl bg-ink font-semibold text-white disabled:opacity-50">
            {pending ? "Saving…" : "Add snag"}
          </button>
        </div>
        {message && <p className={message.ok ? "text-[13px] text-success" : "text-[13px] text-danger"}>{message.text}</p>}
      </form>
    </div>
  );
}
