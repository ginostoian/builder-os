"use client";

import { useState } from "react";
import { control } from "@/components/app/form-fields";
import { parseLength } from "@/core/floorplan/geometry";
import { showLength } from "@/core/takeoff/measure";
import { cn } from "@/lib/utils";

export function IconButton({ label, shortcut, active, className, ...props }: { label: string; shortcut?: string; active?: boolean } & React.ComponentProps<"button">) {
  return (
    <button
      type="button"
      aria-label={label}
      title={shortcut ? `${label} (${shortcut})` : label}
      className={cn(
        "flex size-9 flex-none items-center justify-center rounded-lg disabled:opacity-35 [&_svg]:size-4",
        active ? "bg-ink text-on-ink" : "text-ink-2 hover:bg-hover hover:text-ink",
        className,
      )}
      {...props}
    />
  );
}

/** Saves when you leave it or press Enter, and goes back to what it was if it can't be read. */
export function Typed<T>({
  value,
  show,
  read,
  onSave,
  className,
  ...props
}: { value: T; show: (v: T) => string; read: (text: string) => T | null; onSave: (v: T) => void } & Omit<React.ComponentProps<"input">, "value" | "onChange">) {
  const [text, setText] = useState<string | null>(null);
  const save = () => {
    if (text === null) return;
    const v = read(text.trim());
    if (v !== null && v !== value) onSave(v);
    setText(null);
  };
  return (
    <input
      className={cn(control, "tabular", text !== null && read(text.trim()) === null && "shadow-[0_0_0_1.5px_var(--danger)]", className)}
      value={text ?? show(value)}
      onFocus={(e) => e.target.select()}
      onChange={(e) => setText(e.target.value)}
      onBlur={save}
      onKeyDown={(e) => {
        if (e.key === "Enter") {
          e.preventDefault();
          e.currentTarget.blur();
        }
        if (e.key === "Escape") setText(null);
      }}
      {...props}
    />
  );
}

export function LengthInput({
  value,
  onSave,
  zero,
  ...props
}: { value: number; onSave: (mm: number) => void; /** Whether it can be left empty. */ zero?: boolean } & Omit<React.ComponentProps<"input">, "value" | "onChange">) {
  return (
    <Typed
      inputMode="decimal"
      value={value}
      show={(v) => (v ? showLength(v) : "")}
      read={(t) => {
        if (!t || t === "0") return zero ? 0 : null;
        const mm = parseLength(t);
        return mm !== null && mm <= 100_000 ? mm : null;
      }}
      onSave={onSave}
      {...props}
    />
  );
}

export function NumberInput({
  value,
  onSave,
  min = 0,
  max,
  whole,
  blank,
  ...props
}: { value: number; onSave: (n: number) => void; min?: number; max: number; whole?: boolean; /** Shown when it's nothing. */ blank?: boolean } & Omit<
  React.ComponentProps<"input">,
  "value" | "onChange" | "min" | "max"
>) {
  return (
    <Typed
      inputMode="decimal"
      value={value}
      show={(v) => (blank && !v ? "" : String(v))}
      read={(t) => {
        const n = t === "" && blank ? 0 : Number(t.replace(/[%°,\s]/g, ""));
        return Number.isFinite(n) && n >= min && n <= max && (!whole || Number.isInteger(n)) && (t !== "" || blank) ? n : null;
      }}
      onSave={onSave}
      {...props}
    />
  );
}
