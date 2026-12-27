"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { Search } from "lucide-react";
import { findBasketAction } from "@/app/app/products/actions";
import { control } from "@/components/app/form-fields";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

/** Type in the code someone gave you, and see what they picked. */
export function FindBasket() {
  const router = useRouter();
  const [code, setCode] = React.useState("");
  const [error, setError] = React.useState("");
  const [pending, start] = React.useTransition();
  return (
    <form
      className="flex flex-col gap-1.5"
      onSubmit={(e) => {
        e.preventDefault();
        setError("");
        start(async () => {
          const r = await findBasketAction(code).catch(() => ({ ok: false as const, message: "That didn't work. Check your connection and try again." }));
          if (r.ok) router.push(`/app/products/baskets/${r.id}`);
          else setError(r.message);
        });
      }}
    >
      <label htmlFor="basket-code" className="text-[13.5px] font-semibold">
        Got a basket code?
      </label>
      <div className="flex gap-2">
        <input id="basket-code" value={code} onChange={(e) => setCode(e.target.value)} placeholder="ACD-EFGH" autoComplete="off" autoCapitalize="characters" maxLength={300} className={cn(control, "max-w-[180px] uppercase placeholder:normal-case tabular")} aria-describedby="basket-code-hint" />
        <Button type="submit" variant="secondary" disabled={pending || !code.trim()}>
          <Search className="text-ink-2" />
          {pending ? "Looking…" : "Find it"}
        </Button>
      </div>
      <p id="basket-code-hint" role={error ? "alert" : undefined} className={cn("text-[12px]", error ? "text-danger" : "text-subtle")}>
        {error || "Type the code a customer gave you to see what they picked."}
      </p>
    </form>
  );
}
