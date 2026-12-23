/** Who the client is. It decides consumer rights (cancellation) and which rules apply when they pay late. */
export const CLIENT_KINDS = ["homeowner", "business"] as const;
export type ClientKind = (typeof CLIENT_KINDS)[number];
