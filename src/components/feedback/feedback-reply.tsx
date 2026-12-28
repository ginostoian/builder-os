"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { replyFeedbackAction } from "@/app/feedback-actions";
import { control } from "@/components/app/form-fields";
import { Button } from "@/components/ui/button";
import { TEXT } from "@/core/limits";
import { cn } from "@/lib/utils";

export function FeedbackReply({ id, closed, touch }: { id: string; closed: boolean; touch?: boolean }) {
  const router = useRouter();
  const [body, setBody] = React.useState("");
  const [error, setError] = React.useState<string>();
  const [pending, start] = React.useTransition();
  return (
    <form
      className="flex flex-col gap-2"
      onSubmit={(e) => {
        e.preventDefault();
        start(async () => {
          const r = await replyFeedbackAction(id, body);
          setError(r.ok ? undefined : r.message);
          if (r.ok) {
            setBody("");
            router.refresh();
          }
        });
      }}
    >
      <textarea aria-label="Your message" className={cn(control, "h-auto min-h-[80px] py-2", touch && "text-[15px]")} value={body} onChange={(e) => setBody(e.target.value)} maxLength={TEXT.description} placeholder={closed ? "Still not right? Tell us and we'll look again." : "Add something"} />
      {error && (
        <p role="alert" className="text-danger">
          {error}
        </p>
      )}
      <Button type="submit" variant="secondary" disabled={pending || !body.trim()} className={cn("self-start", touch && "h-11 w-full text-[15px]")}>
        {pending ? "Sending…" : "Send"}
      </Button>
    </form>
  );
}
