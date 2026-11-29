"use client";

import Link from "next/link";
import clsx from "clsx";
import { useState } from "react";
import { ArrowUpRight, BellRing, ChartColumn, FileSearch, FileText } from "lucide-react";
import type { Company, Filing } from "@/lib/types";
import { useSnapshot } from "@/lib/snapshot";
import { useLocalStore } from "@/lib/local-store";
import { rulesStore } from "@/lib/prefs";
import { CATEGORY_LABEL, fiscalQuarter, fmtDate, fmtMultiple, fmtPrice, fmtVolume, normaliseSymbol, relTime, safeHref } from "@/lib/format";
import { PriceChart } from "../PriceChart";
import { ResultsTable } from "../Results";
import { Term } from "../Term";
import { ErrorBlock, LoadingBlock, PageHeader, PctChip, rise, SampleBadge, SectionLabel } from "../ui";

function safeDecode(s: string) {
  try {
    return decodeURIComponent(s);
  } catch {
    return s;
  }
}

export function CompanyView({ symbol: raw }: { symbol: string }) {
  const symbol = normaliseSymbol(safeDecode(raw));
  const snap = useSnapshot();
  const [rules] = useLocalStore(rulesStore);

  if (snap.status === "loading") {
    return (
      <>
        <PageHeader back={{ href: "/portfolio", label: "Portfolio" }} />
        <LoadingBlock />
      </>
    );
  }
  if (snap.status !== "ready") return <ErrorBlock title="Couldn't load data." />;

  const c = snap.bySymbol.get(symbol);
  if (!c) {
    return (
      <>
        <PageHeader back={{ href: "/portfolio", label: "Portfolio" }} eyebrow="Not in the demo portfolio" title={<span className="fig">{symbol}</span>} />
        <div className="space-y-3 px-4 pt-4">
          <p className="sheet measure px-4 py-4 text-body text-ink-2">
            <span className="fig font-semibold text-ink">{symbol}</span> isn’t one of the {snap.data.companies.length} holdings in the demo portfolio, so VERA has no prices or filings tracked for it. You can still research any NSE company.
          </p>
          <ResearchCTA symbol={symbol} />
        </div>
      </>
    );
  }
  const filings = snap.data.filings.filter((f) => f.symbol === symbol);
  const hasResults = !!c.results && c.results.quarters.length > 0;

  return (
    <>
      <PageHeader back={{ href: "/portfolio", label: "Portfolio" }} right={snap.sample ? <SampleBadge /> : undefined} title={c.name} eyebrow={`${c.symbol}, ${c.sector}`}>
        {c.price && (
          <div className="rise mt-4" style={rise(1)}>
            <p className="flex flex-wrap items-center gap-x-3 gap-y-1">
              <span className="figure-xl text-display">
                ₹{fmtPrice(c.price.close)}
              </span>
              <PctChip value={c.price.chgPct} digits={2} />
            </p>
            <p className="mt-1.5 text-label text-ink-2">Closing price on {fmtDate(c.price.asOf)}</p>
          </div>
        )}
      </PageHeader>

      <div className="space-y-3 px-4 pt-5">
        {c.price && (
          <section className="sheet rise pb-4 pt-4" aria-label="Price">
            <PriceChart price={c.price} volMultiple={rules.volumeMultiple} />
          </section>
        )}
        {c.price && <Stats c={c} />}

        <nav aria-label="Jump to" className="rise grid grid-cols-3 gap-2">
          {hasResults && <QuickAction href="#results" label="Results" Icon={ChartColumn} />}
          <QuickAction href="#filings" label="Filings" Icon={FileText} />
          <QuickAction href="/alerts" label="Alert rule" Icon={BellRing} />
        </nav>

        <ResearchCTA symbol={c.symbol} />
      </div>

      {hasResults && (
        <section aria-label="Quarterly results">
          <SectionLabel id="results" right={`${c.results!.quarters[0].basis}, ${fiscalQuarter(c.results!.quarters[0].quarter)}`}>
            Results
          </SectionLabel>
          <div className="sheet mx-4 overflow-hidden pt-2">
            <ResultsTable quarters={c.results!.quarters} />
          </div>
        </section>
      )}

      <Filings filings={filings} anchor={snap.anchor} />
    </>
  );
}

function QuickAction({ href, label, Icon }: { href: string; label: string; Icon: typeof FileText }) {
  return (
    <Link href={href} className="press btn btn-line min-w-0 gap-1.5 px-2">
      <Icon size={16} aria-hidden className="shrink-0" />
      {label}
    </Link>
  );
}

/** The volume multiple in words: compared with the previous 20 sessions. */
function volWords(r: number) {
  if (!Number.isFinite(r) || r <= 0) return "No volume data";
  if (r >= 2) return "Unusually busy";
  if (r >= 1.25) return "Busier than usual";
  if (r >= 0.8) return "About usual";
  return "Quieter than usual";
}

