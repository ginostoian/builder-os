/**
 * Light and dark. The choice lives in this browser's local storage; until someone uses the switch, the site
 * follows the device's own setting. `dark` on <html> turns the dark palette on (src/app/globals.css).
 */
export const THEME_KEY = "bos_theme";
export type Theme = "light" | "dark";

/** The browser's own bar on phones, matching `--surface`. */
export const THEME_BAR: Record<Theme, string> = { light: "#FAFAF9", dark: "#171716" };

/**
 * Pages that always stay light: what a company's clients see (with the company's own branding), the forms
 * companies embed on their websites, and the brand guidelines. None of them has the switch.
 */
export const LIGHT_ONLY = /^\/(portal|q|book|enquire|estimate|catalogue|unsubscribe|design-guidelines)(\/|$)|^\/app\/quotes\/[^/]+\/preview(\/|$)/;

/** Whether a page shows dark, given the saved choice (if any) and the device's setting. */
export function isDark(pathname: string, saved: string | null, deviceDark: boolean): boolean {
  if (LIGHT_ONLY.test(pathname)) return false;
  return saved === "dark" || (saved !== "light" && deviceDark);
}

/** Runs in <head> before anything is painted, so a dark page never flashes white. Same rules as `isDark`. */
export const THEME_SCRIPT = `(function(){try{var s=null;try{s=localStorage.getItem("${THEME_KEY}")}catch(e){}var d=!${LIGHT_ONLY}.test(location.pathname)&&(s==="dark"||(s!=="light"&&matchMedia("(prefers-color-scheme: dark)").matches));document.documentElement.classList.toggle("dark",d)}catch(e){}})()`;
