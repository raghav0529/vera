/**
 * Step 3 (cheap model, one call per transcript, parallel) + Step 4 (no-LLM quote verification).
 *
 * The model is handed the transcript TEXT (not the PDF): ~3x cheaper than PDF input, and it lets us
 * check every quote against the page text afterwards.
 */
import { chunkPages, renderPages, type Page } from "./pdf";
import { geminiJson, groqJson, hasGroq, type Usage } from "./llm";
import { makeVerifier } from "./verify";
import { cacheFile, readJson, writeJson } from "./util";

/** bump when prompt/schema change so stale extraction caches are ignored */
const EXTRACT_VERSION = "v1";

export interface RawPromise {
  topic: string;
  claim: string;
  target: string;
  horizon: string;
  quote: string;
  page: number;
}
export interface RawProgress {
  topic: string;
  statement: string; // what management says has happened
  refersTo: string; // which earlier commitment this updates
  quote: string;
  page: number;
}
export interface RawConcern {
  topic: string;
  concern: string;
  quote: string;
  page: number;
}
export interface RawBusiness {
  oneLiner: string;
  segments: { name: string; share: string; note: string }[];
  quote: string;
  page: number;
}
export interface Extraction {
  promises: RawPromise[];
  progress: RawProgress[];
  concerns: RawConcern[];
  business: RawBusiness | null;
  stats: { dropped: number; kept: number };
}

const str = { type: "string" };
const int = { type: "integer" };
const arr = (props: Record<string, unknown>) => ({
  type: "array",
  items: { type: "object", properties: props, required: Object.keys(props) },
});

export const EXTRACT_SCHEMA = {
  type: "object",
  properties: {
    promises: arr({ topic: str, claim: str, target: str, horizon: str, quote: str, page: int }),
    progress: arr({ topic: str, statement: str, refersTo: str, quote: str, page: int }),
    concerns: arr({ topic: str, concern: str, quote: str, page: int }),
    business: {
      type: "object",
      properties: {
        oneLiner: str,
        segments: arr({ name: str, share: str, note: str }),
        quote: str,
        page: int,
      },
      required: ["oneLiner", "segments", "quote", "page"],
    },
  },
  required: ["promises", "progress", "concerns", "business"],
};

const SYSTEM = `You extract structured facts from ONE earnings-call transcript of an Indian listed company.
Rules:
- Use ONLY the transcript text provided. No outside knowledge, no news, no assumptions.
- Every item needs a "quote": an EXACT, verbatim excerpt (10-40 words, copied character for character from the transcript, no paraphrase, no ellipses) and the "page" number from the nearest "=== PAGE n ===" marker above it.
- Prefer MANAGEMENT statements over analyst statements for promises and progress.
- If a field is unknown use an empty string. If a list has no support in the text, return an empty list.
- Be selective: quantified, material items only. Skip boilerplate and pleasantries.`;

function userPrompt(label: string, pages: Page[], wantBusiness: boolean): string {
  return `Transcript: ${label}

Extract:
1. "promises": forward-looking statements by management: guidance, targets, commitments, planned capex/capacity/launches, margin or growth expectations. At most 14, the most material and most quantified first. Fields: topic (short, e.g. "Revenue growth", "EBITDA margin", "Capex", "New capacity"), claim (plain words), target (the number/range if any, else ""), horizon (when it should happen, e.g. "FY27", "next 2 quarters", else ""), quote, page.
2. "progress": statements where management reports on delivery against EARLIER commitments or earlier guidance (e.g. "we said X last year, we have now achieved Y"). At most 10. Fields: topic, statement (what has happened, with the number), refersTo (the earlier commitment), quote, page.
3. "concerns": the sharpest risks, pushback or concerns raised by analysts or admitted by management (margin pressure, delays, competition, regulatory, demand). At most 5. Fields: topic, concern, quote, page.
4. "business": ${
    wantBusiness
      ? `what the company does in one sentence (oneLiner) and its segments with revenue share where stated (name, share like "62%" or "", note), plus a supporting quote and page. Use only what this transcript says.`
      : `not needed for this transcript: return {"oneLiner":"","segments":[],"quote":"","page":0}.`
  }

TRANSCRIPT TEXT:
${renderPages(pages)}`;
}

