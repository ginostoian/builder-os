"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { ListItem } from "@tiptap/extension-list";
import { EditorContent, useEditor, useEditorState, type Editor } from "@tiptap/react";
import StarterKit from "@tiptap/starter-kit";
import { Bold, Heading2, Italic, Link2, List, ListOrdered, Redo2, Send, Trash2, Undo2 } from "lucide-react";
import { deleteNewsletterAction, saveNewsletterAction, testNewsletterAction } from "@/app/admin/newsletter/actions";
import { Panel } from "@/components/app/app-shell";
import { Field, control } from "@/components/app/form-fields";
import { SaveStatus } from "@/components/app/save-status";
import { useAutosave, type Saveable } from "@/components/app/use-autosave";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { TEXT } from "@/core/limits";
import { cleanLink, cleanNewsletter, newsletterProblems, type Newsletter } from "@/core/newsletter";
import { cn } from "@/lib/utils";
import { sendAll } from "./newsletter-buttons";
import { NewsletterPreview } from "./newsletter-preview";

/** What's on screen now, for the autosave to watch. */
class Draft implements Saveable<Newsletter> {
  private heard = new Set<() => void>();
  constructor(public saved: Newsletter) {}
  set(change: Partial<Newsletter>) {
    this.saved = { ...this.saved, ...change };
    this.heard.forEach((fn) => fn());
  }
  onCommit = (fn: () => void) => {
    this.heard.add(fn);
    return () => void this.heard.delete(fn);
  };
}

type Props = { id: string; revision: number; initial: Newsletter; /** On the list now. */ people: number; ready: boolean; today: string; tomorrow: string };

