/**
 * Sending the newsletter through Resend Broadcasts. Our own list is the real one. Resend keeps a copy (email
 * and first name) in one segment, made to match before every send and once a day, and anyone who unsubscribes
 * on either side is taken off both. A newsletter is made at Resend as a draft first and its id kept, so
 * pressing send again after a failure finds that one instead of sending a second.
 *
 * Needs a full-access key, so it has its own (MARKETING_RESEND_API_KEY), and never runs on preview sites: they
 * have a different list, and would empty the real one.
 */
import "server-only";
import { cache } from "react";
import { fromWithName } from "@/core/email-template";
import { RESEND_FIELDS, matchList, newsStatus, renderNewsletter, type RemoteContact } from "@/core/newsletter";
import { withPlatform } from "@/db";
import { backToDraft, claimSend, getNewsletter, markSent, newsletterList, rememberBroadcast, stopEmailsFor, type NewsletterRow } from "@/db/newsletters";
import { LEGAL } from "@/lib/content/legal";

const SEGMENT = "Builder OS newsletter";
/** Resend allows 10 requests a second for everything we send, so leave plenty for customers' quotes. */
const GAP_MS = 180;

const setUp = () => {
  const from = process.env.MARKETING_EMAIL_FROM?.trim();
  const key = process.env.MARKETING_RESEND_API_KEY?.trim();
  return from && key && process.env.VERCEL_ENV !== "preview" ? { from, key } : null;
};
export const newsletterReady = () => setUp() !== null;

/** `status` 0: no answer, so it may or may not have happened. */
class ResendError extends Error {
  constructor(
    readonly status: number,
    readonly detail: string,
  ) {
    super(`Resend ${status || "didn't answer"}`);
  }
}
const pause = (ms: number) => new Promise((r) => setTimeout(r, ms));

async function resend<T>(method: "GET" | "POST" | "PATCH" | "DELETE", path: string, body?: object, timeout = 15_000): Promise<T> {
  const key = setUp()?.key;
  if (!key) throw new ResendError(401, "");
  for (let attempt = 0; ; attempt++) {
    let res: Response;
    try {
      res = await fetch(`https://api.resend.com${path}`, {
        method,
        headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
        body: body ? JSON.stringify(body) : undefined,
        cache: "no-store",
        signal: AbortSignal.timeout(timeout),
      });
    } catch {
      throw new ResendError(0, "");
    }
    if (res.status === 429 && attempt < 4) {
      await pause(1_000 * (attempt + 1));
      continue;
    }
    const data = (await res.json().catch(() => null)) as (T & { message?: unknown }) | null;
    if (!res.ok) throw new ResendError(res.status, typeof data?.message === "string" ? data.message : "");
    return data as T;
  }
}

type Page<T> = { data?: T[]; has_more?: boolean };
async function everyPage<T extends { id: string }>(path: string, maxPages = 1_000): Promise<T[]> {
  const out: T[] = [];
  for (let i = 0; i < maxPages; i++) {
    const last = out.at(-1);
    const page = await resend<Page<T>>("GET", `${path}${path.includes("?") ? "&" : "?"}limit=100${last ? `&after=${encodeURIComponent(last.id)}` : ""}`);
    out.push(...(page.data ?? []));
    if (!page.has_more || !page.data?.length) break;
    await pause(GAP_MS);
  }
  return out;
}

async function segmentId(): Promise<string> {
  const found = (await everyPage<{ id: string; name: string }>("/segments")).find((s) => s.name === SEGMENT);
  return found?.id ?? (await resend<{ id: string }>("POST", "/segments", { name: SEGMENT })).id;
}

const contact = (email: string) => `/contacts/${encodeURIComponent(email)}`;
const removeContact = (email: string) =>
  resend("DELETE", contact(email)).catch((e) => {
    if (!(e instanceof ResendError && e.status === 404)) throw e;
  });

export type SyncRun = { segment: string; done: boolean; left: number; count: number; unsubscribed: number };

/**
 * Make Resend's copy match our list, for up to `budget` ms. Done once a fresh look at their copy finds nothing
 * left to change, apart from people it wouldn't take when we tried.
 */
export async function syncList(budget: number): Promise<SyncRun | null> {
  if (!newsletterReady()) return null;
  const end = Date.now() + budget;
  const segment = await segmentId();
  const tried = new Set<string>();
  let unsubscribed = 0;
  for (;;) {
    const theirs = await everyPage<RemoteContact & { id: string }>(`/contacts?segment_id=${encodeURIComponent(segment)}`);
    const change = matchList(await withPlatform(newsletterList), theirs);
    if (change.unsubscribed.length) unsubscribed += await withPlatform((tx) => stopEmailsFor(tx, change.unsubscribed));
    const add = change.add.filter((a) => !tried.has(a.email));
    let left = add.length + change.remove.length;
    if (!left) return { segment, done: true, left, count: theirs.length, unsubscribed };
    for (const email of change.remove) {
      if (Date.now() > end) return { segment, done: false, left, count: theirs.length, unsubscribed };
      await removeContact(email);
      left--;
      await pause(GAP_MS);
    }
    for (const a of add) {
      if (Date.now() > end) return { segment, done: false, left, count: theirs.length, unsubscribed };
      tried.add(a.email);
      try {
        await resend("POST", "/contacts", { email: a.email, first_name: a.firstName ?? undefined, unsubscribed: false, segments: [{ id: segment }] });
      } catch (e) {
        // Refused: perhaps they're there already, outside this segment. The next look says how they stand.
        if (!(e instanceof ResendError) || ![400, 409, 422].includes(e.status)) throw e;
        await pause(GAP_MS);
        await resend("POST", `${contact(a.email)}/segments/${encodeURIComponent(segment)}`).catch((err) => {
          if (!(err instanceof ResendError) || ![400, 404, 409, 422].includes(err.status)) throw err;
          console.error("Resend wouldn't take someone on the newsletter list", err.status);
        });
      }
      left--;
      await pause(GAP_MS);
    }
  }
}

