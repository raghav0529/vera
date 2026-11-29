"use client";

import clsx from "clsx";
import { useState } from "react";
import { ChevronDown } from "lucide-react";
import type { Quarter, ResultsBlock } from "@/lib/types";
import { fiscalQuarter, fmtCr, fmtPct, safeHref, shortQuarter, toneClass } from "@/lib/format";
import { Expand } from "./motion";
import { Term, type TermKey } from "./Term";
import { ExtLink } from "./ui";

type Metric = "revenue" | "ebitda" | "pbt" | "pat";
const METRICS: { key: Metric; label: string; term: TermKey }[] = [
  { key: "revenue", label: "Revenue", term: "revenue" },
  { key: "ebitda", label: "EBITDA", term: "ebitda" },
  { key: "pbt", label: "PBT", term: "pbt" },
  { key: "pat", label: "Profit (PAT)", term: "pat" },
];

function pct(a: number | null, b: number | null | undefined): number | null {
  if (a == null || b == null || b === 0) return null;
  // Growth off a negative base is meaningless as a %; show it as n/m.
  if (b < 0) return null;
  return ((a - b) / Math.abs(b)) * 100;
}

/** "up 16%", "down 3.2%", "flat". Whole numbers from 10% up, one decimal below. */
function moveWords(v: number): string {
  const a = Math.abs(v);
  if (a < 0.05) return "flat";
  const n = a >= 10 ? String(Math.round(a)) : a.toFixed(1);
  return `${v > 0 ? "up" : "down"} ${n}%`;
}

/**
 * The plain-English lead for a quarter: "Profit up 16% on last year, sales up 15%." Said before any table.
 * Uses the same year-on-year numbers the table shows.
 */
export function ResultsHeadline({ cur, ly, yoyPat, yoyRev, className }: { cur: Quarter; ly?: Quarter; yoyPat: number | null; yoyRev: number | null; className?: string }) {
  const tone = (v: number) => (Math.abs(v) < 0.05 ? "text-ink" : v > 0 ? "text-gain" : "text-loss");
  const turnedProfit = yoyPat == null && cur.pat != null && cur.pat > 0 && ly?.pat != null && ly.pat < 0;
  const turnedLoss = cur.pat != null && cur.pat < 0 && ly?.pat != null && ly.pat >= 0;
  return (
    <p className={clsx("text-title font-semibold text-ink", className)}>
      {turnedProfit ? (
        <>Back in profit after a loss a year ago</>
      ) : turnedLoss ? (
        <span className="text-loss">A loss, against a profit a year ago</span>
      ) : yoyPat != null ? (
        <>
          Profit <span className={tone(yoyPat)}>{moveWords(yoyPat)}</span> on last year
        </>
      ) : null}
      {yoyRev != null && (
        <>
          {yoyPat != null || turnedProfit || turnedLoss ? ", sales " : "Sales "}
          <span className={tone(yoyRev)}>{moveWords(yoyRev)}</span>
          {yoyPat == null && !turnedProfit && !turnedLoss && " on last year"}
        </>
      )}
      {yoyPat == null && yoyRev == null && !turnedProfit && !turnedLoss ? "No year-ago quarter to compare with yet." : "."}
    </p>
  );
}

/**
 * Headline results inside a filing card: the plain lead first, the full Revenue/EBITDA/PBT/PAT grid one tap away.
 */
