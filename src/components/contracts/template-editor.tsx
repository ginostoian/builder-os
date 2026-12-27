"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { Trash2 } from "lucide-react";
import { deleteTemplateAction, saveTemplateAction } from "@/app/app/contracts/actions";
import { Field, control } from "@/components/app/form-fields";
import { SaveStatus } from "@/components/app/save-status";
import { useAutosave, type Saveable } from "@/components/app/use-autosave";
import { Button } from "@/components/ui/button";
import type { ContractDoc, ContractKind } from "@/core/contracts/doc";
import { TEXT } from "@/core/limits";
import { TopBar, Working } from "./contract-editor";
import { LegalNote } from "./legal-note";
import { TextEditor } from "./text-editor";

type Saved = { title: string; doc: ContractDoc; kind: ContractKind };

export function TemplateEditor({ template: t, read }: { template: { id: string; name: string; kind: ContractKind; doc: ContractDoc; revision: number }; /** Just uploaded: how it went. */ read?: { how: "all" | "part" | "none"; pictures: boolean; found: number } }) {
  const router = useRouter();
  const [working] = React.useState(() => new Working({ title: t.name, doc: t.doc }));
  const [title, setTitle] = React.useState(t.name);
  const [kind, setKind] = React.useState(t.kind);
  const kindRef = React.useRef(t.kind);
  const source: Saveable<Omit<Saved, "kind">> = working;
  const { state } = useAutosave(source, t.revision, (revision, d) => saveTemplateAction({ id: t.id, revision, title: d.title.trim() || t.name, doc: d.doc, kind: kindRef.current }));
  const [sure, setSure] = React.useState(false);
  const [error, setError] = React.useState("");
  const [pending, start] = React.useTransition();
  return (
    <>
      <TopBar back={{ href: "/app/contracts", label: "contracts" }}>
        <input
          value={title}
          onChange={(e) => {
            setTitle(e.target.value);
            working.set({ title: e.target.value });
          }}
          maxLength={TEXT.name}
          aria-label="Template name"
          className="h-8 min-w-0 flex-1 rounded-md bg-transparent px-2 text-[15px] font-semibold outline-none hover:bg-hover focus:bg-card focus:shadow-ring-input"
        />
        <span className="text-[12px] text-subtle max-sm:hidden">Template</span>
        <SaveStatus state={state} />
      </TopBar>
      <div className="flex min-h-0 flex-1 flex-col gap-4 overflow-auto bg-surface-2 px-4 py-5 lg:flex-row lg:items-start lg:px-6">
        <aside className="flex flex-none flex-col gap-3 lg:sticky lg:top-0 lg:order-2 lg:w-[300px]">
          {(state.status === "failed" || state.status === "conflict") && (
            <div role="alert" className="rounded-[14px] bg-danger-soft px-4 py-3 text-danger">
              {state.message}
            </div>
          )}
          {read && (
            <section className="rounded-[14px] bg-info-soft px-4 py-3.5">
              <h2 className="font-semibold">Now check it</h2>
              <ul className="mt-1.5 flex list-disc flex-col gap-1 pl-4 text-[12.5px] leading-normal text-ink-2">
                <li>{read.pictures ? "It was read from pictures, so check every word against the original, especially numbers." : "Look through it against the original. Tables come in as plain lines."}</li>
                {read.found > 0 && <li>We swapped {read.found === 1 ? "one detail" : `${read.found} kinds of detail`}, such as names and prices, for blue ones that fill themselves in. Check they&apos;re the right ones.</li>}
                {read.how !== "all" && <li>{read.how === "part" ? "Only part of it could be checked for names, dates and prices." : "Names, dates and prices are still as they were in your file."} Replace them with the Insert menu, so they don&apos;t end up in the next client&apos;s contract.</li>}
                <li>Look for the last client&apos;s name, address, phone number and email.</li>
                <li>Take out any lines for signatures and dates signed. We add both signatures at the end.</li>
              </ul>
            </section>
          )}
          <section className="rounded-[14px] bg-card px-4 py-3.5 shadow-ring">
            <Field label="For" hint="We suggest it for clients like this.">
              <select
                className={control}
                value={kind}
                onChange={(e) => {
                  const next = e.target.value as ContractKind;
                  setKind(next);
                  kindRef.current = next;
                  // A fresh object, so it counts as a change.
                  working.set({});
                }}
              >
                <option value="homeowner">Homeowners</option>
                <option value="business">Businesses</option>
              </select>
            </Field>
          </section>
          <p className="px-1 text-[12px] leading-normal text-subtle">
            <span className="rounded-[4px] bg-info-soft px-1 text-info">Blue</span> details fill in from each job. Add more with Insert. Changing a template doesn&apos;t change contracts you&apos;ve already made from it.
          </p>
          <LegalNote />
          <div className="flex flex-wrap items-center gap-2">
            <Button
              variant={sure ? "destructive" : "ghost"}
              disabled={pending}
              onClick={() => {
                if (!sure) return setSure(true);
                start(async () => {
                  const r = await deleteTemplateAction(t.id);
                  if (r.ok) router.push("/app/contracts");
                  else setError(r.message);
                });
              }}
            >
              <Trash2 />
              {sure ? "Delete it for good" : "Delete template"}
            </Button>
            {error && <p className="w-full text-danger">{error}</p>}
          </div>
        </aside>
        <div className="min-w-0 flex-1 lg:order-1">
          <div className="mx-auto max-w-[820px]">
            <TextEditor doc={t.doc} job={null} onChange={(doc) => working.set({ doc })} />
          </div>
        </div>
      </div>
    </>
  );
}
