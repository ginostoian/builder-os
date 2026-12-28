/**
 * Builder OS support going into a customer's company to set it up or find a problem. The customer allows it,
 * for a week at most, and can stop it at any moment. Support can look, and add or change what setting up
 * needs. It can never contact the company's clients, sign, take money, delete, or change plan, bank, logins
 * or connections: every action refuses support unless it's written to allow it (`getActionSession`).
 */
export const SUPPORT_DAYS = 7;
/** One visit. After this, go in again from the owner admin. */
export const SUPPORT_VISIT_HOURS = 4;
export const SUPPORT_NAME = "Builder OS support";
/** The members row support's work is recorded under, in each company. Never a Clerk user, never active. */
export const SUPPORT_USER_ID = "builderos_support";

export type SupportAccess = { id: string; requestedAt: Date | null; reason: string | null; grantedAt: Date | null; expiresAt: Date | null; endedAt: Date | null };
export type SupportState = "none" | "asked" | "open";

export function supportState(a: SupportAccess | null | undefined, now = new Date()): SupportState {
  if (!a || a.endedAt) return "none";
  if (!a.grantedAt) return "asked";
  return a.expiresAt && a.expiresAt > now ? "open" : "none";
}
