/**
 * Abuse guards for LIVE research runs (each costs ~5 LLM calls on a shared free-tier key).
 * All state is per server instance (serverless-friendly best effort): per-IP hourly bucket,
 * global concurrency cap, daily budget, and in-flight de-dupe by symbol.
 */
import { createHash, timingSafeEqual } from "node:crypto";
import type { NextRequest } from "next/server";
import type { ResearchReport } from "../types";

const IP_MAX_RUNS = 3;
const IP_WINDOW_MS = 60 * 60 * 1000;
const MAX_CONCURRENT = 2;

export const isProd = () => process.env.NODE_ENV === "production";

const hits = new Map<string, number[]>(); // ip -> timestamps of live runs in the window
const inflight = new Map<string, Promise<ResearchReport>>();
let active = 0;
let day = "";
let usedToday = 0;

export const clientIp = (req: NextRequest): string =>
  req.headers.get("x-forwarded-for")?.split(",")[0]?.trim().slice(0, 64) || "anon";

function sha(s: string) {
  return createHash("sha256").update(s).digest();
}

/** `refresh=1` only with the configured secret (constant-time compare), or in development. */
export function refreshAllowed(req: NextRequest): boolean {
  if (!isProd()) return true;
  const secret = process.env.VERA_REFRESH_SECRET;
  const key = req.nextUrl.searchParams.get("key");
  if (!secret || !key) return false;
  return timingSafeEqual(sha(secret), sha(key));
}

/** Fixed origin for the static-report HTTP fallback (never derived from request headers in prod). */
export function fixedOrigin(req: NextRequest): string | null {
  if (process.env.VERA_ORIGIN) return process.env.VERA_ORIGIN.replace(/\/$/, "");
  if (process.env.VERCEL_PROJECT_PRODUCTION_URL) return `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}`;
  return isProd() ? null : req.nextUrl.origin;
}

export type Admission = { ok: true; release: () => void; refund: () => void } | { ok: false; message: string; retryAfterSec: number };

const budget = () => Number(process.env.VERA_DAILY_LIVE_BUDGET) || 40;
const busy = (message: string, retryAfterSec: number): Admission => ({ ok: false, message, retryAfterSec });

/** Decide whether a new live run may start for `ip`. A granted run is counted immediately. */
export function admit(ip: string): Admission {
  const now = Date.now();
  const today = new Date(now).toISOString().slice(0, 10);
  if (today !== day) {
    day = today;
    usedToday = 0;
  }
  if (isProd()) {
    const recent = (hits.get(ip) ?? []).filter((t) => now - t < IP_WINDOW_MS);
    if (recent.length >= IP_MAX_RUNS) {
      const wait = Math.max(1, Math.ceil((recent[0] + IP_WINDOW_MS - now) / 1000));
      return busy(
        `Live research is rate-limited — try a cached company like TATAPOWER, or again in ${Math.ceil(wait / 60)} min.`,
        wait,
      );
    }
    if (usedToday >= budget())
      return busy("The daily live-research budget is used up — try a cached company like TATAPOWER, or come back tomorrow.", 3600);
  }
  if (active >= MAX_CONCURRENT)
    return busy("Live research is busy right now — try a cached company like TATAPOWER, or again in 1 min.", 60);

  active++;
  usedToday++;
  if (isProd()) {
    if (hits.size > 2000) for (const [k, v] of hits) if (v.every((t) => now - t >= IP_WINDOW_MS)) hits.delete(k);
    hits.set(ip, [...(hits.get(ip) ?? []).filter((t) => now - t < IP_WINDOW_MS), now]);
  }
  let done = false;
  let refunded = false;
  const stamp = now;
  return {
    ok: true,
    release: () => {
      if (!done) {
        done = true;
        active--;
      }
    },
    // run failed before spending anything (unknown ticker, no transcripts): give the allowance back
    refund: () => {
      if (refunded) return;
      refunded = true;
      usedToday = Math.max(0, usedToday - 1);
      const h = hits.get(ip);
      if (h) {
        const i = h.lastIndexOf(stamp);
        if (i >= 0) h.splice(i, 1);
      }
    },
  };
}

const LOOKUP_MAX = 30;
const LOOKUP_WINDOW_MS = 10 * 60 * 1000;
const lookupHits = new Map<string, number[]>();

/**
 * Cap on ticker checks (index scrapes, no LLM) per IP. Separate from `admit` so a typo never costs live-run quota,
 * while the scrape itself still can't be used to hammer the source site.
 */
export function admitLookup(ip: string): Admission | null {
  if (!isProd()) return null;
  const now = Date.now();
  const recent = (lookupHits.get(ip) ?? []).filter((t) => now - t < LOOKUP_WINDOW_MS);
  if (recent.length >= LOOKUP_MAX) {
    const wait = Math.max(1, Math.ceil((recent[0] + LOOKUP_WINDOW_MS - now) / 1000));
    return busy(`Too many lookups — try again in ${Math.ceil(wait / 60)} min.`, wait);
  }
  if (lookupHits.size > 2000) for (const [k, v] of lookupHits) if (v.every((t) => now - t >= LOOKUP_WINDOW_MS)) lookupHits.delete(k);
  lookupHits.set(ip, [...recent, now]);
  return null;
}

/** Existing in-flight run for this symbol, if any. */
export const joinRun = (symbol: string) => inflight.get(symbol);

/** Register a run so concurrent requests for the same symbol share it. */
export function trackRun(symbol: string, p: Promise<ResearchReport>, release: () => void): Promise<ResearchReport> {
  const tracked = p.finally(() => {
    release();
    inflight.delete(symbol);
  });
  tracked.catch(() => {}); // avoid an unhandled rejection on the derived promise; callers await it
  inflight.set(symbol, tracked);
  return tracked;
}