const asArr = <T>(x: unknown): T[] => (Array.isArray(x) ? (x as T[]) : []);
const s = (x: unknown) => (typeof x === "string" ? x.trim() : "");

function normalise(raw: Partial<Extraction> & Record<string, unknown>): Omit<Extraction, "stats"> {
  const biz = raw.business as RawBusiness | undefined;
  return {
    promises: asArr<RawPromise>(raw.promises),
    progress: asArr<RawProgress>(raw.progress),
    concerns: asArr<RawConcern>(raw.concerns),
    business: biz && s(biz.oneLiner) ? biz : null,
  };
}

/**
 * Anti-hallucination guard: drop every item whose quote cannot be found (>=80% token overlap) in
 * the transcript's real page text; fix page numbers to where the quote was actually found.
 */
export function verifyExtraction(ex: Omit<Extraction, "stats">, pages: Page[]): Extraction {
  const verify = makeVerifier(pages);
  let dropped = 0;
  let kept = 0;
  const keep = <T extends { quote: string; page: number }>(items: T[]): T[] =>
    items.flatMap((it) => {
      const r = verify(s(it.quote), it.page);
      if (!r.ok) {
        dropped++;
        return [];
      }
      kept++;
      return [{ ...it, quote: s(it.quote), page: r.page ?? it.page }];
    });
  let business = ex.business;
  if (business) {
    const r = verify(s(business.quote), business.page);
    business = { ...business, quote: r.ok ? s(business.quote) : "", page: r.ok ? (r.page ?? 0) : 0 };
    kept += r.ok ? 1 : 0;
    dropped += r.ok ? 0 : 1;
  }
  return { promises: keep(ex.promises), progress: keep(ex.progress), concerns: keep(ex.concerns), business, stats: { dropped, kept } };
}

const GEMINI_CHUNK_CHARS = 350_000; // ~90k tokens: a whole transcript fits in one call
const GROQ_CHUNK_CHARS = 14_000; // fits Groq free-tier TPM windows

function merge(parts: Omit<Extraction, "stats">[]): Omit<Extraction, "stats"> {
  return {
    promises: parts.flatMap((p) => p.promises),
    progress: parts.flatMap((p) => p.progress),
    concerns: parts.flatMap((p) => p.concerns),
    business: parts.map((p) => p.business).find(Boolean) ?? null,
  };
}

const MAX_CHUNKS = 3;

export async function extractTranscript(
  url: string,
  label: string,
  pages: Page[],
  wantBusiness: boolean,
  usage: Usage,
): Promise<Extraction> {
  const cf = cacheFile("ext", `${EXTRACT_VERSION}|${wantBusiness}|${url}`);
  const hit = readJson<Extraction>(cf);
  if (hit) return hit;

  const run = async (maxChars: number, call: typeof geminiJson) => {
    const all = chunkPages(pages, maxChars);
    if (all.length > MAX_CHUNKS) console.warn(`[extract] ${label}: ${all.length} chunks, using first ${MAX_CHUNKS}`);
    const chunks = all.slice(0, MAX_CHUNKS);
    const parts: Omit<Extraction, "stats">[] = [];
    for (const [i, ch] of chunks.entries()) {
      const raw = await call<Record<string, unknown>>(
        {
          tier: "fast",
          system: SYSTEM,
          prompt: userPrompt(chunks.length > 1 ? `${label} (part ${i + 1}/${chunks.length})` : label, ch, wantBusiness),
          schema: EXTRACT_SCHEMA,
          maxOutputTokens: 8192,
        },
        usage,
      );
      parts.push(normalise(raw));
    }
    return merge(parts);
  };

  let merged: Omit<Extraction, "stats">;
  try {
    merged = await run(GEMINI_CHUNK_CHARS, geminiJson);
  } catch (e) {
    if (!hasGroq()) throw e;
    merged = await run(GROQ_CHUNK_CHARS, groqJson); // cheap-extraction fallback on 429/5xx
  }
  const out = verifyExtraction(merged, pages);
  writeJson(cf, out);
  return out;
}
