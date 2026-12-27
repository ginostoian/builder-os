"use client";

import { useCallback, useEffect, useRef, useState } from "react";

/** Something being edited: what would be saved now, and a way to hear about each change worth saving. */
export type Saveable<T> = { readonly saved: T; onCommit: (fn: () => void) => () => void };

export type SaveResult = { ok: true; revision: number } | { ok: false; message: string; conflict?: boolean };
export type SaveState = { status: "saved" | "waiting" | "saving" } | { status: "failed"; message: string } | { status: "conflict"; message: string };

const WAIT = 1_200;
const RETRY = 10_000;

/**
 * Saves a moment after each change, one save at a time. If the connection drops it keeps trying; if somebody else
 * saved the same thing first it stops and says so, rather than overwrite their work.
 */
export function useAutosave<T>(ed: Saveable<T>, startRevision: number, save: (revision: number, doc: T) => Promise<SaveResult>) {
  const [state, setState] = useState<SaveState>({ status: "saved" });
  const work = useRef({ revision: startRevision, stored: ed.saved, busy: null as Promise<void> | null, timer: 0, blocked: false });
  const saveRef = useRef(save);
  useEffect(() => {
    saveRef.current = save;
  });

  const flush = useCallback(async (): Promise<boolean> => {
    const w = work.current;
    window.clearTimeout(w.timer);
    while (w.busy) await w.busy;
    if (w.blocked) return false;
    const doc = ed.saved;
    if (doc === w.stored) {
      setState({ status: "saved" });
      return true;
    }
    setState({ status: "saving" });
    let done = false;
    const job = (async () => {
      let result: SaveResult;
      try {
        result = await saveRef.current(w.revision, doc);
      } catch {
        result = { ok: false, message: "No connection. Your changes are still here, and we'll keep trying." };
      }
      if (result.ok) {
        w.revision = result.revision;
        w.stored = doc;
        done = true;
        setState({ status: ed.saved === doc ? "saved" : "waiting" });
      } else if (result.conflict) {
        w.blocked = true;
        setState({ status: "conflict", message: result.message });
      } else {
        setState({ status: "failed", message: result.message });
        w.timer = window.setTimeout(() => void flushRef.current(), RETRY);
      }
      w.busy = null;
    })();
    w.busy = job;
    await job;
    return done;
  }, [ed]);
  const flushRef = useRef(flush);

  useEffect(() => {
    const w = work.current;
    const save = flushRef.current;
    const stop = ed.onCommit(() => {
      if (w.blocked) return;
      window.clearTimeout(w.timer);
      setState((s) => (s.status === "saving" ? s : { status: "waiting" }));
      w.timer = window.setTimeout(() => void save(), WAIT);
    });
    const leaving = (e: BeforeUnloadEvent) => {
      if (ed.saved !== w.stored) e.preventDefault();
    };
    // Switching tab or app on a phone may be the last we hear: save now.
    const hidden = () => {
      if (document.visibilityState === "hidden" && ed.saved !== w.stored) void save();
    };
    window.addEventListener("beforeunload", leaving);
    document.addEventListener("visibilitychange", hidden);
    return () => {
      stop();
      window.removeEventListener("beforeunload", leaving);
      document.removeEventListener("visibilitychange", hidden);
      // Following a link inside the app.
      if (ed.saved !== w.stored) void save();
    };
  }, [ed]);

  /** For "keep mine as a copy": the server's version wins here, so stop warning about unsaved work. */
  const letGo = useCallback(() => {
    work.current.stored = ed.saved;
  }, [ed]);
  /** The revision last saved, for actions that must act on exactly that. */
  const revision = useCallback(() => work.current.revision, []);
  return { state, flush, letGo, revision };
}
