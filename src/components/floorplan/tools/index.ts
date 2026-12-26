/** Every tool. To add one: write its file, add its id to `ToolId`, and list it here. */
import { labelTool } from "./label";
import { panTool } from "./pan";
import { placeTool } from "./place";
import { roomTool } from "./room";
import { selectTool } from "./select";
import type { ToolId, ToolInfo } from "./types";
import { wallTool } from "./wall";

export const TOOLS: Record<ToolId, ToolInfo> = { select: selectTool, wall: wallTool, room: roomTool, label: labelTool, place: placeTool, pan: panTool };
/** The ones with a button, in order. */
export const TOOLBAR: ToolInfo[] = [selectTool, wallTool, roomTool, labelTool, panTool];
