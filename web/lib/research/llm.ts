/**
 * LLM layer: Gemini primary (via @google/genai), Groq fallback (plain fetch, OpenAI-compatible).
 *
 * MODEL ROUTING (the efficiency story):
 *   - "fast"  tier: bulk per-transcript extraction (4 parallel calls, ~25k tokens in each).
 *                   Flash-Lite class model: cheapest, highest free-tier RPM/RPD.
 *   - "smart" tier: the single reconcile call (cross-document reasoning over a few thousand tokens
 *                   of already-extracted, already-verified facts). Flash/Pro-class model.
 *
 * DEFAULT MODEL IDS (checked against Google's pricing page, Nov 2026; "free of charge" rows):
 *   fast : gemini-3.1-flash-lite  -> fallback chain gemini-3.5-flash-lite, gemini-2.5-flash-lite
 *   smart: gemini-3.6-flash       -> fallback chain gemini-3.8-flash, gemini-3-flash-preview, gemini-2.5-flash
 *   (gemini-3.1-pro-preview is NOT on the free tier; 2.5-pro/2.5-flash are deprecated and re-route
 *   from 1 Dec 2026.) Override with VERA_MODEL_FAST / VERA_MODEL_SMART (comma-separated chain).
 *   If a model returns 404/not-found or its free quota is exhausted (429 after retries) we move to
 *   the next model in the chain, which also has its own separate free-tier quota bucket.
 *   Free-tier limits move often and are per-project; roughly 10-30 RPM and a few hundred to ~1500
 *   requests/day for Flash/Flash-Lite, ~1M TPM. A full report is 5 calls, so a free key can build
 *   dozens of reports per day. See https://ai.google.dev/gemini-api/docs/rate-limits.
 *
 * GROQ fallback (extraction only, on Gemini 429/5xx/outage): openai/gpt-oss-120b (verified available 2026-11-14)
 * (VERA_GROQ_MODEL to override). Groq's free tier is token-per-minute limited (single-digit-K TPM
 * on some models), so the Groq path uses small page-chunks (see extract.ts) and retries on 429.
 */
import { GoogleGenAI } from "@google/genai";
import { sleep } from "./util";

export type Tier = "fast" | "smart";

export interface Usage {
  calls: number;
  inputTokens: number;
  outputTokens: number;
  models: Set<string>;
}
export const newUsage = (): Usage => ({ calls: 0, inputTokens: 0, outputTokens: 0, models: new Set() });

// Free-tier daily quotas are PER MODEL (verified 2026-11-14: GenerateRequestsPerDayPerProjectPerModel-FreeTier = 20
// for gemini-3.6-flash). A chain of sibling models therefore multiplies daily capacity; a model that reports its
// per-day quota exhausted is skipped for the rest of the day instead of being retried.
const DEFAULT_CHAIN: Record<Tier, string[]> = {
  fast: ["gemini-3.1-flash-lite", "gemini-3.5-flash-lite", "gemini-flash-lite-latest"],
  smart: ["gemini-3.6-flash", "gemini-3.7-flash", "gemini-3.5-flash", "gemini-3.8-flash", "gemini-3-flash-preview", "gemini-flash-latest"],
};
const CALL_TIMEOUT_MS = 75_000; // a hung model is skipped, not waited on

/** model -> UTC day on which it reported its daily quota exhausted */
const exhausted = new Map<string, string>();
const today = () => new Date().toISOString().slice(0, 10);
const isExhausted = (m: string) => exhausted.get(m) === today();
const isDailyQuota = (e: unknown) => /PerDay|per day|RequestsPerDay/i.test(String((e as Error)?.message ?? e));

function chain(tier: Tier): string[] {
  const env = tier === "fast" ? process.env.VERA_MODEL_FAST : process.env.VERA_MODEL_SMART;
  const custom = env?.split(",").map((s) => s.trim()).filter(Boolean) ?? [];
  return [...custom, ...DEFAULT_CHAIN[tier].filter((m) => !custom.includes(m))];
}

export const hasGemini = () => !!process.env.GEMINI_API_KEY;
export const hasGroq = () => !!process.env.GROQ_API_KEY;

export const LLM_BUSY = "The research model is busy right now — try a cached company or retry shortly.";

export class LlmError extends Error {
  status?: number;
  constructor(message: string, status?: number) {
    super(message);
    this.status = status;
  }
}

let _ai: GoogleGenAI | null = null;
const ai = () => (_ai ??= new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY! }));

function statusOf(e: unknown): number | undefined {
  const any = e as { status?: number; code?: number; message?: string };
  if (typeof any?.status === "number") return any.status;
  if (typeof any?.code === "number") return any.code;
  const m = /"code"\s*:\s*(\d{3})|\b(429|404|500|502|503|504)\b/.exec(any?.message ?? "");
  return m ? Number(m[1] ?? m[2]) : undefined;
}

export function parseJson<T>(text: string): T {
  const t = text.trim().replace(/^```(?:json)?\s*/i, "").replace(/```\s*$/, "");
  try {
    return JSON.parse(t) as T;
  } catch {
    // salvage the outermost object if the model added chatter around it
    const a = t.indexOf("{");
    const b = t.lastIndexOf("}");
    if (a >= 0 && b > a) {
      try {
        return JSON.parse(t.slice(a, b + 1)) as T;
      } catch {}
    }
    console.error("[llm] invalid JSON from model:", t.slice(0, 200));
    throw new LlmError(LLM_BUSY);
  }
}

