"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { ChevronRight } from "lucide-react";
import { useSnapshot } from "@/lib/snapshot";
import { useHydrated, useLocalStore } from "@/lib/local-store";
import { recentResearchStore } from "@/lib/prefs";
import { normaliseSymbol } from "@/lib/format";
import { GLOSSARY, Term } from "../Term";
import { StatusChip } from "./Report";
import { Monogram, PageHeader, SectionLabel } from "../ui";

const SUGGESTED = [
  { symbol: "TATAPOWER", name: "Tata Power" },
  { symbol: "DMART", name: "Avenue Supermarts" },
  { symbol: "PIDILITIND", name: "Pidilite Industries" },
  { symbol: "IRCTC", name: "IRCTC" },
];

const SYMBOL_RE = /^[A-Z0-9&-]{1,20}$/;

export function ResearchHome({ note }: { note?: string } = {}) {
  const router = useRouter();
  const [q, setQ] = useState("");
  const [err, setErr] = useState<string | null>(note ?? null);
  const snap = useSnapshot();
  const [recent] = useLocalStore(recentResearchStore);
  const hydrated = useHydrated();
  const invalid = hydrated && /[?&]invalid=1/.test(window.location.search);

  function go(e: React.FormEvent) {
    e.preventDefault();
    const s = normaliseSymbol(q);
    if (!SYMBOL_RE.test(s)) {
      setErr("Enter an NSE symbol, like TATAPOWER or M&M.");
      return;
    }
    router.push(`/research/${encodeURIComponent(s)}`);
  }

  const message = err ?? (invalid ? "That link wasn’t a valid stock symbol. Try one below." : null);

  return (
    <>
      <PageHeader title="Research">
        <p className="measure mt-2 text-body text-ink-2">
          Did management do what they said? VERA reads a company’s last four <Term k="earningsCall">earnings calls</Term> and its reported results, and checks each promise against what was
          delivered, with a quote for every verdict.
        </p>
      </PageHeader>

      <section className="sheet rise mx-4 mt-5 p-4" aria-label="Ask VERA">
        <form onSubmit={go} role="search">
          <label htmlFor="sym" className="block text-label font-medium text-ink">
            NSE symbol
          </label>
          <div className="mt-2 flex gap-2">
            <input
              id="sym"
              value={q}
              onChange={(e) => {
                setQ(e.target.value.toUpperCase());
                setErr(null);
              }}
              placeholder="e.g. TATAPOWER"
              autoCapitalize="characters"
              autoCorrect="off"
              autoComplete="off"
              spellCheck={false}
              enterKeyHint="go"
              className="fig h-12 min-w-0 flex-1 rounded-lg border border-line-strong bg-card px-3 text-body text-ink"
            />
            <button type="submit" className="press btn btn-primary h-12 px-5" disabled={!q.trim()}>
              Check
            </button>
          </div>
          {message && (
            <p role="status" className="inset mt-3 px-3 py-2.5 text-small text-ink">
              {message}
            </p>
          )}
        </form>
      </section>

      <section aria-label="Ready to read now">
        <SectionLabel>Ready to read now</SectionLabel>
        <ul className="sheet rows mx-4">
          {SUGGESTED.map((s) => (
            <li key={s.symbol}>
              <Link href={`/research/${s.symbol}`} className="press flex min-h-14 items-center gap-3 px-4 py-2 hover:bg-card-2">
                <Monogram symbol={s.symbol} size={32} />
                <span className="min-w-0 flex-1">
                  <span className="block text-small font-semibold text-ink">{s.name}</span>
                  <span className="fig block text-meta text-ink-3">{s.symbol}</span>
                </span>
                <ChevronRight size={18} className="shrink-0 text-ink-3" aria-hidden />
              </Link>
            </li>
          ))}
        </ul>
      </section>

      {recent.length > 0 && (
        <>
          <SectionLabel>Recent</SectionLabel>
          <Chips symbols={recent} />
        </>
      )}

      {snap.status === "ready" && (
        <>
          <SectionLabel>Your portfolio</SectionLabel>
          <Chips symbols={snap.data.companies.map((c) => c.symbol)} />
        </>
      )}

      <section aria-label="How to read the result">
        <SectionLabel>How to read the result</SectionLabel>
        <dl className="sheet rows mx-4">
          <div className="px-4 py-3">
            <dt className="text-small font-semibold text-ink">Credibility score</dt>
            <dd className="measure mt-1 text-small text-ink-2">{GLOSSARY.credibility.body}</dd>
          </div>
          {(["delivered", "partial", "missed", "pending", "unverifiable"] as const).map((o) => (
            <div key={o} className="grid grid-cols-[7rem_minmax(0,1fr)] items-start gap-3 px-4 py-3">
              <dt>
                <StatusChip outcome={o} />
              </dt>
              <dd className="text-small text-ink-2">{GLOSSARY[o].body}</dd>
            </div>
          ))}
        </dl>
      </section>
      <div className="h-6" />
    </>
  );
}

/** Tickers as tappable outline buttons. */
function Chips({ symbols }: { symbols: string[] }) {
  return (
    <ul className="flex flex-wrap gap-2 px-4">
      {symbols.map((s) => (
        <li key={s}>
          <Link href={`/research/${encodeURIComponent(s)}`} className="press btn btn-line fig min-h-11 text-label font-medium">
            {s}
          </Link>
        </li>
      ))}
    </ul>
  );
}
