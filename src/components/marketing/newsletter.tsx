"use client";

import * as React from "react";
import { MailCheck } from "lucide-react";
import { useMagnet } from "@/components/magnets/use-magnet";
import { Button } from "@/components/ui/button";
import { Honeypot } from "./use-support-form";

/** Joins the mailing list, once they've pressed the button in the email we send. */
export function NewsletterSignup() {
  const { state, send } = useMagnet("newsletter");
  if (state.status === "sent")
    return (
      <div role="status" className="flex items-center gap-2.5 text-[15px] text-ink-2">
        <MailCheck className="size-4 flex-none text-success" />
        Nearly there. Press the button in the email we&apos;ve just sent you.
      </div>
    );
  return (
    <form
      className="relative flex flex-wrap gap-2"
      onSubmit={(e) => {
        e.preventDefault();
        const f = new FormData(e.currentTarget);
        void send({ email: String(f.get("email") ?? "").trim(), tips: true }, String(f.get("website") ?? ""));
      }}
    >
      <Honeypot />
      <input
        type="email"
        name="email"
        required
        aria-label="Work email"
        placeholder="you@yourcompany.co.uk"
        className="h-[46px] min-w-[200px] flex-1 rounded-xl bg-surface px-3.5 text-[15px] shadow-ring-input outline-none placeholder:text-subtle"
      />
      <Button type="submit" size="lg" disabled={state.status === "sending"}>
        {state.status === "sending" ? "Subscribing…" : "Subscribe"}
      </Button>
      {state.status === "error" && <p className="w-full text-[14px] text-danger">{state.message}</p>}
    </form>
  );
}
