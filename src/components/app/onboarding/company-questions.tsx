"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { companyProfileAction } from "@/app/onboarding-actions";
import { control } from "@/components/app/form-fields";
import { Button } from "@/components/ui/button";
import { PROFILE_KEYS, PROFILE_QUESTIONS, type CompanyProfile } from "@/core/company-profile";

/** Four optional questions about the company. Skipping counts as an answer: they aren't asked twice. */
export function CompanyQuestions({ onDone }: { onDone?: () => void }) {
  const router = useRouter();
  const [answers, setAnswers] = React.useState<CompanyProfile>({});
  const [failed, setFailed] = React.useState(false);
  const [pending, start] = React.useTransition();
  const send = (profile: CompanyProfile) =>
    start(async () => {
      setFailed(false);
      const r = await companyProfileAction(profile).catch(() => ({ ok: false }));
      if (!r.ok) return setFailed(true);
      if (onDone) onDone();
      else router.refresh();
    });
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        send(answers);
      }}
    >
      <div className="grid gap-3 sm:grid-cols-2">
        {PROFILE_KEYS.map((q) => (
          <label key={q} className="flex flex-col gap-1.5 text-[12.5px] font-medium">
            {PROFILE_QUESTIONS[q].label}
            <select className={control} value={answers[q] ?? ""} onChange={(e) => setAnswers((a) => ({ ...a, [q]: e.target.value || undefined }))}>
              <option value="">Choose…</option>
              {Object.entries(PROFILE_QUESTIONS[q].options).map(([value, label]) => (
                <option key={value} value={value}>
                  {label}
                </option>
              ))}
            </select>
          </label>
        ))}
      </div>
      {failed && (
        <p role="alert" className="mt-3 text-danger">
          That didn&apos;t save. Please try again, or skip it.
        </p>
      )}
      <div className="mt-4 flex gap-2">
        <Button type="submit" disabled={pending || !Object.values(answers).some(Boolean)}>
          {pending ? "Saving…" : onDone ? "Continue" : "Send"}
        </Button>
        {/* If saving fails, skipping in the welcome still lets them carry on. */}
        <Button type="button" variant="ghost" disabled={pending} onClick={() => (failed && onDone ? onDone() : send({}))}>
          Skip
        </Button>
      </div>
    </form>
  );
}
