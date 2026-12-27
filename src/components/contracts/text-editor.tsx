"use client";

import * as React from "react";
import { Extension, Node, mergeAttributes } from "@tiptap/core";
import { ListItem } from "@tiptap/extension-list";
import { Plugin } from "@tiptap/pm/state";
import { Decoration, DecorationSet } from "@tiptap/pm/view";
import { EditorContent, NodeViewWrapper, ReactNodeViewRenderer, useEditor, useEditorState, type Editor, type NodeViewProps } from "@tiptap/react";
import StarterKit from "@tiptap/starter-kit";
import { Bold, Heading2, Italic, List, ListOrdered, Plus, Redo2, Underline, Undo2, X } from "lucide-react";
import { BLANK, cleanDoc, type ContractDoc } from "@/core/contracts/doc";
import { BLOCKS, BLOCK_KEYS, FIELDS, FIELD_KEYS, isBlockKey, isFieldKey, type FieldKey } from "@/core/contracts/fields";
import { cn } from "@/lib/utils";
import { QuoteBlockView, type ForBlocks } from "./contract-view";

/** What filled-in details show. Null in a template, where they show their names. */
export type JobData = { values: Partial<Record<FieldKey, string | null>>; data: ForBlocks } | null;
const Job = React.createContext<JobData>(null);

function FieldView({ node, selected }: NodeViewProps) {
  const job = React.useContext(Job);
  const key = node.attrs.key;
  if (!isFieldKey(key)) return <NodeViewWrapper as="span" />;
  const value = job?.values[key];
  return (
    <NodeViewWrapper as="span" title={`${FIELDS[key].label}: filled in for you`} className={cn("rounded-[5px] px-1 py-px", job && !value ? "bg-warning-soft text-warning" : "bg-info-soft text-info", selected && "outline-2 outline-ink")}>
      {value || FIELDS[key].label}
    </NodeViewWrapper>
  );
}
const Field = Node.create({
  name: "field",
  group: "inline",
  inline: true,
  atom: true,
  addAttributes: () => ({ key: { default: null, parseHTML: (el: HTMLElement) => el.getAttribute("data-field"), renderHTML: (a: Record<string, unknown>) => ({ "data-field": a.key }) } }),
  parseHTML: () => [{ tag: "span[data-field]" }],
  renderHTML: ({ HTMLAttributes, node }) => ["span", mergeAttributes(HTMLAttributes), isFieldKey(node.attrs.key) ? FIELDS[node.attrs.key].label : ""],
  addNodeView: () => ReactNodeViewRenderer(FieldView),
});

function BlockNodeView({ node, selected, deleteNode, editor }: NodeViewProps) {
  const job = React.useContext(Job);
  const key = node.attrs.key;
  if (!isBlockKey(key)) return <NodeViewWrapper />;
  const ready = job && job.data.blocks[key];
  return (
    <NodeViewWrapper className={cn("group relative my-3 rounded-lg border border-dashed px-3 py-2", selected ? "border-ink" : job && !ready ? "border-warning bg-warning-soft" : "border-faint")} data-drag-handle>
      <div className="flex items-center gap-2 text-[12px] text-subtle" contentEditable={false}>
        <span className="flex-1">
          <span className="font-medium text-ink-2">{BLOCKS[key].label}</span>
          {!ready && `. ${job ? (key === "cancellation" ? "Add your business address in Settings to fill this in." : "Choose an accepted quote to fill this in, or remove this and type it yourself.") : BLOCKS[key].hint}`}
        </span>
        {editor.isEditable && (
          <button type="button" onClick={deleteNode} aria-label={`Remove: ${BLOCKS[key].label}`} title="Remove" className="grid size-6 place-items-center rounded-md hover:bg-accent hover:text-ink">
            <X className="size-3.5" />
          </button>
        )}
      </div>
      {ready && (
        <div contentEditable={false}>
          <QuoteBlockView block={key} data={job.data} />
        </div>
      )}
    </NodeViewWrapper>
  );
}
const QuoteBlock = Node.create({
  name: "quoteBlock",
  group: "block",
  atom: true,
  draggable: true,
  addAttributes: () => ({ key: { default: null, parseHTML: (el: HTMLElement) => el.getAttribute("data-block"), renderHTML: (a: Record<string, unknown>) => ({ "data-block": a.key }) } }),
  parseHTML: () => [{ tag: "div[data-block]" }],
  renderHTML: ({ HTMLAttributes }) => ["div", mergeAttributes(HTMLAttributes)],
  addNodeView: () => ReactNodeViewRenderer(BlockNodeView),
});

/** Where each [blank] is. Text either side of bold or a filled-in detail is joined, as the checks do. */
function blanksIn(editor: { doc: Editor["state"]["doc"] }) {
  const out: { from: number; to: number }[] = [];
  editor.doc.descendants((n, pos) => {
    if (!n.isTextblock) return;
    // One character for each node that isn't text, so positions line up.
    const text = n.textBetween(0, n.content.size, undefined, "\uFFFC");
    for (const m of text.matchAll(BLANK)) out.push({ from: pos + 1 + m.index, to: pos + 1 + m.index + m[0].length });
    return false;
  });
  return out;
}
const Blanks = Extension.create({
  name: "blanks",
  addProseMirrorPlugins: () => [new Plugin({ props: { decorations: (state) => DecorationSet.create(state.doc, blanksIn(state).map((b) => Decoration.inline(b.from, b.to, { class: "contract-blank" }))) } })],
});

