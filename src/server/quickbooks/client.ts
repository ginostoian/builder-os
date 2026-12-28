/**
 * Talking to QuickBooks Online: OAuth (connect, refresh, disconnect) and a small API client for one
 * company. Access tokens last an hour. Refresh tokens change about once a day and stop working after about
 * 100 days without use, so tokens are refreshed under a row lock and the newest is always kept.
 */
import "server-only";
import { explainQboError, qboFaults, QBO_API, QBO_AUTHORIZE_URL, QBO_MINOR_VERSION, QBO_REVOKE_URL, QBO_SANDBOX_API, QBO_SCOPE, QBO_TOKEN_URL } from "@/core/quickbooks";
import { TOKEN_REFRESH_MARGIN_MS } from "@/core/xero";
import { withTenant } from "@/db";
import { lockQboConnection, markQboReconnect, saveQboTokens } from "@/db/quickbooks";
import { appSignature } from "../rate-limit";
import { tokenBox } from "../token-box";

const TIMEOUT_MS = 20_000;
export const { seal: sealToken, open: openToken } = tokenBox("QUICKBOOKS_TOKEN_KEY", "quickbooks-tokens");

/** How we recognise a QuickBooks company without storing its id: a keyed fingerprint. The id itself is stored encrypted. */
export const realmKey = (realmId: string) => appSignature(`quickbooks-realm\n${realmId}`);

const sandbox = () => process.env.QUICKBOOKS_ENVIRONMENT?.trim().toLowerCase() === "sandbox";
export const quickBooksConfigured = () => Boolean(process.env.QUICKBOOKS_CLIENT_ID?.trim() && process.env.QUICKBOOKS_CLIENT_SECRET?.trim());

export class QboApiError extends Error {
  constructor(
    readonly status: number,
    readonly body: unknown,
    readonly retryAfterSeconds?: number,
  ) {
    super(explainQboError(status, body).message);
  }
}

export function authorizeUrl(redirectUri: string, state: string) {
  const url = new URL(QBO_AUTHORIZE_URL);
  url.search = new URLSearchParams({
    client_id: process.env.QUICKBOOKS_CLIENT_ID!.trim(),
    response_type: "code",
    scope: QBO_SCOPE,
    redirect_uri: redirectUri,
    state,
  }).toString();
  return url.toString();
}

const basicAuth = () => `Basic ${Buffer.from(`${process.env.QUICKBOOKS_CLIENT_ID!.trim()}:${process.env.QUICKBOOKS_CLIENT_SECRET!.trim()}`).toString("base64")}`;

export type TokenSet = {
  access_token: string;
  refresh_token: string;
  expires_in: number;
};

async function tokenRequest(params: Record<string, string>): Promise<TokenSet> {
  const res = await fetch(QBO_TOKEN_URL, {
    method: "POST",
    headers: {
      Authorization: basicAuth(),
      "Content-Type": "application/x-www-form-urlencoded",
      Accept: "application/json",
    },
    body: new URLSearchParams(params),
    signal: AbortSignal.timeout(TIMEOUT_MS),
  });
  const body = await res.json().catch(() => null);
  if (!res.ok || !body?.access_token || !body?.refresh_token) throw new QboApiError(res.ok ? 502 : res.status, body);
  return body as TokenSet;
}

export const exchangeCode = (code: string, redirectUri: string) =>
  tokenRequest({
    grant_type: "authorization_code",
    code,
    redirect_uri: redirectUri,
  });

/** End the connection at QuickBooks. Best effort: one that's already gone is fine. */
export async function revokeToken(refreshToken: string) {
  await fetch(QBO_REVOKE_URL, {
    method: "POST",
    headers: {
      Authorization: basicAuth(),
      "Content-Type": "application/json",
      Accept: "application/json",
    },
    body: JSON.stringify({ token: refreshToken }),
    signal: AbortSignal.timeout(TIMEOUT_MS),
  }).catch(() => undefined);
}

export const sealTokens = (t: TokenSet, now = Date.now()) => ({
  accessToken: sealToken(t.access_token),
  refreshToken: sealToken(t.refresh_token),
  accessExpiresAt: new Date(now + t.expires_in * 1000),
});

/**
 * A usable access token for the company, refreshed if it's about to expire. Throws QboApiError (401) when
 * there's no working connection; the connection is then marked as needing to be connected again.
 */
