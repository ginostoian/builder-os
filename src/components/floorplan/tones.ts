import type { Tone } from "@/core/floorplan/shapes";

/** What each tone looks like. The values are in globals.css, for light and dark. */
export const TONE_VAR: Record<Tone, string> = {
  wall: "--plan-wall",
  new: "--plan-new",
  remove: "--plan-remove",
  danger: "--danger",
  line: "--plan-line",
  soft: "--plan-soft",
  fill: "--plan-fill",
  paper: "--plan-paper",
  room: "--plan-room",
  text: "--plan-text",
  muted: "--plan-muted",
  accent: "--brand",
};
