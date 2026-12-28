/** Connecting QuickBooks: the OAuth state (see oauth-state.ts) and where QuickBooks sends people back to. */
import "server-only";
import { oauthState } from "../oauth-state";

export const { start: startQuickBooksState, check: checkQuickBooksState } = oauthState("quickbooks");

export const quickBooksRedirectUri = (origin: string) => `${origin}/api/quickbooks/callback`;
