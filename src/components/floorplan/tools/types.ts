import type { LucideIcon } from "lucide-react";
import type { Pt } from "@/core/floorplan/geometry";
import type { Shape } from "@/core/floorplan/shapes";
import type { PlanEditor } from "../editor";

export type ToolId = "select" | "wall" | "room" | "label" | "place" | "pan";

export type ToolPointer = {
  /** Where on the plan, in millimetres. */
  p: Pt;
  shift: boolean;
  /** Alt turns snapping off for a moment. */
  alt: boolean;
  touch: boolean;
};

/**
 * One drawing tool. Everything's optional: handle the events you need, show progress with `overlay`, and change
 * the plan with `ed.commit`. Return true from `key` when you've used the key.
 */
export type Tool = {
  down?: (e: ToolPointer) => void;
  /** Also called with no button held. */
  move?: (e: ToolPointer) => void;
  up?: (e: ToolPointer) => void;
  double?: (e: ToolPointer) => void;
  key?: (e: KeyboardEvent) => boolean;
  /** Forget anything half done. */
  cancel?: () => void;
  /** Whether there's something half done for Esc to cancel. */
  busy?: () => boolean;
  /** Drawn on top of the plan. */
  overlay?: () => Shape[];
  cursor?: () => string;
  /** A length being typed or dragged out, for the box in the hint bar. */
  length?: () => { value: string; placeholder: string; set: (text: string) => void; apply: () => void } | null;
};

export type ToolInfo = {
  id: ToolId;
  label: string;
  icon: LucideIcon;
  /** One key. */
  shortcut: string;
  hint: string;
  touchHint: string;
  make: (ed: PlanEditor) => Tool;
};
