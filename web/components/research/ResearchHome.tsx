"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Search } from "lucide-react";
import { useSnapshot } from "@/lib/snapshot";
import { useHydrated, useLocalStore } from "@/lib/local-store";
import { recentResearchStore } from "@/lib/prefs";
import { normaliseSymbol } from "@/lib/format";
import { Orb } from "../motion";
import { GLOSSARY, Term } from "../Term";
import { StatusChip } from "./Report";
import { Monogram, PageHeader, rise, SectionLabel } from "../ui";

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

  return (
    <>
      <PageHeader eyebrow="Research" />

      <div className="px-4 pt-3">
        <section className="hero rise px-5 pb-5 pt-6" style={rise(0)} aria-label="Ask VERA">
          <Orb size={44} />
          <h1 className="mt-4 text-[28px] font-extrabold leading-[1.1]">Did they do what they said?</h1>
          <p className="measure mt-2.5 text-[14.5px] leading-snug text-ink-2">
            VERA reads a company’s last four <Term k="earningsCall">earnings calls</Term> and its reported quarterly results, and nothing else. It lists what management promised, then checks each
            promise against what was delivered. Every verdict links to the line it came from.
          </p>

          <form onSubmit={go} className="mt-5" role="search">
            <label htmlFor="sym" className="sr-only">
              NSE symbol
            </label>
            <div className="flex h-14 items-center gap-2 rounded-full bg-white/[0.09] pl-4 pr-1.5 ring-1 ring-white/10 focus-within:ring-2 focus-within:ring-lime">
              <Search size={18} className="shrink-0 text-ink-2" aria-hidden />
              <input
                id="sym"
                value={q}
                onChange={(e) => {
                  setQ(e.target.value.toUpperCase());
                  setErr(null);
                }}
                placeholder="Any NSE symbol"
                autoCapitalize="characters"
                autoCorrect="off"
                autoComplete="off"
                spellCheck={false}
                enterKeyHint="go"
                className="fig h-full min-w-0 flex-1 bg-transparent text-[17px] font-extrabold text-ink outline-none placeholder:text-[14.5px] placeholder:font-semibold placeholder:text-ink-2/80"
              />
              <button type="submit" className="press btn btn-lime h-11 px-5 disabled:bg-white/10 disabled:text-on-hero-2" disabled={!q.trim()}>
                Check
              </button>
            </div>
            {err && <p className="mt-2 text-[13px] font-bold text-loss">{err}</p>}
            {!err && invalid && <p className="mt-2 text-[13px] font-bold text-loss">That link wasn’t a valid stock symbol. Try one below.</p>}
          </form>

          <p className="mt-5 text-[12.5px] font-bold text-ink-2">Ready to read now</p>
          <ul className="mt-2 flex flex-wrap gap-2">
            {SUGGESTED.map((s) => (
              <li key={s.symbol}>
                <Link
                  href={`/research/${s.symbol}`}
                  className="press inline-flex h-11 items-center gap-2 rounded-full bg-white/[0.08] pl-1.5 pr-3.5 text-[13.5px] font-bold text-ink ring-1 ring-white/10 hover:bg-white/[0.14]"
                  aria-label={`${s.name} (${s.symbol})`}
                >
                  <Monogram symbol={s.symbol} size={32} />
                  {s.name}
                </Link>
              </li>
            ))}
          </ul>
        </section>
      </div>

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
        <dl className="card mx-4 divide-y divide-line">
          <div className="px-4 py-3.5">
            <dt className="text-[14px] font-extrabold">Credibility score</dt>
            <dd className="mt-1 text-[14px] leading-snug text-ink-2">{GLOSSARY.credibility.body}</dd>
          </div>
          {(["delivered", "partial", "missed", "pending", "unverifiable"] as const).map((o) => (
            <div key={o} className="flex gap-3 px-4 py-3.5">
              <dt className="w-[104px] shrink-0">
                <StatusChip outcome={o} />
              </dt>
              <dd className="text-[14px] leading-snug text-ink-2">{GLOSSARY[o].body}</dd>
            </div>
          ))}
        </dl>
      </section>
      <div className="h-6" />
    </>
  );
}

/** Tickers as tappable chips. */
function Chips({ symbols }: { symbols: string[] }) {
  return (
    <ul className="flex flex-wrap gap-2 px-4">
      {symbols.map((s) => (
        <li key={s}>
          <Link
            href={`/research/${encodeURIComponent(s)}`}
            className="press fig inline-flex h-11 items-center rounded-full bg-card px-4 text-[13.5px] font-extrabold text-ink shadow-[var(--shadow-card)] hover:text-gain"
          >
            {s}
          </Link>
        </li>
      ))}
    </ul>
  );
}
