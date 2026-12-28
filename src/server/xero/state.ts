/** Connecting Xero: the OAuth state (see oauth-state.ts) and where Xero sends people back to. */
import "server-only";
import { oauthState } from "../oauth-state";

export const { start: startXeroState, check: checkXeroState } = oauthState("xero");

export const xeroRedirectUri = (origin: string) => `${origin}/api/xero/callback`;
