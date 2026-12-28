"use client";

import * as React from "react";
import { countMagnetView, magnetFormToken, requestMagnet } from "@/app/(marketing)/guides/actions";
import type { MagnetId, MagnetRequest } from "@/core/magnets/magnets";

type State = { status: "idle" | "sending" } | { status: "sent"; email: string } | { status: "error"; message: string };
const TROUBLE = "That didn't send. Check your connection and try again.";

/** Add one to a page's daily total of views: a number, with nothing about the person. */
export function useCountView(magnet: MagnetId, on = true) {
  React.useEffect(() => {
    if (on) countMagnetView(magnet, new URLSearchParams(window.location.search).get("from")).catch(() => undefined);
  }, [magnet, on]);
}

/**
 * Asking for a download. `?from=` in the address says which page of ours they came from.
 */
export function useMagnet(magnet: MagnetId) {
  const token = React.useRef<string | undefined>(undefined);
  const from = React.useRef<string | undefined>(undefined);
  const [state, setState] = React.useState<State>({ status: "idle" });
  const refresh = React.useCallback(() => {
    magnetFormToken()
      .then((t) => (token.current = t))
      .catch(() => undefined);
  }, []);
  React.useEffect(() => {
    from.current = new URLSearchParams(window.location.search).get("from") ?? undefined;
    refresh();
  }, [refresh]);
  const send = async (d: Pick<MagnetRequest, "email" | "firstName" | "tips" | "answers">, website?: string) => {
    setState({ status: "sending" });
    const source = /^[a-z0-9/-]{1,100}$/.test(from.current ?? "") ? from.current : undefined;
    try {
      const r = await requestMagnet({ magnet, ...d, firstName: d.firstName || undefined, from: source, website: website || undefined, formToken: token.current });
      setState(r.ok ? { status: "sent", email: d.email } : { status: "error", message: r.message });
    } catch {
      setState({ status: "error", message: TROUBLE });
    }
    // Each token works once, so get another in case they need to try again.
    refresh();
  };
  return { state, send, reset: () => setState({ status: "idle" }) };
}
