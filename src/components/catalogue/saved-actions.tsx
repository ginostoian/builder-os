"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { Check, Copy, MessageCircle, Pencil, Printer } from "lucide-react";
import type { BasketLineInput } from "@/core/products";
import { whatsappUrl } from "@/core/whatsapp";
import { useBasket } from "./basket-store";
import { quietButtonClass } from "./shop-bits";

/** Pass a saved basket on, print it, or carry on from it. */
export function SavedActions({ slug, code, link, phone, company, lines }: { slug: string; code: string; link: string; phone: string | null; company: string; lines: BasketLineInput[] }) {
  const router = useRouter();
  const basket = useBasket(slug);
  const [copied, setCopied] = React.useState("");
  const copy = async (what: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(what);
      setTimeout(() => setCopied(""), 1_800);
    } catch {
      window.prompt("Copy this:", text);
    }
  };
  const copyButton = (what: string, text: string) => (
    <button type="button" onClick={() => void copy(what, text)} className={quietButtonClass}>
      {copied === what ? <Check className="size-4 text-success" /> : <Copy className="size-4 text-ink-2" />}
      {copied === what ? "Copied" : `Copy the ${what}`}
    </button>
  );
  return (
    <div className="flex flex-wrap gap-2.5 print:hidden">
      {copyButton("code", code)}
      {copyButton("link", link)}
      <a href={whatsappUrl(phone, `Hi, here's what I picked from the ${company} catalogue. My code is ${code}: ${link}`)} target="_blank" rel="noopener noreferrer" className={quietButtonClass}>
        <MessageCircle className="size-4 text-[#25A244]" />
        {phone ? `WhatsApp ${company}` : "WhatsApp"}
      </a>
      <button type="button" onClick={() => window.print()} className={quietButtonClass}>
        <Printer className="size-4 text-ink-2" />
        Print
      </button>
      {lines.length > 0 && (
        <button
          type="button"
          onClick={() => {
            if (basket.lines.length > 0 && !window.confirm("This replaces what's in your basket now. Carry on?")) return;
            basket.replace(lines);
            router.push(`/catalogue/${slug}/basket`);
          }}
          className={quietButtonClass}
        >
          <Pencil className="size-4 text-ink-2" />
          Change it
        </button>
      )}
    </div>
  );
}
