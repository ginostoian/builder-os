"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { saveKitchenPricesAction } from "@/app/app/floor-plans/kitchen-actions";
import type { Pricing } from "@/core/kitchen/parts";

const WAIT = 900;

/** Prices save on their own, apart from the plan: they never travel with it to a client. */
export function usePricing(planId: string, start: Pricing) {
  const [pricing, setPricing] = useState(start);
  const [error, setError] = useState("");
  const work = useRef({ latest: start, stored: start, timer: 0, busy: null as Promise<boolean> | null });

  const flush = useCallback(async (): Promise<boolean> => {
    const w = work.current;
    window.clearTimeout(w.timer);
    while (w.busy) await w.busy;
    const mine = w.latest;
    if (mine === w.stored) return true;
    w.busy = saveKitchenPricesAction({ planId, pricing: mine })
      .then((r) => {
        setError(r.ok ? "" : r.message);
        if (r.ok) w.stored = mine;
        return r.ok;
      })
      .catch(() => {
        setError("The prices haven't saved. Check your connection.");
        return false;
      })
      .finally(() => {
        w.busy = null;
      });
    return w.busy;
  }, [planId]);

  const update = useCallback(
    (p: Pricing) => {
      const w = work.current;
      w.latest = p;
      setPricing(p);
      window.clearTimeout(w.timer);
      w.timer = window.setTimeout(() => void flush(), WAIT);
    },
    [flush],
  );
  useEffect(() => {
    const w = work.current;
    const leaving = (e: BeforeUnloadEvent) => {
      if (w.latest !== w.stored) e.preventDefault();
    };
    window.addEventListener("beforeunload", leaving);
    return () => {
      window.removeEventListener("beforeunload", leaving);
      if (w.latest !== w.stored) void flush();
    };
  }, [flush]);
  return { pricing, update, flush, error };
}
