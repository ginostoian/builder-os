"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { Trash2 } from "lucide-react";
import { basketToQuoteAction, deleteBasketAction } from "@/app/app/products/actions";
import { control, Field } from "@/components/app/form-fields";
import { Button } from "@/components/ui/button";
import { quoteRef } from "@/core/quote";

type Draft = { id: string; number: number; title: string; clientName: string };
const OFFLINE = { ok: false as const, message: "That didn't work. Check your connection and try again." };
const NEW = "new";

/** Put the basket on a draft, or start a quote for a client: one you have, or the person who saved it. */
export function BasketToQuote({ basketId, drafts, clients, matchId, name }: { basketId: string; drafts: Draft[]; clients: { id: string; name: string }[]; matchId: string | null; name: string | null }) {
  const router = useRouter();
  const [quoteId, setQuoteId] = React.useState("");
  const [clientId, setClientId] = React.useState(matchId ?? (name ? NEW : ""));
  const [title, setTitle] = React.useState("Products");
  const [error, setError] = React.useState("");
  const [pending, start] = React.useTransition();
  return (
    <form
      className="flex flex-col gap-3"
      onSubmit={(e) => {
        e.preventDefault();
        setError("");
        if (!quoteId && !clientId) return setError("Choose who the quote is for.");
        if (!quoteId && !title.trim()) return setError("Give the quote a title.");
        start(async () => {
          const target = quoteId ? { quoteId } : clientId === NEW ? { newClient: true as const, title: title.trim() } : { clientId, title: title.trim() };
          const r = await basketToQuoteAction({ basketId, target }).catch(() => OFFLINE);
          if (r.ok) router.push(`/app/quotes/${r.quoteId}`);
          else setError(r.message);
        });
      }}
    >
      <Field label="Quote">
        <select className={control} value={quoteId} onChange={(e) => setQuoteId(e.target.value)}>
          <option value="">A new quote</option>
          {drafts.map((q) => (
            <option key={q.id} value={q.id}>
              {quoteRef(q.number)} · {q.title} ({q.clientName})
            </option>
          ))}
        </select>
      </Field>
      {!quoteId && (
        <>
          <Field label="Client">
            <select className={control} value={clientId} onChange={(e) => setClientId(e.target.value)}>
              <option value="">Choose a client…</option>
              {name && !matchId && <option value={NEW}>Add {name} as a new client</option>}
              {clients.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
          </Field>
          <Field label="Title">
            <input className={control} value={title} maxLength={200} onChange={(e) => setTitle(e.target.value)} />
          </Field>
        </>
      )}
      {error && <p role="alert" className="text-danger">{error}</p>}
      <Button type="submit" disabled={pending} className="self-start">
        {pending ? "Adding…" : quoteId ? "Add to the quote" : "Create the quote"}
      </Button>
    </form>
  );
}

export function DeleteBasket({ basketId }: { basketId: string }) {
  const router = useRouter();
  const [sure, setSure] = React.useState(false);
  const [error, setError] = React.useState("");
  const [pending, start] = React.useTransition();
  return (
    <div className="flex flex-wrap items-center gap-2">
      <Button
        type="button"
        variant={sure ? "destructive" : "ghost"}
        disabled={pending}
        onClick={() => {
          if (!sure) return setSure(true);
          start(async () => {
            const r = await deleteBasketAction(basketId).catch(() => OFFLINE);
            if (r.ok) router.replace("/app/products/baskets");
            else setError(r.message);
          });
        }}
      >
        <Trash2 />
        {pending ? "Deleting…" : sure ? "Yes, delete it" : "Delete basket"}
      </Button>
      {sure && !pending && !error && <span className="text-[12px] text-subtle">The code stops working and their details go.</span>}
      {error && <span role="alert" className="text-danger">{error}</span>}
    </div>
  );
}
