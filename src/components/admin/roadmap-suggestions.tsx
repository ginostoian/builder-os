"use client";

import * as React from "react";
import { publishSuggestionsAction } from "@/app/admin/feedback-actions";
import { Panel } from "@/components/app/app-shell";
import { Button } from "@/components/ui/button";
import { ROADMAP_COLUMNS, ROADMAP_LABEL, type RoadmapInput } from "@/core/roadmap";

/** Ready-written items to tick and publish. Starts open while the roadmap is empty. */
export function RoadmapSuggestions({ items, open }: { items: RoadmapInput[]; open: boolean }) {
  const [off, setOff] = React.useState<string[]>([]);
  const [message, setMessage] = React.useState<string>();
  const [pending, start] = React.useTransition();
  const chosen = items.map((i) => i.title).filter((t) => !off.includes(t));
  const publish = () =>
    start(async () => {
      const r = await publishSuggestionsAction(chosen);
      setMessage(r.message);
    });
  if (items.length === 0) return null;
  return (
    <Panel className="overflow-hidden">
      <details open={open}>
        <summary className="cursor-pointer px-4 py-3.5 font-semibold">
          Suggested items <span className="font-normal text-subtle tabular">{items.length}</span>
        </summary>
        <p className="px-4 pb-3 text-ink-2">Written and ready. Untick any you don&apos;t want, then publish. You can edit or delete them afterwards.</p>
        {[...ROADMAP_COLUMNS, "done" as const].map((c) => {
          const list = items.filter((i) => i.status === c);
          return (
            list.length > 0 && (
              <fieldset key={c} className="border-t border-hairline px-4 py-3">
                <legend className="sr-only">{ROADMAP_LABEL[c]}</legend>
                <p aria-hidden className="mb-1.5 text-[12px] font-medium text-subtle">
                  {ROADMAP_LABEL[c]}
                </p>
                {list.map((i) => (
                  <label key={i.title} className="flex cursor-pointer gap-3 py-1.5">
                    <input
                      type="checkbox"
                      className="mt-1 size-4 flex-none accent-brand"
                      checked={!off.includes(i.title)}
                      onChange={(e) => setOff((o) => (e.target.checked ? o.filter((t) => t !== i.title) : [...o, i.title]))}
                    />
                    <span>
                      <span className="block font-medium">{i.title}</span>
                      <span className="block text-[13px] text-ink-2">{i.summary}</span>
                    </span>
                  </label>
                ))}
              </fieldset>
            )
          );
        })}
        <div className="flex flex-wrap items-center gap-3 border-t border-hairline px-4 py-3">
          <Button type="button" onClick={publish} disabled={pending || chosen.length === 0}>
            {pending ? "Publishing…" : `Publish ${chosen.length} ${chosen.length === 1 ? "item" : "items"}`}
          </Button>
          <span role="status" className="text-ink-2">
            {message}
          </span>
        </div>
      </details>
    </Panel>
  );
}
