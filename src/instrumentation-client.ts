/**
 * Browser start-up: error monitoring (Sentry, when NEXT_PUBLIC_SENTRY_DSN is set). Errors only, no session
 * replay, no cookies; see src/lib/monitoring.ts for what's scrubbed.
 *
 * It's a quarter of the code on a simple page, so it loads once the page has. Anything that goes wrong
 * before then is kept and reported when it arrives.
 */
import { dataCollection, ignoreErrors, scrubEvent, scrubTransaction, sentryEnvironment } from "@/lib/monitoring";

const dsn = process.env.NEXT_PUBLIC_SENTRY_DSN;
let sentry: typeof import("@sentry/nextjs") | null = null;

if (dsn) {
  const early: unknown[] = [];
  const keep = (e: ErrorEvent | PromiseRejectionEvent) => {
    if (early.length < 10) early.push("reason" in e ? e.reason : (e.error ?? e.message));
  };
  window.addEventListener("error", keep);
  window.addEventListener("unhandledrejection", keep);
  const load = async () => {
    try {
      const s = await import("@sentry/nextjs");
      s.init({
        dsn,
        environment: sentryEnvironment(),
        dataCollection: { ...dataCollection, httpBodies: [] },
        tracesSampleRate: 0.02,
        ignoreErrors,
        beforeSend: scrubEvent,
        beforeSendTransaction: scrubTransaction,
      });
      window.removeEventListener("error", keep);
      window.removeEventListener("unhandledrejection", keep);
      for (const e of early) s.captureException(e);
      sentry = s;
    } catch {
      // Blocked or offline: the page works the same without it.
    }
  };
  // Safari has no requestIdleCallback.
  const soon = () => ("requestIdleCallback" in window ? window.requestIdleCallback(() => void load(), { timeout: 3_000 }) : setTimeout(() => void load(), 1_000));
  if (document.readyState === "complete") soon();
  else window.addEventListener("load", soon, { once: true });
}

export const onRouterTransitionStart = (href: string, type: string) => sentry?.captureRouterTransitionStart(href, type);
