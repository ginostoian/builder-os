"use client";

import * as React from "react";
import Link from "next/link";
import { ArrowRight, MailCheck } from "lucide-react";
import { Honeypot } from "@/components/marketing/use-support-form";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import type { MagnetId } from "@/core/magnets/magnets";
import type { ProfitCheckInput } from "@/core/magnets/profit-check";
import { useCountView, useMagnet } from "./use-magnet";

/** Email, an optional first name, and an unticked box for the follow-up tips. */
export function MagnetForm({ magnet, label, answers, count = false }: { magnet: MagnetId; label: string; answers?: ProfitCheckInput; count?: boolean }) {
  const { state, send, reset } = useMagnet(magnet);
  useCountView(magnet, count);
  const id = React.useId();
  if (state.status === "sent")
    return (
      <div role="status" className="flex gap-3.5">
        <span className="flex size-10 flex-none items-center justify-center rounded-xl bg-success-soft text-success">
          <MailCheck className="size-5" />
        </span>
        <div>
          <div className="text-[17px] font-semibold text-ink">Check your email</div>
          <p className="mt-1 text-[15px] leading-[1.5] text-ink-2">
            We&apos;ve sent your link to <strong className="font-medium break-all text-ink">{state.email}</strong>. It should be there in a minute or two. If not, look in your junk
            folder.
          </p>
          <button type="button" onClick={reset} className="mt-2 text-[14px] font-medium text-ink underline underline-offset-2">
            Use a different email
          </button>
        </div>
      </div>
    );
  return (
    <form
      className="relative flex flex-col gap-3.5"
      onSubmit={(e) => {
        e.preventDefault();
        const f = new FormData(e.currentTarget);
        const text = (k: string) => String(f.get(k) ?? "").trim();
        void send({ email: text("email"), firstName: text("firstName"), tips: f.get("tips") === "on", answers }, text("website"));
      }}
    >
      <Honeypot />
      <div className="grid gap-3 sm:grid-cols-[1fr_1.5fr]">
        <div className="flex flex-col gap-1.5">
          <label htmlFor={`${id}n`} className="text-[14px] font-medium text-ink">
            First name <span className="font-normal text-subtle">(optional)</span>
          </label>
          <Input id={`${id}n`} name="firstName" autoComplete="given-name" maxLength={60} className="h-[46px] text-[16px]" />
        </div>
        <div className="flex flex-col gap-1.5">
          <label htmlFor={`${id}e`} className="text-[14px] font-medium text-ink">
            Email
          </label>
          <Input id={`${id}e`} type="email" name="email" required autoComplete="email" placeholder="you@yourcompany.co.uk" className="h-[46px] text-[16px]" />
        </div>
      </div>
      <label className="flex cursor-pointer items-start gap-2.5 text-[14px] leading-[1.45] text-ink-2">
        <input type="checkbox" name="tips" className="mt-0.5 size-[18px] flex-none accent-[var(--brand)]" />
        Send me tips on running a building firm too. Four short emails over two weeks, then about one a month. Stop any time.
      </label>
      <Button type="submit" size="lg" disabled={state.status === "sending"} className="w-full">
        {state.status === "sending" ? "Sending…" : label}
        {state.status !== "sending" && <ArrowRight />}
      </Button>
      {state.status === "error" && (
        <p role="alert" className="text-[14px] leading-[1.45] text-danger">
          {state.message}
        </p>
      )}
      <p className="text-[12.5px] leading-[1.5] text-subtle">
        We&apos;ll use your email to send this, and tips only if you tick the box. See our{" "}
        <Link href="/privacy" className="underline underline-offset-2 hover:text-ink-2">
          privacy policy
        </Link>
        .
      </p>
    </form>
  );
}
