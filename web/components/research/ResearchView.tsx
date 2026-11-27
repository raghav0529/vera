"use client";

import Link from "next/link";
import clsx from "clsx";
import { useEffect, useState, useSyncExternalStore } from "react";
import { Check, RotateCw } from "lucide-react";
import { startRun, useResearchRun, type RunState, type StageName } from "@/lib/research-client";
import { useHydrated } from "@/lib/local-store";
import { normaliseSymbol } from "@/lib/format";
import { LoadingBlock, Monogram, PageHeader, rise } from "../ui";
import { Orb, WordFade } from "../motion";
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
        <p className="measure mt-1.5 text-[15px] leading-snug text-ink-2">Checking what management promised against what it delivered.</p>
      </PageHeader>
      <div className="px-4 pt-5">
        <div className="card rise px-5 py-5" style={rise(0)}>
          <p className="text-[20px] font-extrabold leading-tight">No report for {symbol} yet.</p>
          <p className="measure mt-2 text-[14.5px] leading-relaxed text-ink-2">
            VERA can read {symbol}’s last four earnings calls now and check each promise against what happened. It takes 30 to 60 seconds, and only a few live reports can run each hour.
          </p>
          <div className="mt-5 flex flex-wrap gap-2">
            <button onClick={() => startRun(symbol)} className="press btn btn-ink">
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
    <div className="mt-7 px-4">
      <p className="px-1 pb-2.5 text-[13px] font-bold text-ink-2">{label}</p>
      <ul className="flex flex-wrap gap-2">
        {alternatives.map((s) => (
          <li key={s}>
            <Link href={`/research/${encodeURIComponent(s)}`} className="press fig inline-flex h-11 items-center gap-2 rounded-full bg-card pl-1.5 pr-4 text-[13.5px] font-extrabold text-ink shadow-[var(--shadow-card)]">
              <Monogram symbol={s} size={32} />
              {s}
            </Link>
          </li>
        ))}
      </ul>
    </div>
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
          <div className="card rise px-5 py-5" style={rise(0)}>
            <p className="text-[20px] font-extrabold leading-tight">
              {state.rateLimited ? "Live research is taking a breather." : state.notFound ? `Couldn’t find ${symbol}.` : "Couldn’t build this report."}
            </p>
            <p className="measure mt-2 text-[14.5px] leading-relaxed text-ink-2">{state.error}</p>
            {state.notFound ? (
              <p className="measure mt-2 text-[13px] text-ink-2">Check the ticker: VERA needs an NSE symbol, like TATAPOWER or M&amp;M, for a company that publishes its earnings-call transcripts.</p>
            ) : !state.rateLimited && (
              <p className="measure mt-2 text-[13px] text-ink-2">
                This usually means the company’s transcripts aren’t published where VERA looks, or the symbol isn’t an NSE ticker.
              </p>
            )}
            <div className="mt-5 flex flex-wrap gap-2">
              {state.notFound ? (
                <Link href="/research" className="press btn btn-ink">
                  Search another ticker
                </Link>
              ) : (
                <button onClick={() => startRun(symbol, { mock })} className="press btn btn-ink">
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
        <p className="measure mt-1.5 text-[15px] leading-snug text-ink-2">Checking what management promised against what it delivered.</p>
      </PageHeader>
      <div className="px-4 pt-5" aria-live="polite" aria-busy="true">
        <section className="hero rise px-5 pb-5 pt-6" style={rise(0)} aria-label="Reading">
          <div className="flex items-center justify-between">
            <Orb size={56} live />
            <span className="fig rounded-full bg-white/[0.08] px-3 py-1.5 text-[14px] font-extrabold">{fmtElapsed(state.elapsedMs)}</span>
          </div>
          <p className="mt-5 min-h-[56px] text-[19px] font-bold leading-snug">
            <WordFade key={liveMsg} text={liveMsg} step={40} />
          </p>
          <div className="mt-4 h-1.5 overflow-hidden rounded-full bg-white/15">
            <div className="h-full rounded-full bg-lime transition-[width] duration-700 ease-out" style={{ width: `${pct}%` }} />
          </div>
          <p className="mt-2.5 text-[13px] font-semibold text-ink-2">
            {mock ? "Sample run" : state.elapsedMs >= 1500 ? "Not in today’s briefing set, so VERA is reading four earnings calls live. Usually 30 to 60 seconds." : "Usually 30 to 60 seconds"}
          </p>
        </section>

        <ol className="card rise mt-3 overflow-hidden" style={rise(1)}>
          {STAGES.map((s, i) => {
            const status = i < current ? "done" : i === current ? "active" : "todo";
            const msg = status === "active" && last && ORDER[last.stage] === i ? last.message : s.idle;
            return (
              <li key={s.key} className="flex min-h-[64px] items-center gap-3.5 border-b border-line px-4 py-3 last:border-b-0">
                <span
                  className={clsx(
                    "flex h-8 w-8 shrink-0 items-center justify-center rounded-full",
                    status === "done" ? "bg-gain-soft text-gain" : status === "active" ? "bg-hero" : "border-[1.5px] border-dashed border-line",
                  )}
                  aria-hidden
                >
                  {status === "done" && <Check size={16} strokeWidth={3} />}
                  {status === "active" && <span className="pulse-dot h-2.5 w-2.5 rounded-full bg-lime" />}
                </span>
                <div className="min-w-0">
                  <p className={clsx("text-[14.5px] font-extrabold", status === "todo" ? "text-ink-2" : "text-ink")}>{s.label}</p>
                  <p className="text-[13px] leading-snug text-ink-2">{msg}</p>
                </div>
              </li>
            );
          })}
        </ol>
      </div>
      <div className="measure px-5 pt-5 text-[13px] leading-relaxed text-ink-2">
        <p>Grounded only in {symbol}’s own documents. No news, no broker notes, no model memory.</p>
        <p className="mt-2">You can leave this page. VERA keeps reading, and the report will be here when you’re back.</p>
      </div>
      {state.log.length > 1 && (
        <ul className="mx-5 mt-4 space-y-1 text-[12.5px] text-ink-2">
          {state.log.slice(-5, -1).map((l, i) => (
            <li key={`${l.atMs}-${i}`}>
              <span className="fig mr-2 font-bold text-ink">{fmtElapsed(l.atMs)}</span>
              {l.message}
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
