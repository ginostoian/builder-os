/**
 * Whether QuickBooks is open to customers, fixed when the app is built (next.config.ts): the keys are set
 * and they aren't Intuit's test (sandbox) keys. Until then the website, help and guides say it's coming
 * soon. Safe to use anywhere, the browser included.
 */
export const QUICKBOOKS_LIVE = process.env.QUICKBOOKS_LIVE === "1";
