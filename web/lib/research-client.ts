"use client";

import { useSyncExternalStore } from "react";
import type { ResearchEvent, ResearchReport } from "./types";
import { recentResearchStore } from "./prefs";

export type StageName = Extract<ResearchEvent, { type: "stage" }>["stage"];
export interface StageLog {
  stage: StageName;
  message: string;
  progress: number;
  atMs: number; // ms since run start
}

export interface RunState {
  /** checking: looking for a committed report · offer: none exists, a live run waits for the user to ask for it */
  status: "idle" | "checking" | "offer" | "running" | "done" | "error";
  log: StageLog[];
  progress: number;
  elapsedMs: number;
  report?: ResearchReport;
  sample?: boolean;
  error?: string;
  /** HTTP 429 from the guard: a normal "come back later" state, not a failure. */
  rateLimited?: boolean;
  /** HTTP 404: the ticker is unknown or has nothing primary to analyse. */
  notFound?: boolean;
}

const IDLE: RunState = { status: "idle", log: [], progress: 0, elapsedMs: 0 };

/**
 * Runs live at module level, keyed by symbol (+ mock flag), so a research job keeps going while the
 * user browses elsewhere and is still there when they come back. One run per key until retried.
 */
const runs = new Map<string, RunState>();
const listeners = new Map<string, Set<() => void>>();

function emit(key: string, next: RunState) {
  runs.set(key, next);
  listeners.get(key)?.forEach((l) => l());
}

function patch(key: string, p: Partial<RunState>) {
  emit(key, { ...(runs.get(key) ?? IDLE), ...p });
}

function remember(symbol: string) {
  recentResearchStore.set((prev) => [symbol, ...prev.filter((s) => s !== symbol)].slice(0, 6));
}

async function fetchStatic(symbol: string): Promise<ResearchReport | null> {
  try {
    const r = await fetch(`/data/research/${encodeURIComponent(symbol)}.json`, { cache: "no-store" });
    if (!r.ok) return null;
    const j = (await r.json()) as ResearchReport;
    return j?.ledger ? j : null;
  } catch {
    return null;
  }
}

function startTimer(key: string, t0: number) {
  const id = setInterval(() => {
    const s = runs.get(key);
    if (!s || s.status !== "running") return clearInterval(id);
    patch(key, { elapsedMs: Date.now() - t0 });
  }, 1000);
}

async function runLive(key: string, symbol: string, refresh: boolean) {
  const t0 = Date.now();
  emit(key, { ...IDLE, status: "running" });
  startTimer(key, t0);
  const push = (e: Extract<ResearchEvent, { type: "stage" }>) => {
    const s = runs.get(key) ?? IDLE;
    patch(key, {
      log: [...s.log, { stage: e.stage, message: e.message, progress: e.progress, atMs: Date.now() - t0 }],
      progress: Math.max(s.progress, e.progress),
    });
  };
  const finish = (report: ResearchReport, sample = false) => {
    patch(key, { status: "done", report, sample, progress: 1, elapsedMs: Date.now() - t0 });
    remember(symbol);
  };

  let failure = "The research service didn't respond.";
  let rateLimited = false;
  let notFound = false;
  try {
    const res = await fetch(`/api/research/${encodeURIComponent(symbol)}?stream=1${refresh ? "&refresh=1" : ""}`, {
      headers: { Accept: "text/event-stream" },
      cache: "no-store",
    });
    if (!res.ok || !res.body) {
      rateLimited = res.status === 429;
      notFound = res.status === 404;
      try {
        const j = (await res.json()) as { error?: string };
        if (j?.error) failure = j.error;
      } catch {
        failure = `Research service returned ${res.status}.`;
      }
      throw new Error(failure);
    }
    const reader = res.body.getReader();
    const dec = new TextDecoder();
    let buf = "";
    for (;;) {
      const { value, done } = await reader.read();
      if (value) buf += dec.decode(value, { stream: true });
      let cut: number;
      while ((cut = buf.indexOf("\n\n")) >= 0) {
        const chunk = buf.slice(0, cut);
        buf = buf.slice(cut + 2);
        const data = chunk
          .split("\n")
          .filter((l) => l.startsWith("data:"))
          .map((l) => l.slice(5).trimStart())
          .join("\n");
        if (!data) continue;
        let ev: ResearchEvent;
        try {
          ev = JSON.parse(data) as ResearchEvent;
        } catch {
          continue;
        }
        if (ev.type === "stage") push(ev);
        else if (ev.type === "result") return finish(ev.report);
        else if (ev.type === "error") throw new Error(ev.message);
      }
      if (done) break;
    }
    throw new Error("The research stream ended before a report arrived.");
  } catch (e) {
    failure = (e as Error).message || failure;
  }
  // Last resort: a pre-built report shipped with the app for demo tickers.
  const fallback = await fetchStatic(symbol);
  if (fallback) return finish({ ...fallback, cost: { ...fallback.cost, cached: true } });
  patch(key, { status: "error", error: failure, rateLimited, notFound, elapsedMs: Date.now() - t0 });
}

