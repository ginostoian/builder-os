"use client";

import * as React from "react";
import Link from "next/link";
import { AlertTriangle, CheckCircle2, RefreshCw } from "lucide-react";
import { formatGBP } from "@/core/money";
import { invoiceRef } from "@/core/payment-plan";

/** Pieces the Xero and QuickBooks settings share. */
export type BooksJobView = {
  id: string;
  status: "pending" | "done" | "failed";
  lastError: string | null;
  updatedAt: string;
  invoiceId: string;
  invoiceNumber: number;
  invoiceStatus: string;
  totalPence: number;
};

/** What's been sent, newest first, with what to do about anything stuck. */
export function SentList({ system, recent }: { system: string; recent: BooksJobView[] }) {
  return recent.length === 0 ? (
    <p className="mt-2 text-ink-2">New invoices go to {system} as soon as you raise them. To send earlier ones, set the start date above and press Send invoices from.</p>
  ) : (
    <ul className="mt-3 flex flex-col divide-y divide-muted">
      {recent.map((j) => (
        <li key={j.id} className="flex items-start gap-3 py-2.5">
          {j.status === "done" ? (
            <CheckCircle2 className="mt-0.5 size-4 flex-none text-success" />
          ) : j.status === "failed" ? (
            <AlertTriangle className="mt-0.5 size-4 flex-none text-danger" />
          ) : (
            <RefreshCw className="mt-0.5 size-4 flex-none text-subtle" />
          )}
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-baseline gap-x-2">
              <Link href={`/app/invoices/${j.invoiceId}`} className="font-mono text-[12.5px] underline-offset-2 hover:underline">
                {invoiceRef(j.invoiceNumber)}
              </Link>
              <span className="tabular text-[12.5px] text-ink-2">{formatGBP(j.totalPence)}</span>
              <span className="text-[12px] text-subtle">{j.status === "done" ? `In ${system}` : j.status === "failed" ? "Needs attention" : "Waiting to send"}</span>
            </div>
            {j.lastError && <p className={j.status === "failed" ? "text-[12.5px] text-danger" : "text-[12.5px] text-ink-2"}>{j.lastError}</p>}
          </div>
        </li>
      ))}
    </ul>
  );
}

export function Warning({ children }: { children: React.ReactNode }) {
  return (
    <div className="mt-3 flex items-start gap-2 rounded-lg bg-warning-soft px-3 py-2.5 text-[12.5px] text-ink">
      <AlertTriangle className="mt-0.5 size-4 flex-none text-warning" />
      <div>{children}</div>
    </div>
  );
}
