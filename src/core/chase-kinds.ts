/** Ways of chasing a client for money, as kept in the log. */
export const CHASE_KINDS = ["call", "message", "promise", "statement", "letter"] as const;
export type ChaseKind = (typeof CHASE_KINDS)[number];
export const CHASE_LABEL: Record<ChaseKind, string> = { call: "Phone call", message: "Text or email", promise: "Promised to pay", statement: "Statement sent", letter: "Letter before action" };
/** The ones people log by hand. Statements and letters log themselves. */
export const LOGGED_KINDS = ["call", "message", "promise"] as const;