export type TextEditorHandle = { nextBlank: () => void };

const EXTENSIONS = [
  StarterKit.configure({ blockquote: false, code: false, codeBlock: false, horizontalRule: false, link: false, strike: false, listItem: false, heading: { levels: [2, 3] } }),
  // Only what a contract can hold, so nothing typed or pasted is lost when it's saved.
  ListItem.extend({ content: "paragraph (paragraph | bulletList | orderedList)*" }),
  Field,
  QuoteBlock,
  Blanks,
];

export function TextEditor({ doc, job, onChange, handle }: { doc: ContractDoc; job: JobData; onChange: (doc: ContractDoc) => void; handle?: React.Ref<TextEditorHandle> }) {
  const [numbered, setNumbered] = React.useState(doc.numbered);
  const numberedRef = React.useRef(doc.numbered);
  const editor = useEditor({
    extensions: EXTENSIONS,
    content: { type: "doc", content: doc.content },
    immediatelyRender: false,
    editorProps: { attributes: { class: "contract-doc min-h-[420px] outline-none", "aria-label": "Contract wording", role: "textbox", "aria-multiline": "true", spellcheck: "true", lang: "en-GB" } },
    onUpdate: ({ editor }) => {
      const next = cleanDoc({ ...editor.getJSON(), numbered: numberedRef.current });
      if (next) onChange(next);
    },
  });
  React.useImperativeHandle(handle, () => ({
    nextBlank: () => {
      if (!editor) return;
      const all = blanksIn(editor.state);
      const next = all.find((b) => b.from > editor.state.selection.from) ?? all[0];
      if (next) editor.chain().focus().setTextSelection(next).scrollIntoView().run();
    },
  }));
  return (
    <Job.Provider value={job}>
      <Toolbar
        editor={editor}
        numbered={numbered}
        onNumbered={(on) => {
          setNumbered(on);
          numberedRef.current = on;
          const next = editor && cleanDoc({ ...editor.getJSON(), numbered: on });
          if (next) onChange(next);
        }}
      />
      <div className="light mt-3 rounded-[14px] bg-card px-5 py-7 text-ink shadow-ring sm:px-12 sm:py-10" data-numbered={numbered || undefined}>
        <EditorContent editor={editor} />
      </div>
    </Job.Provider>
  );
}

function Toolbar({ editor, numbered, onNumbered }: { editor: Editor | null; numbered: boolean; onNumbered: (on: boolean) => void }) {
  const on = useEditorState({
    editor,
    selector: ({ editor: e }) => ({
      bold: e?.isActive("bold"),
      italic: e?.isActive("italic"),
      underline: e?.isActive("underline"),
      heading: e?.isActive("heading"),
      bullets: e?.isActive("bulletList"),
      numbers: e?.isActive("orderedList"),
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
  return (
    <div role="toolbar" aria-label="Formatting" className="sticky -top-5 z-10 flex flex-wrap items-center gap-0.5 rounded-xl bg-card p-1 shadow-pop">
      {button("Undo", Undo2, undefined, run((c) => c.undo()), !on?.undo)}
      {button("Redo", Redo2, undefined, run((c) => c.redo()), !on?.redo)}
      <span className="mx-1 h-5 w-px bg-line" />
      {button("Clause heading", Heading2, on?.heading, run((c) => c.toggleHeading({ level: 2 })))}
      {button("Bold", Bold, on?.bold, run((c) => c.toggleBold()))}
      {button("Italic", Italic, on?.italic, run((c) => c.toggleItalic()))}
      {button("Underline", Underline, on?.underline, run((c) => c.toggleUnderline()))}
      {button("Bullet list", List, on?.bullets, run((c) => c.toggleBulletList()))}
      {button("Numbered list", ListOrdered, on?.numbers, run((c) => c.toggleOrderedList()))}
      <span className="mx-1 h-5 w-px bg-line" />
      <label className="relative flex h-8 items-center gap-1 rounded-md px-2 text-[12.5px] font-medium text-ink-2 focus-within:bg-accent hover:bg-accent hover:text-ink">
        <Plus className="size-3.5" />
        Insert
        <select
          aria-label="Insert a filled-in detail or a section"
          value=""
          disabled={!editor}
          onChange={(e) => {
            const [type, key] = e.target.value.split("|");
            editor?.chain().focus().insertContent(type === "blank" ? "[fill this in]" : { type, attrs: { key } }).run();
          }}
          className="absolute inset-0 w-full cursor-pointer opacity-0"
        >
          <option value="">Insert…</option>
          <optgroup label="Something to fill in">
            <option value="blank">A blank to fill in later</option>
          </optgroup>
          {(["Your company", "Client", "Job", "Price"] as const).map((g) => (
            <optgroup key={g} label={g}>
              {FIELD_KEYS.filter((k) => FIELDS[k].group === g).map((k) => (
                <option key={k} value={`field|${k}`}>
                  {FIELDS[k].label}
                </option>
              ))}
            </optgroup>
          ))}
          <optgroup label="Sections">
            {BLOCK_KEYS.map((k) => (
              <option key={k} value={`quoteBlock|${k}`}>
                {BLOCKS[k].label}
              </option>
            ))}
          </optgroup>
        </select>
      </label>
      <label className="flex h-8 items-center gap-1.5 px-2 text-[12.5px] text-ink-2">
        <input type="checkbox" checked={numbered} onChange={(e) => onNumbered(e.target.checked)} />
        Number the headings
      </label>
    </div>
  );
}
