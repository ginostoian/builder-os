/** Bug reports and feature requests: people in the app write to us, we answer from the owner admin. */
import { z } from "zod";
import { TEXT } from "./limits";
import { multiLine, singleLine } from "./schemas";

export const FEEDBACK_KINDS = ["bug", "idea"] as const;
export type FeedbackKind = (typeof FEEDBACK_KINDS)[number];
export const FEEDBACK_KIND_LABEL: Record<FeedbackKind, string> = { bug: "Bug", idea: "Feature request" };

export const FEEDBACK_STATUSES = ["new", "looking", "planned", "building", "done", "declined"] as const;
export type FeedbackStatus = (typeof FEEDBACK_STATUSES)[number];
/** What the person who sent it sees. */
export function feedbackStatusLabel(kind: FeedbackKind, status: FeedbackStatus): string {
  if (status === "done") return kind === "bug" ? "Fixed" : "Done";
  if (status === "building") return kind === "bug" ? "Being fixed" : "Being built";
  return { new: "Sent", looking: "Being looked at", planned: "Planned", declined: kind === "bug" ? "Closed" : "Not planned" }[status];
}
export const FEEDBACK_TONE: Record<FeedbackStatus, "grey" | "amber" | "blue" | "green"> = { new: "grey", looking: "amber", planned: "blue", building: "blue", done: "green", declined: "grey" };
export const isOpen = (s: FeedbackStatus) => s !== "done" && s !== "declined";

export const MAX_FEEDBACK_FILES = 3;
/** `key` is our storage key. */
export type FeedbackFile = { key: string };

const page = z
  .string()
  .max(300)
  // A path in our app, without anything after ? or #.
  .transform((s) => s.split(/[?#]/)[0])
  .refine((s) => /^\/(app|m)(\/[\w./-]*)?$/.test(s));

export const feedbackInput = z.strictObject({
  kind: z.enum(FEEDBACK_KINDS),
  title: singleLine(TEXT.name),
  body: multiLine(TEXT.description).min(1),
  page: page.nullable().catch(null),
  /** Screen size and the like, from the browser. */
  screen: z.string().max(60).regex(/^[\w ×.]*$/).nullable().catch(null),
});
export const feedbackReply = multiLine(TEXT.description).min(1);

/** "Chrome 131 on Windows", from the browser's own description of itself. Good enough to find a bug by. */
export function browserName(ua: string | null): string | null {
  if (!ua) return null;
  const browser =
    /Edg\/(\d+)/.exec(ua)?.[1] ? `Edge ${/Edg\/(\d+)/.exec(ua)![1]}`
    : /SamsungBrowser\/(\d+)/.exec(ua) ? `Samsung Internet ${/SamsungBrowser\/(\d+)/.exec(ua)![1]}`
    : /(?:Firefox|FxiOS)\/(\d+)/.exec(ua) ? `Firefox ${/(?:Firefox|FxiOS)\/(\d+)/.exec(ua)![1]}`
    : /(?:Chrome|CriOS)\/(\d+)/.exec(ua) ? `Chrome ${/(?:Chrome|CriOS)\/(\d+)/.exec(ua)![1]}`
    : /Version\/([\d.]+).*Safari/.exec(ua) ? `Safari ${/Version\/([\d.]+)/.exec(ua)![1]}`
    : "Unknown browser";
  const os = /iPhone|iPad/.test(ua) ? "iPhone or iPad" : /Android/.test(ua) ? "Android" : /Windows/.test(ua) ? "Windows" : /Mac OS X/.test(ua) ? "Mac" : /Linux/.test(ua) ? "Linux" : null;
  return os ? `${browser} on ${os}` : browser;
}
