"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { Check } from "lucide-react";
import { signSafetyAction } from "@/app/m/safety-actions";
import { TEXT } from "@/core/limits";

/** Sign for yourself, then hand the phone to anyone who hasn't got the app. */
export function SignSafety({ issueId, myName, signed }: { issueId: string; myName: string; signed: boolean }) {
  const router = useRouter();
  const [other, setOther] = React.useState(signed);
  const [name, setName] = React.useState(signed ? "" : myName);
  const [company, setCompany] = React.useState("");
  const [agree, setAgree] = React.useState(false);
  const [message, setMessage] = React.useState<{ ok: boolean; text: string }>();
  const [pending, startTransition] = React.useTransition();
  const input = "h-12 w-full rounded-xl bg-surface px-3 text-[15px] shadow-ring-input outline-none";
  const swap = (to: boolean) => {
    setOther(to);
    setName(to ? "" : myName);
    setAgree(false);
  };
  return (
    <form
      className="flex flex-col gap-2.5 rounded-2xl bg-white p-3.5 shadow-ring"
      onSubmit={(e) => {
        e.preventDefault();
        startTransition(async () => {
          const r = await signSafetyAction({ issueId, self: !other, fullName: name.trim(), company: other && company.trim() ? company.trim() : undefined, agree }).catch(() => ({ ok: false as const, message: "That didn't go through. Check your signal and try again." }));
          if (!r.ok) return setMessage({ ok: false, text: r.message });
          setMessage({ ok: true, text: `Signed by ${name.trim()}.` });
          setCompany("");
          swap(true);
          router.refresh();
        });
      }}
    >
      {signed && (
        <p className="flex items-center gap-2 font-medium text-success">
          <Check className="size-4" />
          You&apos;ve signed this
        </p>
      )}
      <h2 className="font-semibold">{other ? "Someone else on site? They can sign here" : "Sign it"}</h2>
      <input value={name} onChange={(e) => setName(e.target.value)} maxLength={TEXT.name} autoComplete="off" placeholder="Full name" aria-label="Full name" className={input} />
      {other && <input value={company} onChange={(e) => setCompany(e.target.value)} maxLength={TEXT.name} autoComplete="off" placeholder="Their company (optional)" aria-label="Their company" className={input} />}
      <label className="flex items-start gap-2.5 py-1 leading-snug">
        <input type="checkbox" checked={agree} onChange={(e) => setAgree(e.target.checked)} className="mt-0.5 size-5 flex-none" />
        I&apos;ve read this, I understand it and I&apos;ll work to it. If something changes or looks unsafe, I&apos;ll stop and say.
      </label>
      <button type="submit" disabled={pending || !agree || !name.trim()} className="h-12 rounded-xl bg-ink font-semibold text-white disabled:opacity-50">
        {pending ? "Signing…" : "Sign"}
      </button>
      {!signed && (
        <button type="button" onClick={() => swap(!other)} className="h-9 text-[13px] text-ink-2 underline underline-offset-2">
          {other ? "Sign for myself" : "Sign for someone else on this phone"}
        </button>
      )}
      {message && <p className={message.ok ? "text-[13px] text-success" : "text-[13px] text-danger"}>{message.text}</p>}
    </form>
  );
}