async function accessToken(orgId: string, force = false): Promise<{ token: string; realmId: string }> {
  const result = await withTenant(orgId, async (tx) => {
    const c = await lockQboConnection(tx, orgId);
    if (!c || c.status === "reconnect") return { status: 401 };
    const realmId = openToken(c.realmSealed);
    if (!realmId) {
      await markQboReconnect(tx, orgId, "QuickBooks needs you to connect again (the saved sign-in couldn't be read).");
      return { status: 401 };
    }
    const current = openToken(c.accessToken);
    if (current && !force && c.accessExpiresAt.getTime() - Date.now() > TOKEN_REFRESH_MARGIN_MS) return { token: current, realmId };
    const refresh = openToken(c.refreshToken);
    if (!refresh) {
      await markQboReconnect(tx, orgId, "QuickBooks needs you to connect again (the saved sign-in couldn't be read).");
      return { status: 401 };
    }
    try {
      const fresh = await tokenRequest({
        grant_type: "refresh_token",
        refresh_token: refresh,
      });
      // Nothing after this may throw: the new refresh token must be saved, or the connection is lost.
      await saveQboTokens(tx, orgId, sealTokens(fresh));
      return { token: fresh.access_token, realmId };
    } catch (error) {
      const problem = error instanceof QboApiError ? explainQboError(error.status, error.body) : null;
      if (!problem?.reconnect) return { status: 503 };
      await markQboReconnect(tx, orgId, problem.message);
      return { status: 401 };
    }
  });
  if ("token" in result && result.token) return { token: result.token, realmId: result.realmId };
  throw new QboApiError(result.status ?? 401, null);
}

/** Refresh a connection that's gone a week without use, so a quiet spell never disconnects anyone. */
export async function keepAlive(orgId: string, lastExpiry: Date) {
  if (Date.now() - lastExpiry.getTime() > 7 * 86_400_000) await accessToken(orgId, true);
}

export type QboRequest = { query?: Record<string, string>; body?: unknown };

/** One call to a QuickBooks company with a token we already hold. */
export async function callQuickBooks<T>(token: string, realmId: string, method: "GET" | "POST", path: string, opts: QboRequest = {}): Promise<T> {
  const url = new URL(`${sandbox() ? QBO_SANDBOX_API : QBO_API}/v3/company/${encodeURIComponent(realmId)}${path}`);
  url.searchParams.set("minorversion", QBO_MINOR_VERSION);
  for (const [k, v] of Object.entries(opts.query ?? {})) url.searchParams.set(k, v);
  const res = await fetch(url, {
    method,
    headers: {
      Authorization: `Bearer ${token}`,
      Accept: "application/json",
      ...(opts.body !== undefined ? { "Content-Type": "application/json" } : {}),
    },
    body: opts.body !== undefined ? JSON.stringify(opts.body) : undefined,
    signal: AbortSignal.timeout(TIMEOUT_MS),
  });
  const text = await res.text();
  let body: unknown = text;
  try {
    body = text ? JSON.parse(text) : {};
  } catch {
    // Not JSON (an error page); keep the text.
  }
  // A fault can come back with a 200, even inside query results. Read as "nothing found", it could make a duplicate.
  const b = body as { Fault?: unknown; QueryResponse?: { Fault?: unknown } } | null;
  const fault = Boolean(b?.Fault ?? b?.QueryResponse?.Fault);
  if (!res.ok || fault) {
    // Intuit's support asks for this reference. Error codes only: no names or amounts.
    console.warn("QuickBooks refused a call", { intuit_tid: res.headers.get("intuit_tid"), status: res.status, codes: qboFaults(body).map((f) => f.code) });
    const retryAfter = Number(res.headers.get("retry-after"));
    throw new QboApiError(res.ok ? 400 : res.status, body, Number.isFinite(retryAfter) && retryAfter > 0 ? retryAfter : undefined);
  }
  return body as T;
}

/** One company's QuickBooks. */
export class QboClient {
  constructor(readonly orgId: string) {}

  async request<T = Record<string, unknown>>(method: "GET" | "POST", path: string, opts: QboRequest = {}, retried = false): Promise<T> {
    const { token, realmId } = await accessToken(this.orgId, retried);
    try {
      return await callQuickBooks<T>(token, realmId, method, path, opts);
    } catch (error) {
      if (!(error instanceof QboApiError) || error.status !== 401) throw error;
      if (!retried) return this.request<T>(method, path, opts, true);
      await withTenant(this.orgId, (tx) => markQboReconnect(tx, this.orgId, error.message));
      throw error;
    }
  }

  /** Records matching a QuickBooks query ("select * from Customer where ..."). */
  async query<T>(entity: string, rest = ""): Promise<T[]> {
    const r = await this.request<{ QueryResponse?: Record<string, T[]> }>("GET", "/query", { query: { query: `select * from ${entity}${rest ? ` ${rest}` : ""}` } });
    return r.QueryResponse?.[entity] ?? [];
  }
}
