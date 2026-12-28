"use client";

import { Printer } from "lucide-react";

export function PrintButton() {
  return (
    <button
      type="button"
      onClick={() => window.print()}
      className="inline-flex flex-none whitespace-nowrap h-10 items-center gap-2 rounded-[10px] bg-white/10 px-3.5 text-[14px] font-medium text-white hover:bg-white/15 print:hidden"
    >
      <Printer className="size-4" />
      <span className="sm:hidden">Print or save</span>
      <span className="max-sm:hidden">Print or save as PDF</span>
    </button>
  );
}
