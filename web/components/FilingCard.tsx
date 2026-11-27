"use client";

import Link from "next/link";
import clsx from "clsx";
import { useState, type CSSProperties } from "react";
import { ArrowUpRight, Check, Sparkles } from "lucide-react";
import type { Company, Filing, PersonEnrichment } from "@/lib/types";
import { CATEGORY_LABEL, fmtClock, fmtDate, fmtPct, relTime, safeHref, tone } from "@/lib/format";
import { ResultsMini } from "./Results";
import { Term } from "./Term";
import { ExtLink, Monogram } from "./ui";

const toneText = (v: number) => (tone(v) === "up" ? "text-gain" : tone(v) === "down" ? "text-loss" : "text-ink-2");

const CHANGE_LABEL: Record<PersonEnrichment["change"], string> = {
  appointed: "Appointed",
  resigned: "Resigned",
  retired: "Retired",
  other: "Changed",
};

export function PersonBlock({ p }: { p: PersonEnrichment }) {
  const leaving = p.change === "resigned" || p.change === "retired";
  return (
    <div className="inset mt-3 px-3.5 py-3">
      <div className="flex items-center gap-2">
        <span className={clsx("chip", leaving ? "chip-amber" : "bg-card")}>{CHANGE_LABEL[p.change]}</span>
        <span className="min-w-0 truncate text-[12.5px] font-semibold text-ink-2">{p.role}</span>
      </div>
      <p className="mt-1.5 text-[15px] font-extrabold leading-snug">{p.name}</p>
      {p.bio ? (
        <p className="measure mt-0.5 text-[13.5px] leading-snug text-ink-2">{p.bio}</p>
      ) : (
        <p className="mt-0.5 text-[13.5px] text-ink-2">No public bio found in the filing.</p>
      )}
      {p.bioSource && (
        <ExtLink href={p.bioSource} className="mt-1 h-11 text-[13px]">
          Bio source
        </ExtLink>
      )}
    </div>
  );
}

function endsCleanly(s: string) {
  return /[.!?)"”’]$/.test(s.trim());
}