export function ResultsMini({ results, quarter }: { results: ResultsBlock; quarter?: string }) {
  const [open, setOpen] = useState(false);
  const qs = results.quarters;
  let i = quarter ? qs.findIndex((q) => q.quarter === quarter) : 0;
  if (i < 0) i = 0;
  const cur = qs[i];
  if (!cur) return null;
  const prev = qs[i + 1];
  const ly = qs[i + 4];
  const useBlock = i === 0;
  const qoq = (m: Metric) => (useBlock && results.qoq ? results.qoq[m] : pct(cur[m], prev?.[m]));
  const yoy = (m: Metric) => (useBlock && results.yoy ? results.yoy[m] : pct(cur[m], ly?.[m]));
  const margin = (m: Metric) => (cur[m] != null && cur.revenue ? (cur[m]! / cur.revenue) * 100 : null);
  const stale = quarter && cur.quarter !== quarter;

  return (
    <div className="inset mt-3 px-3.5 pb-1 pt-3">
      <ResultsHeadline cur={cur} ly={ly} yoyPat={yoy("pat")} yoyRev={yoy("revenue")} />
      <p className="mt-1 text-label text-ink-2">
        <span className="fig">{fiscalQuarter(cur.quarter)}</span>, <Term k="consolidated">{cur.basis.toLowerCase()}</Term>
        {stale && <span className="text-amber">, latest parsed</span>}
      </p>
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-expanded={open}
        className="press -mx-1 mt-1 flex h-11 items-center gap-1.5 rounded-lg px-1 text-label font-semibold text-ink"
      >
        {open ? "Hide the numbers" : "Show the numbers"}
        <ChevronDown size={16} className={clsx("transition-transform duration-300", open && "rotate-180")} aria-hidden />
      </button>
      <Expand open={open}>
        <table className="w-full text-small">
          <thead>
            <tr className="text-meta leading-tight text-ink-3">
              <th className="pb-1.5 text-left align-bottom font-medium" scope="col">
                <Term k="crore">₹ crore</Term>
              </th>
              <th className="fig pb-1.5 text-right align-bottom font-medium" scope="col">
                {fiscalQuarter(cur.quarter)}
              </th>
              <th className="pb-1.5 text-right align-bottom font-medium" scope="col">
                <Term k="qoq">vs last quarter</Term>
              </th>
              <th className="pb-1.5 text-right align-bottom font-medium" scope="col">
                <Term k="yoy">vs last year</Term>
              </th>
            </tr>
          </thead>
          <tbody>
            {METRICS.map(({ key, label, term }) => {
              const v = cur[key];
              const lenderNA = key === "ebitda" && v == null && cur.is_bank;
              return (
                <tr key={key} className="border-t border-line">
                  <th scope="row" className="py-2 text-left text-label font-normal text-ink">
                    <Term k={term}>{label}</Term>
                  </th>
                  {lenderNA ? (
                    <td colSpan={3} className="py-2 text-right text-label text-ink-2">
                      n/a for lenders
                    </td>
                  ) : (
                    <>
                      <td className="fig py-2 text-right font-semibold">{fmtCr(v, { unit: false })}</td>
                      <td className={clsx("fig py-2 text-right", toneClass(qoq(key)))}>{fmtPct(qoq(key))}</td>
                      <td className={clsx("fig py-2 text-right font-medium", toneClass(yoy(key)))}>{fmtPct(yoy(key))}</td>
                    </>
                  )}
                </tr>
              );
            })}
          </tbody>
        </table>
        <div className="flex flex-wrap items-center gap-1.5 pb-2 pt-1.5">
          {margin("ebitda") != null && (
            <span className="chip bg-card text-ink-2">
              EBITDA <Term k="margin">margin</Term> <span className="fig text-ink">{margin("ebitda")!.toFixed(1)}%</span>
            </span>
          )}
          {margin("pat") != null && (
            <span className="chip bg-card text-ink-2">
              Profit <Term k="margin">margin</Term> <span className="fig text-ink">{margin("pat")!.toFixed(1)}%</span>
            </span>
          )}
          <ExtLink href={cur.source} className="ml-auto min-h-11 text-label">
            Source
          </ExtLink>
        </div>
      </Expand>
    </div>
  );
}