export function NewsletterEditor({ id, revision, initial, people, ready, today, tomorrow }: Props) {
  const router = useRouter();
  const [draft] = React.useState(() => new Draft(initial));
  const [n, setN] = React.useState(initial);
  const { state, flush, revision: savedRevision, letGo } = useAutosave(draft, revision, (r, d) => saveNewsletterAction(id, r, d));
  const [note, setNote] = React.useState<{ ok: boolean; message: string }>();
  const [sending, setSending] = React.useState(false);
  const [sure, setSure] = React.useState(false);
  const [pending, start] = React.useTransition();
  const change = (c: Partial<Newsletter>) => {
    draft.set(c);
    setN(draft.saved);
  };
  const problems = newsletterProblems(n);
  const shown = React.useDeferredValue(n);
  const saved = async () => {
    if (await flush()) return true;
    setNote({ ok: false, message: "It couldn't be saved, so nothing was sent. Check your connection." });
    return false;
  };
  return (
    <>
      <div className="flex flex-wrap items-center gap-2">
        <h1 className="text-[20px] font-semibold tracking-[-0.01em]">Write a newsletter</h1>
        <SaveStatus state={state} />
        <div className="ml-auto flex flex-wrap gap-2">
          <Button
            variant="secondary"
            disabled={pending || problems.length > 0}
            onClick={() =>
              start(async () => {
                setNote(undefined);
                if (!(await saved())) return;
                const r = await testNewsletterAction(id).catch(() => ({ ok: false as const, message: "No connection. Try again." }));
                setNote({ ok: r.ok, message: r.message ?? "" });
              })
            }
          >
            {pending ? "Working…" : "Send me a test"}
          </Button>
          <Button disabled={!ready || problems.length > 0 || people === 0} onClick={() => setSending(true)}>
            <Send />
            Send…
          </Button>
        </div>
      </div>
      {(state.status === "failed" || state.status === "conflict") && (
        <p role="alert" className="rounded-xl bg-danger-soft px-4 py-3 text-danger">
          {state.message}
        </p>
      )}
      {note && (
        <p role="status" className={cn("rounded-xl px-4 py-3", note.ok ? "bg-success-soft text-success" : "bg-danger-soft text-danger")}>
          {note.message}
        </p>
      )}
      {(problems.length > 0 || !ready || people === 0) && (
        <p className="text-ink-2">
          <span className="font-medium text-ink">Before you can send it: </span>
          {[...problems, ...(ready ? [] : ["Finish the setup on the Newsletter page."]), ...(people ? [] : ["Nobody is on the list yet."])].join(" ")}
        </p>
      )}
      <div className="grid items-start gap-4 lg:grid-cols-2">
        <div className="flex min-w-0 flex-col gap-4">
          <Panel className="flex flex-col gap-4 p-4">
            <Field label="Subject" hint="Also the heading in the email. Under about 50 characters shows in full on a phone.">
              <input className={control} value={n.subject} onChange={(e) => change({ subject: e.target.value })} maxLength={TEXT.name} />
            </Field>
            <Field label="Preview line (optional)" hint="Shown after the subject in the inbox, before it's opened.">
              <input className={control} value={n.preview} onChange={(e) => change({ preview: e.target.value })} maxLength={TEXT.name} />
            </Field>
          </Panel>
          <Panel className="p-4">
            <p className="mb-2 text-[12px] text-subtle">It starts with “Hi” and their first name, and ends with an unsubscribe link. Both are added for you.</p>
            <Body doc={initial.doc} onChange={(doc) => change({ doc })} />
          </Panel>
          <Panel className="grid gap-4 p-4 sm:grid-cols-2">
            <Field label="Button (optional)" hint="Such as “Read the guide”.">
              <input className={control} value={n.buttonLabel} onChange={(e) => change({ buttonLabel: e.target.value })} maxLength={TEXT.short} />
            </Field>
            <Field label="Where the button goes">
              <input
                className={control}
                value={n.buttonUrl}
                onChange={(e) => change({ buttonUrl: e.target.value })}
                maxLength={500}
                inputMode="url"
                placeholder="www.builder-os.co.uk/blog/…"
              />
            </Field>
          </Panel>
          <Button
            variant={sure ? "destructive" : "ghost"}
            className="self-start"
            disabled={pending}
            onClick={() => {
              if (!sure) return setSure(true);
              start(async () => {
                const r = await deleteNewsletterAction(id).catch(() => ({ ok: false as const, message: "No connection. Try again." }));
                if (!r.ok) return setNote({ ok: false, message: r.message });
                letGo();
                router.push("/admin/newsletter");
              });
            }}
          >
            <Trash2 />
            {sure ? "Delete it for good" : "Delete draft"}
          </Button>
        </div>
        <Panel className="overflow-hidden lg:sticky lg:top-4">
          <h2 className="px-4 py-3 font-semibold">
            Preview <span className="font-normal text-subtle">as Sam would see it</span>
          </h2>
          <NewsletterPreview n={shown} />
        </Panel>
      </div>
      <SendDialog
        open={sending}
        onOpenChange={setSending}
        subject={n.subject}
        people={people}
        today={today}
        tomorrow={tomorrow}
        send={async (at, onLeft) => {
          if (!(await flush())) return "It couldn't be saved, so nothing was sent. Check your connection.";
          const r = await sendAll(id, savedRevision(), at, onLeft).catch(() => ({
            ok: false as const,
            message: "We lost the connection, so we can't tell if it went. Reload this page to see.",
          }));
          if (!r.ok) return r.message;
          router.refresh();
          return null;
        }}
      />
    </>
  );
}

type SendProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  subject: string;
  people: number;
  today: string;
  tomorrow: string;
  /** What went wrong, or null once it's gone. */
  send: (at: { day: string; time: string } | null, onLeft: (left: number) => void) => Promise<string | null>;
};

