"use client";

import Link from "next/link";
import clsx from "clsx";
import { useEffect, useState, useSyncExternalStore } from "react";
import { Check, ChevronRight, RotateCw } from "lucide-react";
import { startRun, useResearchRun, type RunState, type StageName } from "@/lib/research-client";
import { useHydrated } from "@/lib/local-store";
import { normaliseSymbol } from "@/lib/format";
import { LoadingBlock, Monogram, PageHeader, SectionLabel } from "../ui";
import { Orb } from "../motion";
import { Report } from "./Report";
import { ResearchHome } from "./ResearchHome";

const noop = () => () => {};
const FALLBACK_CACHED = ["TATAPOWER", "DMART", "PIDILITIND", "IRCTC"];

/** Symbols with a precomputed report (written by the pipeline as /data/research/index.json). */
function useCachedSymbols(): string[] {
  const [list, setList] = useState<string[]>(FALLBACK_CACHED);
  useEffect(() => {
    let off = false;
    fetch("/data/research/index.json")
      .then((r) => (r.ok ? r.json() : null))
      .then((j: { symbols?: unknown } | null) => {
        const s = Array.isArray(j?.symbols) ? (j!.symbols as unknown[]).filter((x): x is string => typeof x === "string") : [];
        if (!off && s.length) setList(s);
      })
      .catch(() => {});
    return () => {
      off = true;
    };
  }, []);
  return list;
}
function useMockFlag() {
  return useSyncExternalStore(
    noop,
    () => /[?&]mock=1\b/.test(window.location.search),
    () => false,
  );
}

export function ResearchView({ symbol: raw }: { symbol: string }) {
  let decoded: string | null = null;
  try {
    decoded = decodeURIComponent(raw);
  } catch {}
  const symbol = decoded === null ? "" : normaliseSymbol(decoded);
  if (!symbol || !/^[A-Z0-9&-]{1,20}$/.test(symbol)) return <ResearchHome note="That doesn’t look like a valid symbol. Enter an NSE ticker, like TATAPOWER or M&M." />;
  return <ResearchRun symbol={symbol} />;
}

function ResearchRun({ symbol }: { symbol: string }) {
  const hydrated = useHydrated();
  const mock = useMockFlag();
  // Only look up (or attach to) a run once we know on the client whether this is a mock run.
  if (!hydrated) return <LoadingBlock />;
  return <Runner symbol={symbol} mock={mock} />;
}

function Runner({ symbol, mock }: { symbol: string; mock: boolean }) {
  const state = useResearchRun(symbol, mock);
  if (state.status === "done" && state.report) {
    return <Report report={state.report} sample={!!state.sample} elapsedMs={state.elapsedMs} onRefresh={mock || process.env.NODE_ENV === "production" ? undefined : () => startRun(symbol, { refresh: true })} />;
  }
  if (state.status === "idle" || state.status === "checking") return <LoadingBlock />;
  if (state.status === "offer") return <Offer symbol={symbol} />;
  return <Shell symbol={symbol} state={state} mock={mock} />;
}

/** No committed report: say so, and let the user decide whether to spend a live run. */
function Offer({ symbol }: { symbol: string }) {
  return (
    <>
      <PageHeader back={{ href: "/research", label: "Research" }} title={<span className="fig">{symbol}</span>}>
        <p className="measure mt-2 text-body text-ink-2">Checking what management promised against what it delivered.</p>
      </PageHeader>
      <div className="px-4 pt-5">
        <div className="sheet rise p-4">
          <h2 className="text-head font-semibold text-ink">No report for {symbol} yet.</h2>
          <p className="measure mt-2 text-small text-ink-2">
            VERA can read {symbol}’s last four earnings calls now and check each promise against what happened. It takes 30 to 60 seconds, and only a few live reports can run each hour.
          </p>
          <div className="mt-4 flex flex-wrap gap-2">
            <button onClick={() => startRun(symbol)} className="press btn btn-primary">
              Research {symbol}
            </button>
            <Link href="/research/TATAPOWER?mock=1" className="press btn btn-line">
              See a sample report
            </Link>
          </div>
        </div>
      </div>
      <ReadyNow symbol={symbol} label="Or read one that’s ready now:" />
    </>
  );
}

