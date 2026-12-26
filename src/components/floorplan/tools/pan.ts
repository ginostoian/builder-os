import { Hand } from "lucide-react";
import type { ToolInfo } from "./types";

/** The canvas does the moving itself: this tool, the space bar, the middle button and two fingers all share it. */
export const panTool: ToolInfo = { id: "pan", label: "Move view", icon: Hand, shortcut: "h", hint: "Drag to move around. Scroll or pinch to zoom.", touchHint: "Drag to move around. Pinch to zoom.", make: () => ({ cursor: () => "grab" }) };
