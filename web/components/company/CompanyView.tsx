"use client";

import Link from "next/link";
import clsx from "clsx";
import { useState } from "react";
import { ArrowUpRight, BellRing, ChartColumn, FileText, Sparkles } from "lucide-react";
import type { Company, Filing } from "@/lib/types";
import { useSnapshot } from "@/lib/snapshot";
import { useLocalStore } from "@/lib/local-store";
import { rulesStore } from "@/lib/prefs";
import { CATEGORY_LABEL, fiscalQuarter, fmtDate, fmtMultiple, fmtPrice, fmtVolume, normaliseSymbol, relTime, safeHref } from "@/lib/format";
import { PriceChart } from "../PriceChart";
import { ResultsTable } from "../Results";
import { CountUp } from "../motion";
import { Term } from "../Term";
import { ErrorBlock, LoadingBlock, Monogram, PageHeader, PctChip, rise, SampleBadge, SectionLabel } from "../ui";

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
        <PageHeader back={{ href: "/portfolio", label: "Portfolio" }} eyebrow="Not in your portfolio" title={<span className="fig">{symbol}</span>} />
        <p className="measure px-4 pt-2 text-[15px] text-ink-2">VERA tracks filings and prices for your 18 holdings. You can still research any NSE company.</p>
        <div className="px-4">
          <ResearchCTA symbol={symbol} />
        </div>
      </>
    );
  }
  const filings = snap.data.filings.filter((f) => f.symbol === symbol);
  const hasResults = !!c.results && c.results.quarters.length > 0;

  return (
    <>
      <PageHeader back={{ href: "/portfolio", label: "Portfolio" }} right={snap.sample ? <SampleBadge /> : undefined}>
        <div className="rise mt-5 flex items-center gap-3" style={rise(0)}>
          <Monogram symbol={c.symbol} size={48} />
          <div className="min-w-0">
            <h1 className="text-[22px] font-extrabold leading-[1.15]">{c.name}</h1>
            <p className="text-[13px] font-semibold text-ink-2">
              <span className="fig text-ink">{c.symbol}</span>, {c.sector}
            </p>
          </div>
        </div>
        {c.price && (
          <div className="rise mt-5" style={rise(1)}>
            <p className="flex flex-wrap items-center gap-x-3 gap-y-1">
              <span className="figure-xl text-[44px]">
                ₹<CountUp value={c.price.close} format={fmtPrice} />
              </span>
              <PctChip value={c.price.chgPct} digits={2} className="!h-7 !text-[13.5px]" />
            </p>
            <p className="mt-1.5 text-[13px] font-semibold text-ink-2">
              Closing price on {fmtDate(c.price.asOf)}
            </p>
          </div>
        )}
      </PageHeader>

      <div className="space-y-3 px-4 pt-5">
        {c.price && (
          <section className="hero rise pb-4 pt-5" style={rise(2)} aria-label="Price">
            <PriceChart price={c.price} volMultiple={rules.volumeMultiple} />
          </section>
        )}
        {c.price && <Stats c={c} />}

        <nav aria-label="Jump to" className="rise flex justify-around px-2 pt-2" style={rise(4)}>
          {hasResults && <QuickAction href="#results" label="Results" Icon={ChartColumn} />}
          <QuickAction href="#filings" label="Filings" Icon={FileText} />
          <QuickAction href="/alerts" label="Alert rule" Icon={BellRing} />
        </nav>

        <div className="rise pt-2" style={rise(5)}>
          <ResearchCTA symbol={c.symbol} />
        </div>
      </div>

      {hasResults && (
        <section aria-label="Quarterly results">
          <SectionLabel id="results" right={`${c.results!.quarters[0].basis}, ${fiscalQuarter(c.results!.quarters[0].quarter)}`}>
            Results
          </SectionLabel>
          <div className="card mx-4 overflow-hidden pt-2">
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
    <Link href={href} className="press flex w-[72px] flex-col items-center gap-1.5 text-[12px] font-bold text-ink">
      <span className="qa">
        <Icon size={20} aria-hidden />
      </span>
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
  return (
    <dl className="rise grid grid-cols-2 gap-3" style={rise(3)}>
      <div className="card px-4 py-3.5">
        <dt className="text-[12.5px] font-semibold text-ink-2">
          Trading <Term k="volume">volume</Term>
        </dt>
        <dd className="mt-1">
          <span className={clsx("fig text-[24px] font-extrabold", p.volRatio >= 2 && "text-amber")}>{fmtMultiple(p.volRatio)}</span>
          <span className="fig ml-1.5 text-[12.5px] font-semibold text-ink-2">{fmtVolume(p.volume)}</span>
          <span className="mt-0.5 block text-[12.5px] font-semibold text-ink-2">{volWords(p.volRatio)}</span>
        </dd>
      </div>
      <div className="card px-4 py-3.5">
        <dt className="text-[12.5px] font-semibold text-ink-2">
          <Term k="range52">52-week range</Term>
        </dt>
        {range != null ? (
          <dd className="mt-3">
            <div className="relative h-1.5 rounded-full bg-card-2">
              <span className="absolute inset-y-0 left-0 rounded-full bg-gain/30" style={{ width: `${Math.min(1, Math.max(0, range)) * 100}%` }} />
              <span
                className="absolute top-1/2 h-3.5 w-3.5 -translate-y-1/2 rounded-full border-[3px] border-card bg-ink shadow"
                style={{ left: `calc(${Math.min(1, Math.max(0, range)) * 100}% - 7px)` }}
              />
            </div>
            <div className="fig mt-2 flex justify-between text-[12px] font-semibold text-ink-2">
              <span>{fmtPrice(p.low52)}</span>
              <span>{fmtPrice(p.high52)}</span>
            </div>
            <span className="mt-0.5 block text-[12.5px] font-semibold text-ink-2">{range < 0.2 ? "Near the year’s low" : range > 0.8 ? "Near the year’s high" : "Mid-range"}</span>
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
    <div className="feature mt-2 flex items-center gap-4 px-5 py-5">
      <div className="min-w-0 flex-1">
        <p className="text-[17px] font-extrabold leading-snug text-ink">Check management’s promises</p>
        <p className="mt-1 text-[13px] leading-snug text-ink-2">The last four earnings calls, checked against what was delivered.</p>
        <Link href={`/research/${encodeURIComponent(symbol)}`} className="press btn btn-ink mt-3.5">
          <Sparkles size={15} aria-hidden /> Check promises
        </Link>
      </div>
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
        <p className="card mx-4 px-4 py-4 text-[15px] text-ink-2">No filings in this window.</p>
      ) : (
        <ul className="card mx-4 overflow-hidden">
          {list.map((f) => {
            const href = safeHref(f.url);
            return (
              <li key={f.id} className="flex items-start gap-3 border-b border-line px-4 py-3.5 last:border-b-0">
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-1.5">
                    {f.tier === "critical" && (
                      <span className="chip chip-loss">
                        <Term k="critical">Needs attention</Term>
                      </span>
                    )}
                    <span className="chip">{CATEGORY_LABEL[f.category]}</span>
                    <time dateTime={f.time} className="text-[12px] font-semibold text-ink-2">
                      {relTime(f.time, anchor)}
                    </time>
                  </div>
                  <p className={clsx("mt-1.5 text-[14.5px] leading-snug", f.tier === "routine" ? "font-medium text-ink-2" : "font-bold text-ink", f.tier === "critical" && "font-extrabold")}>
                    {f.title}
                  </p>
                  {f.why && <p className="measure mt-1 text-[13px] leading-snug text-ink-2">{f.why}</p>}
                </div>
                {href && (
                  <a href={href} target="_blank" rel="noopener noreferrer" className="press -mr-1 flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-card-2 text-ink-2 hover:text-ink">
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
