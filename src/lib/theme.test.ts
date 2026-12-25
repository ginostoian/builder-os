import { afterEach, describe, expect, it, vi } from "vitest";
import { isDark, THEME_SCRIPT } from "./theme";

/** Runs the <head> script against a stand-in browser and says whether it turned dark on. */
function runScript(pathname: string, saved: string | null, deviceDark: boolean) {
  let dark = false;
  vi.stubGlobal("localStorage", { getItem: () => saved });
  vi.stubGlobal("location", { pathname });
  vi.stubGlobal("matchMedia", () => ({ matches: deviceDark }));
  vi.stubGlobal("document", { documentElement: { classList: { toggle: (_: string, on: boolean) => (dark = on) } } });
  new Function(THEME_SCRIPT)();
  return dark;
}

afterEach(() => vi.unstubAllGlobals());

describe("theme", () => {
  it("follows the device until someone chooses", () => {
    expect(isDark("/", null, true)).toBe(true);
    expect(isDark("/", null, false)).toBe(false);
    expect(isDark("/app", "light", true)).toBe(false);
    expect(isDark("/app", "dark", false)).toBe(true);
  });

  it("keeps client-facing pages light", () => {
    for (const p of ["/portal", "/portal/abc/quotes/1", "/q/acme/1", "/book/t", "/enquire/t", "/estimate/t", "/unsubscribe/t", "/app/quotes/1/preview"]) expect(isDark(p, "dark", true)).toBe(false);
    for (const p of ["/pricing", "/app/quotes/1", "/m", "/admin", "/blog/portal", "/quotes"]) expect(isDark(p, "dark", false)).toBe(true);
  });

  it("applies the same rules before the page paints", () => {
    for (const p of ["/", "/app/quotes/1", "/app/quotes/1/preview", "/portal/abc", "/quotes"])
      for (const saved of [null, "light", "dark"]) for (const device of [true, false]) expect(runScript(p, saved, device)).toBe(isDark(p, saved, device));
  });
});