export interface JsonCall {
  tier: Tier;
  system: string;
  prompt: string;
  /** JSON Schema (Gemini structured output). Groq gets it described in the system prompt instead. */
  schema: Record<string, unknown>;
  maxOutputTokens?: number;
}

async function geminiOnce<T>(model: string, c: JsonCall, usage: Usage): Promise<T> {
  const res = await ai().models.generateContent({
    model,
    contents: c.prompt,
    config: {
      systemInstruction: c.system,
      responseMimeType: "application/json",
      responseJsonSchema: c.schema,
      maxOutputTokens: c.maxOutputTokens ?? 8192,
      temperature: 0.1,
      abortSignal: AbortSignal.timeout(CALL_TIMEOUT_MS),
    },
  });
  usage.calls++;
  usage.inputTokens += res.usageMetadata?.promptTokenCount ?? 0;
  usage.outputTokens += (res.usageMetadata?.candidatesTokenCount ?? 0) + (res.usageMetadata?.thoughtsTokenCount ?? 0);
  usage.models.add(model);
  return parseJson<T>(res.text ?? "");
}

/** Gemini with exponential backoff on 429/5xx and model-chain fallback. */
export async function geminiJson<T>(c: JsonCall, usage: Usage): Promise<T> {
  if (!hasGemini()) throw new LlmError("Research needs GEMINI_API_KEY — see .env.example");
  let lastErr: unknown;
  for (const model of chain(c.tier)) {
    if (isExhausted(model)) continue;
    for (let attempt = 0; attempt < 3; attempt++) {
      try {
        return await geminiOnce<T>(model, c, usage);
      } catch (e) {
        lastErr = e;
        const st = statusOf(e);
        if (st === 429 && isDailyQuota(e)) {
          exhausted.set(model, today()); // retrying a per-day quota is pointless: next model
          console.error(`[llm] ${model}: daily free-tier quota exhausted, falling back`);
          break;
        }
        if (st === 404 || st === 400 || st === 403) break; // wrong/unavailable model or bad key: next model
        if ((e as Error)?.name === "AbortError" || /abort|timed? ?out/i.test(String((e as Error)?.message))) break; // hung: next model
        if (attempt < 2) await sleep(Math.min(20_000, 2500 * 2 ** attempt) + Math.random() * 500);
      }
    }
  }
  // last resort for the reasoning step: Groq (different provider, separate quota). Extraction has its own
  // Groq fallback with smaller chunks (extract.ts), so it is not routed here.
  if (c.tier === "smart" && hasGroq()) {
    console.error("[llm] Gemini chain exhausted for", c.tier, "- trying Groq");
    return groqJson<T>(c, usage);
  }
  const st = statusOf(lastErr);
  console.error("[llm] Gemini call failed", st ?? "", lastErr);
  throw new LlmError(LLM_BUSY, st);
}

/** Groq (OpenAI-compatible) JSON-mode call. */
export async function groqJson<T>(c: JsonCall, usage: Usage): Promise<T> {
  if (!hasGroq()) throw new LlmError("GROQ_API_KEY not set");
  const model = process.env.VERA_GROQ_MODEL || "openai/gpt-oss-120b";
  let lastErr = "";
  for (let attempt = 0; attempt < 5; attempt++) {
    const r = await fetch("https://api.groq.com/openai/v1/chat/completions", {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${process.env.GROQ_API_KEY}` },
      body: JSON.stringify({
        model,
        temperature: 0.1,
        max_tokens: Math.min(c.maxOutputTokens ?? 4096, 8000),
        response_format: { type: "json_object" },
        messages: [
          {
            role: "system",
            content: `${c.system}\n\nReturn ONLY a JSON object matching this JSON Schema:\n${JSON.stringify(c.schema)}`,
          },
          { role: "user", content: c.prompt },
        ],
      }),
      signal: AbortSignal.timeout(90_000),
    }).catch((e) => e as Error);
    if (r instanceof Error) {
      lastErr = r.message;
    } else if (r.ok) {
      const j = (await r.json()) as {
        choices: { message: { content: string } }[];
        usage?: { prompt_tokens?: number; completion_tokens?: number };
      };
      usage.calls++;
      usage.inputTokens += j.usage?.prompt_tokens ?? 0;
      usage.outputTokens += j.usage?.completion_tokens ?? 0;
      usage.models.add(`groq:${model}`);
      try {
        return parseJson<T>(j.choices[0]?.message?.content ?? "");
      } catch (e) {
        lastErr = (e as Error).message;
      }
    } else {
      lastErr = `HTTP ${r.status} ${(await r.text()).slice(0, 200)}`;
      if (r.status !== 429 && r.status < 500) break;
      const ra = Number(r.headers.get("retry-after"));
      await sleep(Number.isFinite(ra) && ra > 0 ? Math.min(ra, 30) * 1000 : 3000 * 2 ** attempt);
      continue;
    }
    await sleep(2000 * (attempt + 1));
  }
  console.error("[llm] Groq call failed:", lastErr);
  throw new LlmError(LLM_BUSY);
}