function Stats({ c }: { c: Company }) {
  const p = c.price!;
  const range = p.high52 != null && p.low52 != null && p.high52 > p.low52 ? (p.close - p.low52) / (p.high52 - p.low52) : null;
  const pos = range == null ? 0 : Math.min(1, Math.max(0, range)) * 100;
  return (
    <dl className="sheet rise grid grid-cols-2">
      <div className="min-w-0 px-4 py-3.5">
        <dt className="text-label text-ink-2">
          Trading <Term k="volume">volume</Term>
        </dt>
        <dd className="mt-1">
          <span className={clsx("fig text-fig font-semibold", p.volRatio >= 2 ? "text-amber" : "text-ink")}>{fmtMultiple(p.volRatio)}</span>
          <span className="fig ml-1.5 text-label text-ink-2">{fmtVolume(p.volume)}</span>
          <span className="mt-1 block text-label text-ink-2">{volWords(p.volRatio)}</span>
        </dd>
      </div>
      <div className="min-w-0 border-l border-line px-4 py-3.5">
        <dt className="text-label text-ink-2">
          <Term k="range52">52-week range</Term>
        </dt>
        {range != null ? (
          <dd className="mt-4">
            <div className="relative h-1.5 rounded-full bg-line">
              <span className="absolute top-1/2 h-3.5 w-1 -translate-y-1/2 rounded-sm bg-ink ring-2 ring-card" style={{ left: `calc(${pos}% - 2px)` }} />
            </div>
            <div className="fig mt-2 flex justify-between text-meta text-ink-2">
              <span>{fmtPrice(p.low52)}</span>
              <span>{fmtPrice(p.high52)}</span>
            </div>
            <span className="mt-1 block text-label text-ink-2">{range < 0.2 ? "Near the year’s low" : range > 0.8 ? "Near the year’s high" : "Mid-range"}</span>
          </dd>
        ) : (
          <dd className="mt-1 text-ink-2">—</dd>
        )}
      </div>
    </dl>
  );
}

function ResearchCTA({ symbol }: { symbol: string }) {
  return (
    <div className="sheet rise px-4 py-4">
      <h2 className="text-title font-semibold text-ink">Check management’s promises</h2>
      <p className="mt-1 text-label text-ink-2">The last four earnings calls, checked against what was delivered.</p>
      <Link href={`/research/${encodeURIComponent(symbol)}`} className="press btn btn-primary mt-3">
        <FileSearch size={16} aria-hidden /> Check promises
      </Link>
    </div>
  );
}

function Filings({ filings, anchor }: { filings: Filing[]; anchor: number }) {
  const [all, setAll] = useState(false);
  const important = filings.filter((f) => f.tier !== "routine");
  const list = all ? filings : important.slice(0, 8);
  return (
    <section aria-label="Filings">
      <SectionLabel id="filings" right={`${important.length} important of ${filings.length}`}>
        Filings
      </SectionLabel>
      {filings.length === 0 ? (
        <p className="sheet mx-4 px-4 py-4 text-body text-ink-2">No filings in this window.</p>
      ) : (
        <ul className="sheet rows mx-4 overflow-hidden">
          {list.map((f) => {
            const href = safeHref(f.url);
            return (
              <li key={f.id} className="flex items-start gap-3 px-4 py-3.5">
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-1.5">
                    {f.tier === "critical" && (
                      <span className="chip chip-loss">
                        <Term k="critical">Needs attention</Term>
                      </span>
                    )}
                    <span className="chip">{CATEGORY_LABEL[f.category]}</span>
                    <time dateTime={f.time} className="text-meta text-ink-2">
                      {relTime(f.time, anchor)}
                    </time>
                  </div>
                  <h3 className={clsx("mt-1.5 text-small", f.tier === "routine" ? "font-normal text-ink-2" : "font-semibold text-ink")}>{f.title}</h3>
                  {f.why && <p className="measure mt-1 text-label text-ink-2">{f.why}</p>}
                </div>
                {href && (
                  <a href={href} target="_blank" rel="noopener noreferrer" className="press -mr-1 flex h-11 w-11 shrink-0 items-center justify-center rounded-lg text-ink-2 hover:bg-card-2 hover:text-ink">
                    <ArrowUpRight size={18} aria-hidden />
                    <span className="sr-only">Open filing</span>
                  </a>
                )}
              </li>
            );
          })}
        </ul>
      )}
      {!all && filings.length > list.length && (
        <div className="px-4 pt-3">
          <button onClick={() => setAll(true)} className="press btn btn-line w-full">
            Show all {filings.length}, including routine
          </button>
        </div>
      )}
      <div className="h-6" />
    </section>
  );
}
