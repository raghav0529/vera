"use client";

import Link from "next/link";
import clsx from "clsx";
import { useState, type CSSProperties } from "react";
import { ArrowUpRight, Check } from "lucide-react";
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
    <div className="inset mt-3 px-3 py-2.5">
      <div className="flex items-center gap-2">
        <span className={clsx("chip", leaving ? "chip-amber" : "bg-card")}>{CHANGE_LABEL[p.change]}</span>
        <span className="min-w-0 text-label font-semibold text-ink-2">{p.role}</span>
      </div>
      <p className="mt-1.5 text-body font-semibold">{p.name}</p>
      {p.bio ? (
        <p className="measure mt-0.5 text-small text-ink-2">{p.bio}</p>
      ) : (
        <p className="mt-0.5 text-small text-ink-2">No public bio found in the filing.</p>
      )}
      {p.bioSource && (
        <ExtLink href={p.bioSource} className="mt-1 min-h-11 text-label">
          Bio source
        </ExtLink>
      )}
    </div>
  );
}

function endsCleanly(s: string) {
  return /[.!?)"”’]$/.test(s.trim());
}

/**
 * One filing in the Brief, as a row. Render several inside one `.sheet.rows`; the row has no surface of its own.
 * Who, what, why it matters, the numbers, and what to do next.
 */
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
  const longSummary = f.summary.length > 110;
  const critical = f.tier === "critical";
  return (
    <article className={clsx("px-4 py-3.5", done && "opacity-80", className)} style={style}>
      <header className="flex items-center gap-3">
        <Link href={`/company/${encodeURIComponent(f.symbol)}`} className="press flex min-w-0 flex-1 items-center gap-3 rounded-lg" aria-label={`${f.symbol}, ${company?.name ?? "company page"}`}>
          <Monogram symbol={f.symbol} size={32} />
          <span className="min-w-0">
            <span className="fig block text-small font-semibold leading-tight text-ink">{f.symbol}</span>
            {company && <span className="block truncate text-label text-ink-2">{company.name}</span>}
          </span>
        </Link>
        <span className="shrink-0 text-right">
          <time dateTime={f.time} title={`${fmtDate(f.time)} ${fmtClock(f.time)} IST`} className="block text-label text-ink-3">
            {relTime(f.time, anchor)}
          </time>
          {company?.price && (
            <span title="Share price change at the last close" className={clsx("fig block text-label font-semibold", toneText(company.price.chgPct))}>
              {fmtPct(company.price.chgPct)}
            </span>
          )}
        </span>
      </header>

      <div className="mt-2.5 flex flex-wrap items-center gap-1.5">
        {critical && (
          <span className="chip chip-loss">
            <span className="h-1.5 w-1.5 rounded-full bg-loss" aria-hidden />
            <Term k="critical">Needs attention</Term>
          </span>
        )}
        <span className="chip">{CATEGORY_LABEL[f.category] ?? f.nseCategory}</span>
      </div>

      <h3 className="mt-2 text-title font-semibold text-ink">{f.title}</h3>

      {f.summary && (
        <div className="mt-1">
          <p className={clsx("measure text-small text-ink-2", !open && longSummary && "line-clamp-2")}>
            {f.summary}
            {open && !endsCleanly(f.summary) && "…"}
          </p>
          {longSummary && (
            <button onClick={() => setOpen((o) => !o)} aria-expanded={open} className="press -ml-1 min-h-11 px-1 text-small font-medium text-accent hover:underline">
              {open ? "Show less" : "Read the rest"}
            </button>
          )}
        </div>
      )}

      {f.why && (
        <div className={clsx("inset px-3 py-2.5", !(f.summary && longSummary) && "mt-2")}>
          <p className="measure text-small text-ink">
            <span className="text-label font-semibold">Why it matters </span>
            {f.why}
          </p>
        </div>
      )}

      {f.enrich?.type === "results" && company?.results && <ResultsMini results={company.results} quarter={f.enrich.quarter} />}
      {f.enrich?.type === "person" && <PersonBlock p={f.enrich} />}

      <footer className="mt-3 flex flex-wrap items-center gap-2">
        {safeHref(f.url) ? (
          <a href={safeHref(f.url)!} target="_blank" rel="noopener noreferrer" aria-label={`Open ${f.symbol} filing`} className="press btn btn-line gap-1 px-3">
            Filing <ArrowUpRight size={14} aria-hidden />
          </a>
        ) : (
          <span className="btn px-3 text-ink-2">No PDF</span>
        )}
        <Link href={`/research/${encodeURIComponent(f.symbol)}`} aria-label={`Check ${f.symbol} promises`} className="press btn btn-line px-3">
          Promises
        </Link>
        {onToggleDone && (
          <button
            onClick={() => onToggleDone(f.id)}
            aria-pressed={!!done}
            className={clsx("press btn ml-auto gap-1.5 px-3", done ? "btn-line text-ink-2" : "btn-primary")}
            aria-label={done ? `Untick ${f.symbol} filing` : `Tick off ${f.symbol} filing`}
          >
            <Check size={16} strokeWidth={2.5} aria-hidden />
            {done ? "Ticked off" : "Tick off"}
          </button>
        )}
      </footer>
    </article>
  );
}

/** One-line row for routine filings: ticker, title, age. Lives inside a `.rows` list. */
export function FilingRow({ filing, anchor, showSymbol = true }: { filing: Filing; anchor: number; showSymbol?: boolean }) {
  const href = safeHref(filing.url);
  const body = (
    <>
      {showSymbol && <span className="fig w-20 shrink-0 truncate text-label font-semibold text-ink">{filing.symbol}</span>}
      <span className="min-w-0 flex-1 truncate text-small text-ink-2">{filing.title}</span>
      <time dateTime={filing.time} className="fig shrink-0 text-label text-ink-3">
        {relTime(filing.time, anchor)}
      </time>
    </>
  );
  const cls = "flex min-h-11 items-center gap-3 px-4 py-2";
  if (!href) return <li className={cls}>{body}</li>;
  return (
    <li>
      <a href={href} target="_blank" rel="noopener noreferrer" className={clsx(cls, "press hover:bg-card")}>
        {body}
      </a>
    </li>
  );
}
