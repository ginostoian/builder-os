"use client";

import * as React from "react";
import { usePathname } from "next/navigation";
import { Moon, Sun } from "lucide-react";
import { isDark, THEME_BAR, THEME_KEY, type Theme } from "@/lib/theme";
import { cn } from "@/lib/utils";

const DEVICE_DARK = "(prefers-color-scheme: dark)";
const CHANGED = "bos:theme";

// Used when the browser blocks local storage: the switch still works until the page is reloaded.
let unsaved: Theme | null = null;

function saved(): string | null {
  try {
    return localStorage.getItem(THEME_KEY) ?? unsaved;
  } catch {
    return unsaved;
  }
}

const wantsDark = (pathname: string) => isDark(pathname, saved(), window.matchMedia(DEVICE_DARK).matches);

function apply(pathname: string) {
  const dark = wantsDark(pathname);
  document.documentElement.classList.toggle("dark", dark);
  document.querySelectorAll('meta[name="theme-color"]').forEach((m) => m.setAttribute("content", THEME_BAR[dark ? "dark" : "light"]));
}

/** Calls back when the switch is used (here or in another tab) or the device's setting changes. */
function subscribe(onChange: () => void) {
  const device = window.matchMedia(DEVICE_DARK);
  window.addEventListener(CHANGED, onChange);
  window.addEventListener("storage", onChange);
  device.addEventListener("change", onChange);
  return () => {
    window.removeEventListener(CHANGED, onChange);
    window.removeEventListener("storage", onChange);
    device.removeEventListener("change", onChange);
  };
}

/** Keeps <html> right after the first paint: moving between pages, other tabs, the device's setting. */
export function ThemeSync() {
  const pathname = usePathname();
  React.useLayoutEffect(() => {
    const update = () => apply(pathname);
    update();
    const stop = subscribe(update);
    // Next.js writes a fresh theme-color tag after moving to another page, with the light colour in it.
    const head = new MutationObserver(update);
    head.observe(document.head, { childList: true });
    return () => {
      stop();
      head.disconnect();
    };
  }, [pathname]);
  return null;
}

function choose(theme: Theme) {
  unsaved = theme;
  try {
    localStorage.setItem(THEME_KEY, theme);
  } catch {
    // Blocked storage: it lasts until the page is reloaded.
  }
  const change = () => window.dispatchEvent(new Event(CHANGED));
  const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  // A short cross-fade where the browser can do it.
  if (!still && document.startViewTransition) document.startViewTransition(change);
  else change();
}

/**
 * The dark mode switch. The knob's place comes from CSS (`dark:`), not React, so it's right from the first
 * paint. `touch` is the bigger target used on phones; `onDark` is for panels that are dark in both themes.
 */
export function ThemeSwitch({ touch = false, onDark = false, className }: { touch?: boolean; onDark?: boolean; className?: string }) {
  const pathname = usePathname();
  const dark = React.useSyncExternalStore(
    subscribe,
    () => wantsDark(pathname),
    () => false,
  );
  return (
    <button
      type="button"
      role="switch"
      aria-checked={dark}
      aria-label="Dark mode"
      title="Dark mode"
      onClick={() => choose(dark ? "light" : "dark")}
      className={cn("group flex flex-none items-center justify-center rounded-full", touch ? "size-11 w-[52px]" : "h-7 w-12", className)}
    >
      <span
        className={cn(
          "relative flex h-[26px] w-[46px] items-center justify-between rounded-full px-[7px] transition-colors duration-200",
          onDark ? "bg-white/10 text-white/60" : "bg-line text-subtle shadow-[inset_0_0_0_1px_var(--input)] group-hover:text-ink-2",
        )}
      >
        <Sun aria-hidden className="size-3" strokeWidth={2} />
        <Moon aria-hidden className="size-3" strokeWidth={2} />
        <span
          aria-hidden
          className="absolute top-[3px] left-[3px] flex size-5 items-center justify-center rounded-full bg-white text-night shadow-[0_1px_3px_rgb(0_0_0/0.25)] transition-transform duration-200 ease-out dark:translate-x-5 dark:bg-brand"
        >
          <Sun className="size-3 dark:hidden" strokeWidth={2.25} />
          <Moon className="hidden size-3 dark:block" strokeWidth={2.25} />
        </span>
      </span>
    </button>
  );
}

/** The switch with its name beside it, for menus and the app's sidebar. */
export function ThemeRow({ touch = false, onDark = false, className }: { touch?: boolean; onDark?: boolean; className?: string }) {
  return (
    <div className={cn("flex items-center justify-between gap-3", className)}>
      <span aria-hidden>Dark mode</span>
      <ThemeSwitch touch={touch} onDark={onDark} />
    </div>
  );
}
