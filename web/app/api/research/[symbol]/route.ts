import type { NextRequest } from "next/server";
import type { ResearchEvent, ResearchReport } from "@/lib/types";
import { readCachedReport, runResearch } from "@/lib/research/pipeline";
import { admit, admitLookup, clientIp, fixedOrigin, joinRun, refreshAllowed, trackRun, type Admission } from "@/lib/research/guard";
import { findSources, type SourceBundle } from "@/lib/research/sources";
import { PreLlmError } from "@/lib/research/util";

// NOTE: cacheComponents is on, so `runtime`/`dynamic` segment config is rejected; Node is the default runtime.
// A full run is ~5 LLM calls (extraction parallel, typically 30-60 s), so 120 s leaves ample headroom.
export const maxDuration = 120;

const SYMBOL_RE = /^[A-Z0-9&-]{1,20}$/;
const BAD_SYMBOL = "Invalid symbol. Use an NSE ticker such as TATAPOWER.";
const GENERIC_FAIL = "Research failed. Try a cached company like TATAPOWER, or retry shortly.";

/** Cache hit: in-memory / file via the pipeline, else the static file served from /data/research (Vercel). */
async function cached(symbol: string, origin: string | null): Promise<ResearchReport | null> {
  const local = readCachedReport(symbol);
  if (local) return { ...local, cost: { ...local.cost, cached: true } };
  if (!origin) return null;
  try {
    const r = await fetch(`${origin}/data/research/${encodeURIComponent(symbol)}.json`, {
      cache: "no-store",
      redirect: "error",
      signal: AbortSignal.timeout(8_000),
    });
    if (r.ok) {
      const j = (await r.json()) as ResearchReport;
      if (j?.ledger) return { ...j, cost: { ...j.cost, cached: true } };
    }
  } catch {}
  return null;
}

/** Full error goes to the server log; domain errors (authored by us / sanitised LlmError) reach the client. */
function fail(e: unknown): string {
  console.error("[research] run failed:", e);
  return (e as Error)?.message || GENERIC_FAIL;
}

const limited = (a: Extract<Admission, { ok: false }>) =>
  Response.json({ error: a.message, rateLimited: true }, { status: 429, headers: { "Retry-After": String(a.retryAfterSec) } });

export async function GET(request: NextRequest, ctx: { params: Promise<{ symbol: string }> }) {
  const { symbol: raw } = await ctx.params;
  let decoded: string;
  try {
    decoded = decodeURIComponent(raw);
  } catch {
    return Response.json({ error: BAD_SYMBOL }, { status: 400 });
  }
  const symbol = decoded.toUpperCase();
  const sp = request.nextUrl.searchParams;
  const stream = sp.get("stream") === "1";
  const refresh = sp.get("refresh") === "1" && refreshAllowed(request);

  if (!SYMBOL_RE.test(symbol)) {
    return Response.json({ error: BAD_SYMBOL }, { status: 400 });
  }
  const hit = refresh ? null : await cached(symbol, fixedOrigin(request));

  // Live path (cache miss): join an in-flight run for this symbol, else get admitted by the guards.
  let shared: Promise<ResearchReport> | undefined;
  let owner = false;
  let sink: ((e: ResearchEvent) => void) | null = null;
  const buffered: ResearchEvent[] = []; // events emitted before the SSE stream attaches
  if (!hit) {
    shared = joinRun(symbol);
    if (!shared) {
      const ip = clientIp(request);
      // Check the ticker BEFORE admitting a live run: unknown symbols / no transcripts → 404 without touching the quota.
      const capped = admitLookup(ip);
      if (capped && !capped.ok) return limited(capped);
      let bundle: SourceBundle;
      try {
        bundle = await findSources(symbol);
      } catch (e) {
        if (e instanceof PreLlmError) return Response.json({ error: e.message }, { status: e.status });
        return Response.json({ error: fail(e) }, { status: 502 });
      }
      shared = joinRun(symbol); // another request may have started this run while we looked
      if (!shared) {
        const a = admit(ip);
        if (!a.ok) return limited(a);
        owner = true;
        // nothing was spent if the run dies before the LLM stage (e.g. PDFs unreachable) → refund the allowance
        const run = runResearch(symbol, (e) => (sink ? sink(e) : buffered.push(e)), bundle);
        run.catch((e) => {
          if (e instanceof PreLlmError) a.refund();
        });
        shared = trackRun(symbol, run, a.release);
      }
    }
  }

  if (!stream) {
    if (hit) return Response.json(hit);
    try {
      return Response.json(await shared!);
    } catch (e) {
      return Response.json({ error: fail(e) }, { status: e instanceof PreLlmError ? e.status : 500 });
    }
  }

  const enc = new TextEncoder();
  const body = new ReadableStream({
    async start(controller) {
      const send = (e: ResearchEvent) => {
        try {
          controller.enqueue(enc.encode(`data: ${JSON.stringify(e)}\n\n`));
        } catch {} // client went away
      };
      try {
        if (hit) {
          send({ type: "stage", stage: "sources", message: "Loaded cached research", progress: 0.5 });
          send({ type: "stage", stage: "done", message: "Done (cached)", progress: 1 });
          send({ type: "result", report: hit });
        } else if (owner) {
          buffered.splice(0).forEach(send);
          sink = send;
          send({ type: "result", report: await shared! });
        } else {
          send({ type: "stage", stage: "reconciling", message: "Another request is already building this report…", progress: 0.72 });
          send({ type: "result", report: await shared! });
        }
      } catch (e) {
        send({ type: "error", message: fail(e) });
      } finally {
        try {
          controller.close();
        } catch {}
      }
    },
  });
  return new Response(body, {
    headers: {
      "Content-Type": "text/event-stream; charset=utf-8",
      "Cache-Control": "no-cache, no-transform",
      Connection: "keep-alive",
      "X-Accel-Buffering": "no",
    },
  });
}
