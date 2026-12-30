"use client";

import { useState } from "react";
import { AlertTriangle, CheckCircle2 } from "lucide-react";
import { control } from "@/components/app/form-fields";
import { Button } from "@/components/ui/button";
import { dist, parseLength } from "@/core/floorplan/geometry";
import type { Sheet } from "@/core/takeoff/doc";
import { RATIOS, asRatio, checkScale, paperSize, scaleFromLength, scaleFromRatio, showLength } from "@/core/takeoff/measure";
import { cn } from "@/lib/utils";
import type { Gauge, TakeoffEditor } from "./editor";

/** Typing what a line on the drawing is meant to be: to set the scale, or to prove it. */
export function GaugeForm({ ed, sheet, gauge }: { ed: TakeoffEditor; sheet: Sheet; gauge: Gauge }) {
  const [text, setText] = useState("");
  const [bad, setBad] = useState(false);
  if (gauge.use === "ruler") {
    const mm = sheet.scale ? Math.round(dist(gauge.a, gauge.b) * sheet.scale.mm) : null;
    return mm === null ? (
      <span>Set the scale first, then this measures.</span>
    ) : (
      <span className="tabular">
        <b className="font-semibold text-ink">{(mm / 1000).toFixed(3)} m</b> ({mm.toLocaleString("en-GB")} mm). Click to measure again.
      </span>
    );
  }
  const submit = () => {
    const mm = parseLength(text);
    if (!mm) return setBad(true);
    if (gauge.use === "scale") {
      ed.patchSheet(sheet.id, { scale: scaleFromLength(gauge.a, gauge.b, mm), check: null });
      ed.setTool("check");
    } else {
      ed.patchSheet(sheet.id, { check: { stated: mm, measured: dist(gauge.a, gauge.b) * (sheet.scale?.mm ?? 0) } });
      ed.setTool("select");
    }
  };
  return (
    <form
      className="flex flex-wrap items-center gap-2"
      onSubmit={(e) => {
        e.preventDefault();
        submit();
      }}
    >
      <label className="flex items-center gap-2">
        {gauge.use === "scale" ? "How long is that line?" : "The drawing says it's"}
        <input
          autoFocus
          className={cn(control, "h-7 w-[110px] tabular", bad && "shadow-[0_0_0_1.5px_var(--danger)]")}
          inputMode="decimal"
          placeholder="e.g. 4250"
          value={text}
          onChange={(e) => (setText(e.target.value), setBad(false))}
        />
      </label>
      <Button type="submit" className="h-7" disabled={!text.trim()}>
        {gauge.use === "scale" ? "Set scale" : "Check"}
      </Button>
      <span className="text-[12px] text-subtle">{bad ? "Try 4250, 4.25m or 425cm." : "Millimetres, or add m or cm."}</span>
    </form>
  );
}

/** For PDFs printed to scale: choose the 1:50 written on the drawing. */
export function RatioPicker({ ed, sheet }: { ed: TakeoffEditor; sheet: Sheet }) {
  const [every, setEvery] = useState(false);
  const page = ed.page(sheet);
  if (!page || "failed" in page || !page.source.paper) return null;
  const others = ed.doc.sheets.filter((s) => s.id !== sheet.id && !s.scale);
  return (
    <span className="flex flex-wrap items-center gap-2">
      <label className="flex items-center gap-2">
        or use its printed scale
        <select
          className={cn(control, "h-7 w-[92px]")}
          value=""
          onChange={(e) => {
            const scale = scaleFromRatio(Number(e.target.value));
            ed.commit({ ...ed.saved, sheets: ed.saved.sheets.map((s) => (s.id === sheet.id || (every && !s.scale) ? { ...s, scale, check: null } : s)) });
            ed.setTool("check");
          }}
        >
          <option value="">Choose…</option>
          {RATIOS.map((r) => (
            <option key={r} value={r}>
              1:{r}
            </option>
          ))}
        </select>
      </label>
      <span className="text-[12px] text-subtle">This page is {paperSize(sheet.w, sheet.h)}. The drawing should say the same size.</span>
      {others.length > 0 && (
        <label className="flex items-center gap-1.5 text-[12px]">
          <input type="checkbox" className="size-3.5 accent-(--brand)" checked={every} onChange={(e) => setEvery(e.target.checked)} />
          Use it for {others.length === 1 ? "the other page" : `the other ${others.length} pages`} without a scale
        </label>
      )}
    </span>
  );
}

/** How far the drawing's scale can be trusted, in a line. */
export function ScaleStatus({ ed, sheet }: { ed: TakeoffEditor; sheet: Sheet }) {
  if (!sheet.scale) return null;
  const { check } = sheet;
  // A picture has no size on paper, so there's no ratio to compare.
  const page = check ? null : ed.page(sheet);
  const about = page && !("failed" in page) && page.source.paper ? ` (about 1:${Math.round(asRatio(sheet.scale.mm))})` : "";
  if (!check) {
    return (
      <p className="flex items-start gap-1.5 text-[12px] text-warning">
        <AlertTriangle className="mt-px size-3.5 flex-none" />
        <span>
          Not checked yet{about}.{" "}
          {!ed.readOnly && (
            <button type="button" className="underline underline-offset-2" onClick={() => ed.setTool("check")}>
              Check it
            </button>
          )}
        </span>
      </p>
    );
  }
  const v = checkScale(check);
  return v.ok ? (
    <p className="flex items-start gap-1.5 text-[12px] text-success">
      <CheckCircle2 className="mt-px size-3.5 flex-none" />
      Scale checked, within {Math.max(0.1, Math.abs(v.off) * 100).toFixed(1)}%
    </p>
  ) : (
    <p role="alert" className="flex items-start gap-1.5 text-[12px] text-danger">
      <AlertTriangle className="mt-px size-3.5 flex-none" />
      <span>
        {(Math.abs(v.off) * 100).toFixed(1)}% out: it says {showLength(check.stated)}, but measures {showLength(Math.round(check.measured))}.{" "}
        {!ed.readOnly && (
          <button type="button" className="underline underline-offset-2" onClick={() => ed.setTool("scale")}>
            Set the scale again
          </button>
        )}
      </span>
    </p>
  );
}