function SendDialog({ open, onOpenChange, subject, people, today, tomorrow, send }: SendProps) {
  const [later, setLater] = React.useState(false);
  const [day, setDay] = React.useState(tomorrow);
  const [time, setTime] = React.useState("09:00");
  const [busy, setBusy] = React.useState(false);
  const [left, setLeft] = React.useState(0);
  const [error, setError] = React.useState("");
  const who = `${people.toLocaleString("en-GB")} ${people === 1 ? "person" : "people"}`;
  return (
    <Dialog open={open} onOpenChange={(o) => !busy && onOpenChange(o)}>
      <DialogContent className="max-w-[440px] text-[13px]">
        <DialogTitle>Send this to {who}?</DialogTitle>
        <DialogDescription>“{subject}”. Once it has gone, it can&apos;t be changed or taken back, so send yourself a test first.</DialogDescription>
        <fieldset disabled={busy} className="mt-4 flex flex-col gap-3">
          <legend className="sr-only">When</legend>
          <label className="flex items-center gap-2">
            <input type="radio" name="when" checked={!later} onChange={() => setLater(false)} className="size-4 accent-[var(--brand)]" />
            Send it now
          </label>
          <label className="flex items-center gap-2">
            <input type="radio" name="when" checked={later} onChange={() => setLater(true)} className="size-4 accent-[var(--brand)]" />
            Choose a day and time
          </label>
          {later && (
            <div className="grid grid-cols-2 gap-3">
              <Field label="Day">
                <input type="date" className={control} value={day} min={today} onChange={(e) => setDay(e.target.value)} />
              </Field>
              <Field label="UK time">
                <input type="time" className={control} value={time} onChange={(e) => setTime(e.target.value)} />
              </Field>
            </div>
          )}
        </fieldset>
        {left > 0 && busy && (
          <p role="status" className="mt-3 text-ink-2">
            Copying your list to Resend: {left.toLocaleString("en-GB")} to go. Keep this page open.
          </p>
        )}
        {error && (
          <p role="alert" className="mt-3 text-danger">
            {error}
          </p>
        )}
        <div className="flex justify-end gap-2 pt-5">
          <Button variant="ghost" disabled={busy} onClick={() => onOpenChange(false)}>
            Not yet
          </Button>
          <Button
            disabled={busy}
            onClick={async () => {
              setBusy(true);
              setError("");
              const wrong = await send(later ? { day, time } : null, setLeft);
              setBusy(false);
              setLeft(0);
              if (wrong) setError(wrong);
              else onOpenChange(false);
            }}
          >
            {busy ? "Sending…" : later ? "Schedule it" : `Send to ${who}`}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}

const EXTENSIONS = [
  // Only what the email can hold, so nothing typed or pasted is lost when it's saved.
  StarterKit.configure({
    blockquote: false,
    code: false,
    codeBlock: false,
    horizontalRule: false,
    strike: false,
    underline: false,
    listItem: false,
    heading: { levels: [2] },
    link: { openOnClick: false, protocols: ["mailto"], defaultProtocol: "https" },
  }),
  ListItem.extend({ content: "paragraph+" }),
];

function Body({ doc, onChange }: { doc: Newsletter["doc"]; onChange: (doc: Newsletter["doc"]) => void }) {
  const editor = useEditor({
    extensions: EXTENSIONS,
    content: { type: "doc", content: doc.content },
    immediatelyRender: false,
    editorProps: {
      attributes: {
        class: "contract-doc min-h-[320px] outline-none [&_a]:text-brand [&_a]:underline",
        "aria-label": "Newsletter text",
        role: "textbox",
        "aria-multiline": "true",
        spellcheck: "true",
        lang: "en-GB",
      },
    },
    onUpdate: ({ editor }) => {
      const next = cleanNewsletter(editor.getJSON());
      if (next) onChange(next);
    },
  });
  return (
    <>
      <Toolbar editor={editor} />
      <div className="mt-3 rounded-lg bg-card px-3 py-2 shadow-ring-input">
        <EditorContent editor={editor} />
      </div>
    </>
  );
}

function Toolbar({ editor }: { editor: Editor | null }) {
  const [link, setLink] = React.useState<string>();
  const [bad, setBad] = React.useState(false);
  const on = useEditorState({
    editor,
    selector: ({ editor: e }) => ({
      bold: e?.isActive("bold"),
      italic: e?.isActive("italic"),
      heading: e?.isActive("heading"),
      bullets: e?.isActive("bulletList"),
      numbers: e?.isActive("orderedList"),
      link: e?.isActive("link"),
      nothing: e?.state.selection.empty,
      undo: e?.can().undo(),
      redo: e?.can().redo(),
    }),
  });
  const run = (fn: (c: ReturnType<Editor["chain"]>) => ReturnType<Editor["chain"]>) => () => void (editor && fn(editor.chain().focus()).run());
  const button = (label: string, Icon: typeof Bold, active: boolean | undefined, action: () => void, disabled = false) => (
    <button
      type="button"
      aria-label={label}
      title={label}
      aria-pressed={active}
      disabled={!editor || disabled}
      // Keep the selection in the text.
      onMouseDown={(e) => e.preventDefault()}
      onClick={action}
      className={cn("grid size-8 flex-none place-items-center rounded-md text-ink-2 hover:bg-accent hover:text-ink disabled:opacity-40", active && "bg-accent text-ink")}
    >
      <Icon className="size-4" />
    </button>
  );
  const apply = () => {
    if (link === undefined || !editor) return;
    if (!link.trim()) editor.chain().focus().extendMarkRange("link").unsetLink().run();
    else {
      const href = cleanLink(link);
      if (!href) return setBad(true);
      editor.chain().focus().extendMarkRange("link").setLink({ href }).run();
    }
    setLink(undefined);
  };
  return (
    <div className="sticky top-2 z-10 rounded-xl bg-card p-1 shadow-pop">
      <div role="toolbar" aria-label="Formatting" className="flex flex-wrap items-center gap-0.5">
        {button(
          "Undo",
          Undo2,
          undefined,
          run((c) => c.undo()),
          !on?.undo,
        )}
        {button(
          "Redo",
          Redo2,
          undefined,
          run((c) => c.redo()),
          !on?.redo,
        )}
        <span className="mx-1 h-5 w-px bg-line" />
        {button(
          "Heading",
          Heading2,
          on?.heading,
          run((c) => c.toggleHeading({ level: 2 })),
        )}
        {button(
          "Bold",
          Bold,
          on?.bold,
          run((c) => c.toggleBold()),
        )}
        {button(
          "Italic",
          Italic,
          on?.italic,
          run((c) => c.toggleItalic()),
        )}
        {button(
          "Bullet list",
          List,
          on?.bullets,
          run((c) => c.toggleBulletList()),
        )}
        {button(
          "Numbered list",
          ListOrdered,
          on?.numbers,
          run((c) => c.toggleOrderedList()),
        )}
        {button(
          on?.link ? "Change the link" : "Link (select some words first)",
          Link2,
          on?.link,
          () => {
            setBad(false);
            setLink(String(editor?.getAttributes("link").href ?? ""));
          },
          on?.nothing && !on?.link,
        )}
      </div>
      {link !== undefined && (
        <form
          className="mt-1 flex items-center gap-1.5 border-t border-line p-1.5"
          onSubmit={(e) => {
            e.preventDefault();
            apply();
          }}
        >
          <input
            autoFocus
            aria-label="Web address for the link"
            aria-invalid={bad}
            value={link}
            onChange={(e) => {
              setLink(e.target.value);
              setBad(false);
            }}
            onKeyDown={(e) => e.key === "Escape" && setLink(undefined)}
            placeholder={on?.link ? "Leave empty to remove the link" : "www.builder-os.co.uk/…"}
            className={cn(control, bad && "shadow-[0_0_0_1.5px_var(--danger)]")}
          />
          <Button type="submit">{link.trim() ? "Add" : "Remove"}</Button>
        </form>
      )}
      {bad && (
        <p role="alert" className="px-2.5 pb-1.5 text-[12px] text-danger">
          That isn&apos;t a web address we can use.
        </p>
      )}
    </div>
  );
}