/** Opening a report never starts a live run by itself: show the committed report, else offer a run. */
async function openReport(key: string, symbol: string) {
  emit(key, { ...IDLE, status: "checking" });
  const report = await fetchStatic(symbol);
  if (runs.get(key)?.status !== "checking") return; // the user started a run meanwhile
  if (report) {
    emit(key, { ...IDLE, status: "done", report: { ...report, cost: { ...report.cost, cached: true } }, progress: 1 });
    remember(symbol);
  } else emit(key, { ...IDLE, status: "offer" });
}

async function runMock(key: string, symbol: string) {
  const t0 = Date.now();
  emit(key, { ...IDLE, status: "running" });
  startTimer(key, t0);
  const steps: [StageName, string, number][] = [
    ["sources", "Finding the last 4 earnings-call transcripts and the FY26 annual report", 0.08],
    ["reading", "Reading Q3 FY26 call…", 0.22],
    ["reading", "Reading Q4 FY26 call…", 0.34],
    ["reading", "Reading Q1 FY27 call…", 0.46],
    ["reading", "Reading Q2 FY27 call…", 0.56],
    ["extracting", "Pulling out 23 forward-looking statements", 0.7],
    ["reconciling", "Checking each promise against later calls and reported numbers", 0.86],
    ["done", "Report ready", 1],
  ];
  for (const [stage, message, progress] of steps) {
    await new Promise((r) => setTimeout(r, 650));
    const s = runs.get(key) ?? IDLE;
    patch(key, { log: [...s.log, { stage, message, progress, atMs: Date.now() - t0 }], progress });
  }
  const { mockResearch } = await import("./mock-research");
  patch(key, { status: "done", report: mockResearch(symbol), sample: true, progress: 1, elapsedMs: Date.now() - t0 });
}

function keyOf(symbol: string, mock: boolean) {
  return mock ? `${symbol}:mock` : symbol;
}

export function startRun(symbol: string, opts: { mock?: boolean; refresh?: boolean } = {}) {
  const key = keyOf(symbol, !!opts.mock);
  const cur = runs.get(key);
  if (cur && cur.status === "running") return;
  if (opts.mock) void runMock(key, symbol);
  else void runLive(key, symbol, !!opts.refresh);
}

export function useResearchRun(symbol: string, mock: boolean): RunState {
  const key = keyOf(symbol, mock);
  return useSyncExternalStore(
    (cb) => {
      let set = listeners.get(key);
      if (!set) listeners.set(key, (set = new Set()));
      set.add(cb);
      if (!runs.has(key)) {
        if (mock) startRun(symbol, { mock });
        else void openReport(key, symbol);
      }
      return () => set!.delete(cb);
    },
    () => runs.get(key) ?? IDLE,
    () => IDLE,
  );
}