/** They unsubscribed with us, or asked to be deleted. If this fails, the daily match takes them off. */
export async function forgetContact(email: string): Promise<void> {
  if (!newsletterReady()) return;
  await removeContact(email).catch((e) => console.error("Couldn't take someone off Resend's list", e instanceof Error ? e.message : ""));
}

const explain = (e: unknown): string => {
  if (!(e instanceof ResendError)) throw e;
  if (e.status === 0 || e.status >= 500) return "Resend isn't answering. Wait a few minutes and try again.";
  if (/contacts? quota/i.test(e.detail)) return "Your list is bigger than your Resend marketing plan allows. Upgrade it in Resend, then send again.";
  if (/domain/i.test(e.detail)) return "Resend won't send from this address yet. Check the domain is verified in Resend.";
  if (e.status === 401 || e.status === 403) return "Resend refused our key. It needs to be a “Full access” key (MARKETING_RESEND_API_KEY).";
  if (e.status === 429) return "Resend is busy, or you've reached its limit. Try again in a few minutes.";
  return `Resend refused it (${e.status}). Nothing was sent.`;
};

type Broadcast = { status: string; scheduled_at: string | null };
const getBroadcast = (id: string) => resend<Broadcast>("GET", `/broadcasts/${encodeURIComponent(id)}`);
const asDate = (s: string | null) => {
  const d = s ? new Date(s) : null;
  return d && !Number.isNaN(d.getTime()) ? d : null;
};

export type SendResult = { ok: true; more?: undefined } | { ok: true; more: number } | { ok: false; message: string };

/** Send it now, or at `at`. `more`: still copying the list across, so call again. */
export async function sendNewsletter(id: string, revision: number, at: Date | null): Promise<SendResult> {
  const config = setUp();
  if (!config) return { ok: false, message: "Newsletters aren't set up yet." };
  let list: SyncRun;
  try {
    list = (await syncList(20_000))!;
  } catch (e) {
    return { ok: false, message: explain(e) };
  }
  if (!list.done) return { ok: true, more: list.left };
  if (!list.count) return { ok: false, message: "Nobody is on the list yet, so there's no one to send it to." };

  const n = await withPlatform((tx) => claimSend(tx, id, revision, new Date()));
  if (!n) return { ok: false, message: "It's changed since you opened it, or it's already being sent. Reload the page." };
  const finish = (scheduledFor: Date | null) => withPlatform((tx) => markSent(tx, id, { scheduledFor, recipients: list.count, now: new Date() }));
  let broadcast = n.broadcastId;
  try {
    const mail = renderNewsletter(n, RESEND_FIELDS);
    const content = {
      segment_id: list.segment,
      from: fromWithName(config.from, "Builder OS"),
      reply_to: LEGAL.supportEmail,
      subject: mail.subject,
      preview_text: mail.preview || undefined,
      html: mail.html,
      text: mail.text,
      name: mail.subject,
    };
    // An earlier try may have got further than we heard.
    const was = broadcast ? await getBroadcast(broadcast).catch((e) => (e instanceof ResendError && e.status === 404 ? null : Promise.reject(e))) : null;
    if (was && was.status !== "draft") {
      await finish(was.status === "scheduled" ? asDate(was.scheduled_at) : null);
      return { ok: true };
    }
    if (was) await resend("PATCH", `/broadcasts/${encodeURIComponent(broadcast!)}`, content);
    else {
      broadcast = (await resend<{ id: string }>("POST", "/broadcasts", content)).id;
      await withPlatform((tx) => rememberBroadcast(tx, id, broadcast!));
    }
  } catch (e) {
    // Nothing has gone: a draft at Resend is never sent by itself.
    await withPlatform((tx) => backToDraft(tx, id));
    return { ok: false, message: explain(e) };
  }
  try {
    await resend("POST", `/broadcasts/${encodeURIComponent(broadcast!)}/send`, at ? { scheduled_at: at.toISOString() } : {});
  } catch (e) {
    const now = await getBroadcast(broadcast!).catch(() => null);
    if (!now) return { ok: false, message: "Resend stopped answering, so we can't tell if it went. Wait five minutes, then reload this page and press “Check what happened”." };
    if (now.status === "draft") {
      await withPlatform((tx) => backToDraft(tx, id));
      return { ok: false, message: explain(e) };
    }
  }
  await finish(at);
  return { ok: true };
}

