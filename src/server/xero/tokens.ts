/** Xero tokens, encrypted (see token-box.ts). The key is XERO_TOKEN_KEY, or one derived from the app secret. */
import "server-only";
import { tokenBox } from "../token-box";

export const { seal: sealToken, open: openToken } = tokenBox("XERO_TOKEN_KEY", "xero-tokens");