function ReadyNow({ symbol, label }: { symbol: string; label: string }) {
  const alternatives = useCachedSymbols()
    .filter((s) => s !== symbol)
    .slice(0, 4);
  if (!alternatives.length) return null;
  return (
    <section aria-label="Ready to read now">
      <SectionLabel>{label}</SectionLabel>
      <ul className="sheet rows mx-4">
        {alternatives.map((s) => (
          <li key={s}>
            <Link href={`/research/${encodeURIComponent(s)}`} className="press flex min-h-14 items-center gap-3 px-4 py-2 hover:bg-card-2">
              <Monogram symbol={s} size={32} />
              <span className="fig min-w-0 flex-1 text-small font-semibold text-ink">{s}</span>
              <ChevronRight size={18} className="shrink-0 text-ink-3" aria-hidden />
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}

const STAGES: { key: StageName; label: string; idle: string }[] = [
  { key: "sources", label: "Finding sources", idle: "Transcripts and quarterly results" },
  { key: "reading", label: "Reading", idle: "Four earnings calls" },
  { key: "extracting", label: "Extracting promises", idle: "Forward-looking statements only" },
  { key: "reconciling", label: "Checking delivery", idle: "Against later calls and reported numbers" },
];
const ORDER: Record<StageName, number> = { sources: 0, reading: 1, extracting: 2, reconciling: 3, done: 4 };

function fmtElapsed(ms: number) {
  const s = Math.floor(ms / 1000);
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
}

function Shell({ symbol, state, mock }: { symbol: string; state: RunState; mock?: boolean }) {
  const last = state.log[state.log.length - 1];
  const current = last ? ORDER[last.stage] : 0;
  const pct = Math.round(Math.max(0.03, state.progress) * 100);

  if (state.status === "error") {
    return (
      <>
        <PageHeader back={{ href: "/research", label: "Research" }} title={<span className="fig">{symbol}</span>} />
        <div className="px-4 pt-5">
          <div className="sheet rise p-4" role="alert">
            <h2 className="text-head font-semibold text-ink">
              {state.rateLimited ? "Live research is taking a breather." : state.notFound ? `Couldn’t find ${symbol}.` : "Couldn’t build this report."}
            </h2>
            {state.rateLimited ? (
              <p className="measure mt-2 text-small text-ink-2">{state.error}</p>
            ) : state.notFound ? (
              <>
                <p className="measure mt-2 text-small text-ink-2">{state.error}</p>
                <p className="measure mt-2 text-label text-ink-2">
                  This usually means the company’s transcripts aren’t published where VERA looks, or the symbol isn’t an NSE ticker.
                </p>
              </>
            ) : (
              <p className="measure mt-2 text-small text-ink-2">Something went wrong on VERA’s side. Try again in a minute, or read one of the ready reports below.</p>
            )}
            <div className="mt-4 flex flex-wrap gap-2">
              {state.notFound ? (
                <Link href="/research" className="press btn btn-primary">
                  Search another ticker
                </Link>
              ) : (
                <button onClick={() => startRun(symbol, { mock })} className="press btn btn-primary">
                  <RotateCw size={15} aria-hidden /> Try again
                </button>
              )}
              <Link href="/research/TATAPOWER?mock=1" className="press btn btn-line">
                See a sample report
              </Link>
            </div>
          </div>
        </div>
        <ReadyNow symbol={symbol} label={state.rateLimited ? "These are ready to read right now:" : "Or read one that’s ready now:"} />
      </>
    );
  }

  const liveMsg = last?.message ?? "Finding sources";
  return (
    <>
      <PageHeader back={{ href: "/research", label: "Research" }} title={<span className="fig">{symbol}</span>}>
        <p className="measure mt-2 text-body text-ink-2">Checking what management promised against what it delivered.</p>
      </PageHeader>
      <div className="px-4 pt-5" aria-live="polite" aria-busy="true">
        <section className="sheet rise p-4" aria-label="Reading">
          <div className="flex items-center gap-3">
            <Orb size={32} live />
            <p className="min-w-0 flex-1 text-title text-ink">{liveMsg}</p>
            <span className="fig shrink-0 text-small font-semibold text-ink-2">{fmtElapsed(state.elapsedMs)}</span>
          </div>
          <div className="mt-4 h-1.5 overflow-hidden rounded-full bg-line">
            <div className="h-full rounded-full bg-accent transition-[width] duration-700 ease-out" style={{ width: `${pct}%` }} />
          </div>
          <p className="mt-3 text-label text-ink-2">
            {mock ? "Sample run" : state.elapsedMs >= 1500 ? "Not in today’s briefing set, so VERA is reading four earnings calls live. Usually 30 to 60 seconds." : "Usually 30 to 60 seconds"}
          </p>
        </section>

        <ol className="sheet rows rise mt-3">
          {STAGES.map((s, i) => {
            const status = i < current ? "done" : i === current ? "active" : "todo";
            const msg = status === "active" && last && ORDER[last.stage] === i ? last.message : s.idle;
            return (
              <li key={s.key} className="flex min-h-14 items-center gap-3 px-4 py-3">
                <span className="flex size-6 shrink-0 items-center justify-center" aria-hidden>
                  {status === "done" && <Check size={18} strokeWidth={2.5} className="text-gain" />}
                  {status === "active" && <span className="pulse-dot size-2.5 rounded-full bg-accent" />}
                  {status === "todo" && <span className="size-4 rounded-full border-[1.5px] border-line-strong" />}
                </span>
                <div className="min-w-0">
                  <p className={clsx("text-small font-semibold", status === "todo" ? "text-ink-2" : "text-ink")}>{s.label}</p>
                  <p className="text-label text-ink-2">{msg}</p>
                </div>
              </li>
            );
          })}
        </ol>
      </div>
      <div className="measure px-5 pt-5 text-label text-ink-2">
        <p>Grounded only in {symbol}’s own documents. No news, no broker notes, no model memory.</p>
        <p className="mt-2">You can leave this page. VERA keeps reading, and the report will be here when you’re back.</p>
      </div>
      {state.log.length > 1 && (
        <ul className="mx-5 mt-4 space-y-1 text-label text-ink-2">
          {state.log.slice(-5, -1).map((l, i) => (
            <li key={`${l.atMs}-${i}`}>
              <span className="fig mr-2 font-medium text-ink">{fmtElapsed(l.atMs)}</span>
              {l.message}
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