/** Five-quarter table, oldest to newest so the eye reads the trend left to right. The latest column is lifted. */
export function ResultsTable({ quarters }: { quarters: Quarter[] }) {
  const q0 = quarters[0];
  const ly = quarters[4];
  const qs = [...quarters].slice(0, 5).reverse();
  if (qs.length === 0) return null;
  const rows: { label: ReactLabel; get: (q: Quarter) => string; sub?: boolean }[] = [
    { label: { k: "revenue", t: "Revenue" }, get: (q) => fmtCr(q.revenue, { unit: false }) },
    {
      label: { k: "ebitda", t: "EBITDA" },
      get: (q) => (q.ebitda == null && q.is_bank ? "n/a" : fmtCr(q.ebitda, { unit: false })),
    },
    {
      label: { k: "margin", t: "Margin" },
      sub: true,
      get: (q) => (q.ebitda != null && q.revenue ? `${((q.ebitda / q.revenue) * 100).toFixed(1)}%` : ""),
    },
    { label: { k: "pbt", t: "PBT" }, get: (q) => fmtCr(q.pbt, { unit: false }) },
    { label: { k: "pat", t: "Profit", s: "PAT" }, get: (q) => fmtCr(q.pat, { unit: false }) },
    {
      label: { k: "margin", t: "Margin" },
      sub: true,
      get: (q) => (q.pat != null && q.revenue ? `${((q.pat / q.revenue) * 100).toFixed(1)}%` : ""),
    },
  ];
  const last = qs.length - 1;
  const latestCell = "bg-card-2";
  return (
    <div>
      {q0 && <ResultsHeadline cur={q0} ly={ly} yoyPat={pct(q0.pat, ly?.pat)} yoyRev={pct(q0.revenue, ly?.revenue)} className="px-4 pb-1 pt-2" />}
      {q0 && ly && (
        <p className="px-4 pb-2 text-label text-ink-2">
          {shortQuarter(q0.quarter)} against {shortQuarter(ly.quarter)}, <Term k="consolidated">{q0.basis.toLowerCase()}</Term>
        </p>
      )}
      <div className="no-scrollbar overflow-x-auto">
        <table className="w-full border-separate border-spacing-0 text-label">
          <thead>
            <tr className="text-meta text-ink-3">
              <th className="border-b border-line py-0 pl-4 text-left align-middle font-medium" scope="col">
                <Term k="crore">₹ crore</Term>
              </th>
              {qs.map((q, i) => (
                <th key={q.quarter} scope="col" className={clsx("fig border-b border-line p-0 text-right align-middle font-medium", i === last && latestCell, i === last && "text-ink-2", i === last && "pr-1")}>
                  {safeHref(q.source) ? (
                    <a
                      href={safeHref(q.source)!}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex min-h-11 items-center whitespace-nowrap px-1 underline decoration-line-strong underline-offset-4 hover:decoration-current"
                      title={`${q.basis} source filing`}
                    >
                      {shortQuarter(q.quarter)}
                    </a>
                  ) : (
                    <span className="inline-flex min-h-11 items-center whitespace-nowrap px-1">{shortQuarter(q.quarter)}</span>
                  )}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map((r, ri) => (
              <tr key={ri}>
                <th
                  scope="row"
                  className={clsx(
                    "pl-4 pr-1 text-left font-normal",
                    r.sub ? "pb-2 text-meta text-ink-2" : "pt-2 text-label text-ink",
                    !r.sub && ri > 0 && "border-t border-line",
                  )}
                >
                  <Term k={r.label.k}>{r.label.t}</Term>
                  {r.label.s && <span className="block text-meta leading-tight text-ink-2">{r.label.s}</span>}
                </th>
                {qs.map((q, i) => (
                  <td
                    key={q.quarter}
                    className={clsx(
                      "fig px-1.5 text-right",
                      r.sub ? "pb-2 text-meta text-ink-2" : "pt-2 text-label font-medium text-ink",
                      !r.sub && ri > 0 && "border-t border-line",
                      i === last && latestCell,
                      i === last && "pr-2.5",
                      i === last && !r.sub && "font-semibold",
                    )}
                  >
                    {r.get(q)}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {q0 && ly && (
        <p className="border-t border-line px-4 pb-3.5 pt-3 text-label leading-relaxed text-ink-2">
          <Term k="yoy">Against a year earlier</Term>: revenue{" "}
          <span className={clsx("fig font-semibold", toneClass(pct(q0.revenue, ly.revenue)))}>{fmtPct(pct(q0.revenue, ly.revenue))}</span>
          {q0.ebitda != null && ly.ebitda != null && (
            <>
              , EBITDA <span className={clsx("fig font-semibold", toneClass(pct(q0.ebitda, ly.ebitda)))}>{fmtPct(pct(q0.ebitda, ly.ebitda))}</span>
            </>
          )}
          , profit <span className={clsx("fig font-semibold", toneClass(pct(q0.pat, ly.pat)))}>{fmtPct(pct(q0.pat, ly.pat))}</span>. Tap a quarter for its
          source filing.
        </p>
      )}
    </div>
  );
}

type ReactLabel = { k: TermKey; t: string; s?: string };

/** Latest-quarter PAT YoY, or null. */
export function patYoY(results: ResultsBlock | null): number | null {
  if (!results) return null;
  if (results.yoy?.pat != null) return results.yoy.pat;
  return pct(results.quarters[0]?.pat ?? null, results.quarters[4]?.pat ?? null);
}
