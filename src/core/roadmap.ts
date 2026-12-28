/** The public roadmap, and the "What's new" list its finished items become. Written in the owner admin. */
import { z } from "zod";
import type { FeedbackStatus } from "./feedback";
import { TEXT } from "./limits";
import { isoDate, multiLine, singleLine } from "./schemas";

export const ROADMAP_STATUSES = ["considering", "planned", "building", "done"] as const;
export type RoadmapStatus = (typeof ROADMAP_STATUSES)[number];
export const ROADMAP_LABEL: Record<RoadmapStatus, string> = { considering: "Thinking about it", planned: "Planned", building: "Building now", done: "Done" };
export const ROADMAP_NOTE: Record<Exclude<RoadmapStatus, "done">, string> = {
  building: "We're working on these.",
  planned: "Next in line.",
  considering: "Your votes help us decide.",
};
/** The order the roadmap shows them in. */
export const ROADMAP_COLUMNS = ["building", "planned", "considering"] as const satisfies readonly RoadmapStatus[];

/** What a linked request becomes when its roadmap item moves. */
export const FEEDBACK_STATUS_FOR: Record<RoadmapStatus, FeedbackStatus> = { considering: "looking", planned: "planned", building: "building", done: "done" };

export const ROADMAP_AREAS = ["Quotes", "Clients", "Projects", "Site app", "Payments", "Costs", "Team", "Catalogue", "Connections", "Everything else"] as const;

export const roadmapInput = z
  .strictObject({
    title: singleLine(TEXT.name),
    summary: multiLine(TEXT.description),
    area: z.enum(ROADMAP_AREAS),
    status: z.enum(ROADMAP_STATUSES),
    published: z.boolean(),
    /** Shown under "What's new" once it's done. Defaults to the day it's marked done. */
    shippedOn: isoDate.nullable(),
    /** A page that shows how to use it, such as /help/floor-plans. */
    link: z
      .string()
      .trim()
      .max(200)
      .regex(/^\/[\w/#-]*$/, "Use a page on this site, such as /help/floor-plans")
      .nullable(),
  })
  .refine((v) => v.status !== "done" || v.shippedOn, { path: ["shippedOn"], message: "Say when it was finished" });
export type RoadmapInput = z.infer<typeof roadmapInput>;