/** Handing it over takes seconds. After this long, whoever was sending it has gone. */
const STUCK_MS = 5 * 60_000;

/** One stuck on "sending": ask Resend whether it went. Never sends anything itself. */
export async function settleNewsletter(id: string, now = new Date()): Promise<{ ok: true } | { ok: false; message: string }> {
  const n = await withPlatform((tx) => getNewsletter(tx, id));
  if (n?.status !== "sending") return { ok: true };
  if (n.sendingAt && now.getTime() - n.sendingAt.getTime() < STUCK_MS) return { ok: false, message: "Give it five minutes first. It may still be going through." };
  try {
    const was = n.broadcastId ? await getBroadcast(n.broadcastId).catch((e) => (e instanceof ResendError && e.status === 404 ? null : Promise.reject(e))) : null;
    if (!was || was.status === "draft") await withPlatform((tx) => backToDraft(tx, id));
    else await withPlatform((tx) => markSent(tx, id, { scheduledFor: was.status === "scheduled" ? asDate(was.scheduled_at) : null, recipients: null, now }));
    return { ok: true };
  } catch (e) {
    return { ok: false, message: explain(e).replace(" Nothing was sent.", "") };
  }
}

/** Call off a scheduled one, which makes it a draft again. */
export async function cancelNewsletter(id: string): Promise<{ ok: true } | { ok: false; message: string }> {
  const n = await withPlatform((tx) => getNewsletter(tx, id));
  if (!n || n.status !== "scheduled" || !n.broadcastId) return { ok: false, message: "It isn't scheduled. Reload the page." };
  try {
    if ((await getBroadcast(n.broadcastId)).status === "scheduled" && newsStatus(n) === "scheduled")
      await resend("POST", `/broadcasts/${encodeURIComponent(n.broadcastId)}/cancel`);
    if ((await getBroadcast(n.broadcastId)).status !== "draft") return { ok: false, message: "It's too late: it has already started going out." };
  } catch (e) {
    return { ok: false, message: explain(e).replace(" Nothing was sent.", " It's still scheduled.") };
  }
  await withPlatform((tx) => backToDraft(tx, id));
  return { ok: true };
}

/** A deleted draft that got as far as Resend: tidy up there too. */
export async function dropBroadcast(n: NewsletterRow): Promise<void> {
  if (!n.broadcastId || !newsletterReady()) return;
  await resend("DELETE", `/broadcasts/${encodeURIComponent(n.broadcastId)}`).catch(() => {});
}

export type NewsletterResults = { status: string; delivered: number; bounced: number; unsubscribed: number; complained: number };

/** How a sent one did, straight from Resend. Null if it can't say. */
export async function newsletterResults(n: NewsletterRow): Promise<NewsletterResults | null> {
  if (!n.broadcastId || !newsletterReady()) return null;
  const path = `/broadcasts/${encodeURIComponent(n.broadcastId)}`;
  try {
    const { status } = await getBroadcast(n.broadcastId);
    const count = async (type: string) => (await everyPage<{ id: string }>(`${path}/recipients?type=${type}`, 100)).length;
    // One after another, to stay well under the limit customers' quotes share.
    const delivered = await count("delivered");
    const bounced = await count("bounced");
    const unsubscribed = await count("unsubscribed");
    return { status, delivered, bounced, unsubscribed, complained: await count("complained") };
  } catch (e) {
    console.error("No newsletter results", e instanceof Error ? e.message : "");
    return null;
  }
}

export type SetupState = {
  from: string | null;
  key: boolean;
  preview: boolean;
  /** Marketing on the same domain as quotes still shares its reputation. */
  sameAsQuotes: boolean;
  /** What Resend says about the address's domain. */
  domain: "verified" | "waiting" | "missing" | "key_refused" | "unknown";
};
const domainOf = (from: string) => (from.match(/<([^>]+)>/)?.[1] ?? from).split("@")[1]?.trim().toLowerCase() ?? "";

export const newsletterSetup = cache(async (): Promise<SetupState> => {
  const from = process.env.MARKETING_EMAIL_FROM?.trim() || null;
  const state: SetupState = {
    from,
    key: Boolean(process.env.MARKETING_RESEND_API_KEY?.trim()),
    preview: process.env.VERCEL_ENV === "preview",
    sameAsQuotes: Boolean(from && domainOf(from) === domainOf(process.env.EMAIL_FROM ?? "")),
    domain: "unknown",
  };
  if (!from || !newsletterReady()) return state;
  try {
    const { data = [] } = await resend<Page<{ name: string; status: string }>>("GET", "/domains?limit=100", undefined, 5_000);
    const mine = data.find((d) => d.name.toLowerCase() === domainOf(from));
    state.domain = !mine ? "missing" : mine.status === "verified" ? "verified" : "waiting";
  } catch (e) {
    if (e instanceof ResendError && (e.status === 401 || e.status === 403)) state.domain = "key_refused";
  }
  return state;
});
