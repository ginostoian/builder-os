/**
 * One small client for AI models that read text (and pictures). It speaks the "chat completions" format that
 * nearly every provider offers, so changing model or provider is a change of settings, not of code:
 *
 *   AI_API_KEY       turns it on
 *   AI_BASE_URL      the provider (default: Groq)
 *   AI_MODEL         one or more models, comma-separated, tried in order when one is busy or over its limit
 *   AI_VISION_MODEL  a model that can read pictures, for photos and scans (optional)
 *
 * Receipts have their own reader (receipt-reader.ts), which uses Claude.
 */
import "server-only";
import type { z } from "zod";

const DEFAULT_URL = "https://api.groq.com/openai/v1";
const DEFAULT_MODELS = "openai/gpt-oss-120b,openai/gpt-oss-20b";

type Env = Record<string, string | undefined>;
export function aiConfig(env: Env = process.env) {
  const key = env.AI_API_KEY?.trim();
  if (!key) return null;
  const list = (s: string) => s.split(",").map((m) => m.trim()).filter(Boolean);
  return { key, url: (env.AI_BASE_URL?.trim() || DEFAULT_URL).replace(/\/+$/, ""), models: list(env.AI_MODEL?.trim() || DEFAULT_MODELS), vision: list(env.AI_VISION_MODEL ?? "") };
}
export const aiConfigured = () => aiConfig() !== null;
export const aiReadsPictures = () => Boolean(aiConfig()?.vision.length);

/** The first JSON object in a reply. Models sometimes wrap it in a code block or a sentence. */
export function firstJson(text: string): unknown {
  for (let at = text.indexOf("{"); at >= 0; at = text.indexOf("{", at + 1)) {
    let depth = 0;
    let quoted = false;
    for (let i = at; i < text.length; i++) {
      const c = text[i];
      if (quoted) {
        if (c === "\\") i++;
        else if (c === '"') quoted = false;
      } else if (c === '"') quoted = true;
      else if (c === "{") depth++;
      else if (c === "}" && --depth === 0) {
        try {
          return JSON.parse(text.slice(at, i + 1));
        } catch {
          break;
        }
      }
    }
  }
  return undefined;
}

type Ask = { system: string; text: string; images?: string[]; maxTokens?: number; /** Give up after this moment (ms since 1970). */ deadline: number };

const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));

/** Ask, trying each model in turn and waiting out short limits. Null if nobody answered in time. Never throws. */
export async function askAi(o: Ask): Promise<string | null> {
  const c = aiConfig();
  const models = o.images?.length ? c?.vision : c?.models;
  if (!c || !models?.length) return null;
  const content = o.images?.length ? [{ type: "text", text: o.text }, ...o.images.map((url) => ({ type: "image_url", image_url: { url } }))] : o.text;
  for (let round = 0; round < 3; round++) {
    let pause = 2_000;
    for (const model of models) {
      const left = o.deadline - Date.now();
      if (left < 1_000) return null;
      try {
        const res = await fetch(`${c.url}/chat/completions`, {
          method: "POST",
          headers: { Authorization: `Bearer ${c.key}`, "Content-Type": "application/json" },
          body: JSON.stringify({
            model,
            messages: [
              { role: "system", content: o.system },
              { role: "user", content },
            ],
            temperature: 0,
            max_tokens: o.maxTokens ?? 3_000,
            // These think before they answer; a little is plenty here, and it counts towards the limits.
            ...(model.includes("gpt-oss") ? { reasoning_effort: "low" } : {}),
          }),
          signal: AbortSignal.timeout(Math.min(left, 45_000)),
        });
        if (res.ok) {
          const body = (await res.json()) as { choices?: { message?: { content?: unknown } }[] };
          const text = body.choices?.[0]?.message?.content;
          if (typeof text === "string" && text.trim()) return text;
          continue;
        }
        // The status only: a provider's error can repeat what we sent.
        console.error("AI request refused", model, res.status);
        if (res.status === 401 || res.status === 403) return null;
        if (res.status === 429) pause = Math.max(pause, Math.min(30_000, (Number(res.headers.get("retry-after")) || 2) * 1_000));
      } catch (error) {
        console.error("AI request failed", model, error instanceof Error ? error.name : "unknown");
      }
    }
    if (Date.now() + pause >= o.deadline) return null;
    await wait(pause);
  }
  return null;
}

/** Ask for JSON of a given shape. */
export async function askAiFor<T>(schema: z.ZodType<T>, o: Ask): Promise<T | null> {
  const text = await askAi(o);
  if (!text) return null;
  const parsed = schema.safeParse(firstJson(text));
  return parsed.success ? parsed.data : null;
}