/** One filing in the Brief, as a card: who, what, why it matters, the numbers, and what to do next. */
export function FilingCard({
  filing,
  company,
  anchor,
  done,
  onToggleDone,
  style,
  className,
}: {
  filing: Filing;
  company?: Company;
  anchor: number;
  done?: boolean;
  onToggleDone?: (id: string) => void;
  style?: CSSProperties;
  className?: string;
}) {
  const [open, setOpen] = useState(false);
  const f = filing;
  const longSummary = f.summary.length > (f.why ? 110 : 180);
  const critical = f.tier === "critical";
  return (
    <article className={clsx("card px-4 pb-3 pt-4", done && "opacity-80", className)} style={style}>
      <header className="flex items-center gap-3">
        <Link href={`/company/${encodeURIComponent(f.symbol)}`} className="press flex min-w-0 flex-1 items-center gap-3 rounded-2xl" aria-label={`${f.symbol}, ${company?.name ?? "company page"}`}>
          <Monogram symbol={f.symbol} size={40} />
          <span className="min-w-0">
            <span className="fig block text-[15px] font-extrabold leading-tight text-ink">{f.symbol}</span>
            {company && <span className="block truncate text-[12.5px] font-medium text-ink-2">{company.name}</span>}
          </span>
        </Link>
        <span className="shrink-0 text-right">
          <time dateTime={f.time} title={`${fmtDate(f.time)} ${fmtClock(f.time)} IST`} className="block text-[12.5px] font-semibold text-ink-2">
            {relTime(f.time, anchor)}
          </time>
          {company?.price && (
            <span title="Share price change at the last close" className={clsx("fig block text-[12.5px] font-bold", toneText(company.price.chgPct))}>
              Stock {fmtPct(company.price.chgPct)}
            </span>
          )}
        </span>
      </header>

      <div className="mt-3 flex flex-wrap items-center gap-1.5">
        {critical && (
          <span className="chip chip-loss">
            <span className="h-1.5 w-1.5 rounded-full bg-loss" aria-hidden />
            <Term k="critical">Needs attention</Term>
          </span>
        )}
        <span className="chip">{CATEGORY_LABEL[f.category] ?? f.nseCategory}</span>

      </div>

      <h3 className="mt-2.5 text-[17px] font-extrabold leading-[1.3] text-ink">{f.title}</h3>

      {f.summary && (
        <div className="mt-1.5">
          <p className={clsx("measure text-[14.5px] leading-[1.5] text-ink-2", !open && longSummary && (f.why ? "line-clamp-2" : "line-clamp-3"))}>
            {f.summary}
            {open && !endsCleanly(f.summary) && "…"}
          </p>
          {longSummary && (
            <button onClick={() => setOpen((o) => !o)} aria-expanded={open} className="-ml-1 h-11 px-1 text-[13px] font-bold text-ink hover:underline">
              {open ? "Show less" : "Read the rest"}
            </button>
          )}
        </div>
      )}

      {f.why && (
        <div className="mt-2 flex gap-2.5 rounded-[var(--r-inner)] bg-mint/60 px-3.5 py-3">
          <Sparkles size={16} className="mt-[3px] shrink-0 text-gain" aria-hidden />
          <p className="measure text-[14px] leading-snug text-ink">
            <span className="font-extrabold">Why it matters: </span>
            {f.why}
          </p>
        </div>
      )}

      {f.enrich?.type === "results" && company?.results && <ResultsMini results={company.results} quarter={f.enrich.quarter} />}
      {f.enrich?.type === "person" && <PersonBlock p={f.enrich} />}

      <footer className="mt-3 flex items-center gap-1.5 border-t border-line pt-3">
        {safeHref(f.url) ? (
          <a href={safeHref(f.url)!} target="_blank" rel="noopener noreferrer" aria-label={`Open ${f.symbol} filing`} className="press btn btn-soft h-11 gap-1 px-3 text-[13px]">
            Filing <ArrowUpRight size={15} aria-hidden />
          </a>
        ) : (
          <span className="btn h-11 px-3.5 text-[13px] text-ink-2">No PDF</span>
        )}
        <Link href={`/research/${encodeURIComponent(f.symbol)}`} aria-label={`Check ${f.symbol} promises`} className="press btn btn-soft h-11 gap-1.5 px-3 text-[13px]">
          <Sparkles size={14} aria-hidden /> Promises
        </Link>
        {onToggleDone && (
          <button
            onClick={() => onToggleDone(f.id)}
            aria-pressed={!!done}
            className={clsx("press btn ml-auto h-11 gap-1.5 px-3.5 text-[13px]", done ? "btn-line text-ink-2" : "btn-ink")}
            aria-label={done ? `Untick ${f.symbol} filing` : `Tick off ${f.symbol} filing`}
          >
            <Check size={16} strokeWidth={2.75} aria-hidden />
            {done ? "Ticked off" : "Tick off"}
          </button>
        )}
      </footer>
    </article>
  );
}

/** One-line row for routine filings: monogram, title, age. Lives inside a grouped list card. */
export function FilingRow({ filing, anchor, showSymbol = true }: { filing: Filing; anchor: number; showSymbol?: boolean }) {
  const href = safeHref(filing.url);
  const body = (
    <>
      {showSymbol && <span className="fig w-[86px] shrink-0 truncate text-[12.5px] font-extrabold text-ink">{filing.symbol}</span>}
      <span className="min-w-0 flex-1 truncate text-[13.5px] text-ink-2">{filing.title}</span>
      <time dateTime={filing.time} className="fig shrink-0 text-[12px] font-semibold text-ink-2">
        {relTime(filing.time, anchor)}
      </time>
    </>
  );
  const cls = "flex min-h-[46px] items-center gap-3 px-4 py-2";
  if (!href) return <li className={cls}>{body}</li>;
  return (
    <li>
      <a href={href} target="_blank" rel="noopener noreferrer" className={clsx(cls, "press hover:bg-card-2")}>
        {body}
      </a>
    </li>
  );
}
