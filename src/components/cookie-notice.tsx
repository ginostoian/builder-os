"use client";

import * as React from "react";
import Link from "next/link";
import { cn } from "@/lib/utils";

const COOKIE = "bos_cookies";

/** A claw hammer knocking a nail into a cookie. It taps twice as it arrives, and once more on the way out. */
function HammerAndCookie({ leaving }: { leaving: boolean }) {
  return (
    <svg viewBox="4 -11 62 70" aria-hidden className="size-full overflow-visible">
      <g className={cn("cookie-nail", leaving && "cookie-nail-out")}>
        <rect x="22.8" y="18" width="2.6" height="16" fill="#8f8e89" />
        <rect x="19" y="16.6" width="10.2" height="2.8" rx="1.2" fill="#6f6e69" />
      </g>
      <path
        d="M24 26c2.4 0 4.6.5 6.6 1.4.2 3 2.3 4.9 5 4.7-.3 2.7 1.3 4.7 4 5.1.3 1.2.4 2.5.4 3.8 0 8.8-7.2 16-16 16S8 49.8 8 41s7.2-15 16-15Z"
        fill="#dd9a58"
        stroke="#a9642d"
        strokeWidth="1.6"
        strokeLinejoin="round"
      />
      <path d="M12 45.500c1.7 4.8 6.3 8.2 11.7 8.2" fill="none" stroke="#f0bd86" strokeWidth="1.8" strokeLinecap="round" />
      <g fill="#5a3019">
        <circle cx="16.5" cy="36.5" r="2.3" />
        <circle cx="26" cy="40" r="2.6" />
        <circle cx="17.5" cy="46" r="1.9" />
        <circle cx="32.5" cy="46.5" r="2.2" />
        <circle cx="25" cy="50.5" r="1.5" />
        <circle cx="32" cy="36.5" r="1.4" />
      </g>
      <g className={cn("cookie-hammer", leaving && "cookie-hammer-out")}>
        <rect x="26" y="6.4" width="37" height="5.2" rx="2.6" fill="var(--brand)" />
        <rect x="46" y="6" width="17.5" height="6" rx="3" fill="#2b2a27" className="dark:fill-[#c9c8c2]" />
        <path d="M20.5 8C20 1.5 26 -4 36.5 -3.5 31.5 -1 28.8 2 28.5 8Z" fill="#6f6e69" />
        <path d="M20.5 6.500h8v6h1.300a.9.9 0 0 1 .9.900v2.600a.9.9 0 0 1-.9.900H18.900a.9.9 0 0 1-.9-.9v-2.600a.9.9 0 0 1 .9-.9h1.600Z" fill="#8f8e89" />
      </g>
    </svg>
  );
}

/**
 * The cookie notice. Builder OS only sets strictly necessary cookies, so this tells people what they are
 * and remembers that it was seen (itself a necessary cookie, for 12 months). Not shown inside an embedded
 * enquiry form, where the company's own website handles its notice. It sits below pop-ups (z-40 and up), so it
 * never covers their buttons.
 */
export function CookieNotice() {
  const [show, setShow] = React.useState<"" | "here" | "leaving">("");
  React.useEffect(() => {
    const embedded = window.self !== window.top;
    const seen = document.cookie.split("; ").some((c) => c.startsWith(`${COOKIE}=`));
    if (embedded || seen) return;
    const t = window.setTimeout(() => setShow("here"), 600);
    return () => window.clearTimeout(t);
  }, []);
  if (!show) return null;
  const leaving = show === "leaving";
  const dismiss = () => {
    document.cookie = `${COOKIE}=seen; Max-Age=${60 * 60 * 24 * 365}; Path=/; SameSite=Lax${location.protocol === "https:" ? "; Secure" : ""}`;
    setShow("leaving");
    window.setTimeout(() => setShow(""), window.matchMedia("(prefers-reduced-motion: reduce)").matches ? 0 : 480);
  };
  return (
    <div className="pointer-events-none fixed inset-x-3 bottom-3 z-30 flex justify-center font-sans print:hidden">
      <div
        role="region"
        aria-label="Cookies"
        className={cn(
          "pointer-events-auto flex items-center gap-3 rounded-2xl bg-card p-2 text-ink shadow-pop transition-[opacity,translate] delay-200 duration-[260ms] animate-in fade-in-0 slide-in-from-bottom-3",
          leaving && "translate-y-3 opacity-0",
        )}
      >
        <span className="size-[52px] flex-none rounded-xl bg-brand-soft p-[3px]">
          <HammerAndCookie leaving={leaving} />
        </span>
        <p className="text-[12.5px] leading-[1.35] text-ink-2">
          <b className="block text-[13.5px] font-semibold tracking-[-0.01em] text-ink">Nuts and bolts only</b>
          Essential cookies.{" "}
          <Link href="/cookies" className="whitespace-nowrap underline underline-offset-2 hover:text-ink">
            See which
          </Link>
        </p>
        <button type="button" onClick={dismiss} disabled={leaving} className="ml-1 h-9 flex-none rounded-xl bg-ink px-3.5 text-[13px] font-semibold text-on-ink hover:bg-ink/90">
          Nailed it
        </button>
      </div>
    </div>
  );
}
