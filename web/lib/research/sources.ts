/**
 * Source discovery. Screener.in is used purely as an index of PRIMARY documents (links to the
 * company's own concall transcripts / annual reports filed on BSE/NSE) and of the standardised
 * quarterly numbers taken from the company's filings. No news, no broker content.
 */
import * as cheerio from "cheerio";
import type { SourceDoc } from "../types";
import { PreLlmError, UA, safeSourceUrl } from "./util";

export interface QuarterTable {
  quarters: string[]; // "Sep 2026" … oldest first (as on screener)
  rows: Record<string, (number | null)[]>; // label -> values aligned with quarters
  isBank: boolean;
}

export interface SourceBundle {
  symbol: string;
  name: string;
  screenerUrl: string;
  transcripts: (SourceDoc & { period: string; fq: string })[]; // T1 = newest
  annualReport: SourceDoc | null;
  table: QuarterTable | null;
}

const MONTHS = ["jan", "feb", "mar", "apr", "may", "jun", "jul", "aug", "sep", "oct", "nov", "dec"];

/** Indian fiscal quarter that a call held in `Mon YYYY` talks about (FY ends in March). */
export function fiscalQuarterOfCall(period: string): string {
  const m = /([A-Za-z]{3})[a-z]*\s+(\d{4})/.exec(period);
  if (!m) return period;
  const mo = MONTHS.indexOf(m[1].toLowerCase()) + 1;
  const y = parseInt(m[2], 10);
  if (mo < 1) return period;
  const fy = (n: number) => `FY${String(n).slice(-2)}`;
  if (mo >= 4 && mo <= 6) return `Q4 ${fy(y)}`; // Apr–Jun call = Q4 of FY ending that March
  if (mo >= 7 && mo <= 9) return `Q1 ${fy(y + 1)}`;
  if (mo >= 10) return `Q2 ${fy(y + 1)}`;
  return `Q3 ${fy(y)}`; // Jan–Mar
}

const num = (s: string): number | null => {
  const t = s.replace(/[,%\s]/g, "");
  if (!t) return null;
  const v = Number(t);
  return Number.isFinite(v) ? v : null;
};

function parseTable($: cheerio.CheerioAPI): QuarterTable | null {
  const t = $("#quarters table").first();
  if (!t.length) return null;
  const quarters = t
    .find("thead th")
    .map((_, th) => $(th).text().trim())
    .get()
    .slice(1);
  const rows: Record<string, (number | null)[]> = {};
  t.find("tbody tr").each((_, tr) => {
    const tds = $(tr).find("td");
    const label = $(tds[0]).text().replace(/[+\u00a0]/g, " ").replace(/\s+/g, " ").trim();
    if (!label) return;
    rows[label] = tds
      .slice(1)
      .map((_, td) => num($(td).text()))
      .get();
  });
  const isBank = "Financing Profit" in rows || ("Revenue" in rows && !("Sales" in rows));
  return { quarters, rows, isBank };
}

export async function fetchSources(symbol: string): Promise<SourceBundle> {
  let html: string | null = null;
  let screenerUrl = "";
  let status = 0;
  for (const p of ["consolidated/", ""]) {
    const url = `https://www.screener.in/company/${encodeURIComponent(symbol)}/${p}`;
    const r = await fetch(url, { headers: { "User-Agent": UA }, signal: AbortSignal.timeout(30_000) }).catch(() => null);
    status = r?.status ?? 0;
    if (r?.ok) {
      const t = await r.text();
      if (t.includes('id="quarters"') || t.includes("documents")) {
        html = t;
        screenerUrl = url;
        // consolidated pages without quarterly data are rare; fall through only when empty
        if (t.includes('id="quarters"')) break;
      }
    }
  }
  if (!html) {
    throw status === 404
      ? new PreLlmError(`No company found for symbol "${symbol}" on the source index (is it an NSE ticker?).`, 404)
      : new PreLlmError(`Could not load the source index for ${symbol} (HTTP ${status || "network error"}).`, 502);
  }
  const $ = cheerio.load(html);
  const name =
    $("h1 span.min-width-0").first().text().trim() || $("h1").first().text().replace(/\s+/g, " ").trim() || symbol;

  const transcripts: SourceBundle["transcripts"] = [];
  $(".documents.concalls li").each((_, li) => {
    if (transcripts.length >= 4) return;
    const $li = $(li);
    // Only real links: a "Transcript" chip that is a <div> means the transcript is not published yet.
    const a = $li.find("a").filter((_, el) => $(el).text().trim() === "Transcript").first();
    const href = safeSourceUrl(a.attr("href") ?? "")?.href;
    if (!href) return;
    const period = $li.find("div.ink-600, div").first().text().trim().slice(0, 12);
    const fq = fiscalQuarterOfCall(period);
    const id = `T${transcripts.length + 1}`;
    transcripts.push({ id, kind: "transcript", label: `${fq} call (${period})`, url: href, period, fq });
  });

  let annualReport: SourceDoc | null = null;
  const ar = $(".documents.annual-reports li a").first();
  const arHref = safeSourceUrl(ar.attr("href") ?? "")?.href;
  if (arHref) {
    annualReport = {
      id: "AR1",
      kind: "annual_report",
      label: `Annual report ${ar.text().replace(/\s+/g, " ").trim().slice(0, 30)}`.trim(),
      url: arHref,
    };
  }
  return { symbol, name, screenerUrl, transcripts, annualReport, table: parseTable($) };
}

const FOUND_TTL_MS = 10 * 60 * 1000;
const MISSING_TTL_MS = 60 * 60 * 1000;
const LOOKUPS_MAX = 500;
const lookups = new Map<string, { at: number; ttl: number; p: Promise<SourceBundle> }>();

/**
 * The ticker check that runs BEFORE a live run is admitted: the company must exist on the index and have at least
 * one published transcript, else a PreLlmError (404 unknown/nothing to analyse, 502 index unreachable).
 * Memoised per symbol, including definite misses, so repeated bad lookups cost neither quota nor scrapes.
 */
export function findSources(symbol: string): Promise<SourceBundle> {
  const now = Date.now();
  const prev = lookups.get(symbol);
  if (prev && now - prev.at < prev.ttl) return prev.p;

  const entry = {
    at: now,
    ttl: FOUND_TTL_MS,
    p: fetchSources(symbol).then((b) => {
      if (!b.transcripts.length)
        throw new PreLlmError(`No earnings-call transcripts found for ${symbol} (${b.name}); nothing primary to analyse.`, 404);
      return b;
    }),
  };
  entry.p.catch((e) => {
    // remember only a definite "not there"; network/HTTP trouble may clear up on the next try
    if (e instanceof PreLlmError && e.status === 404) entry.ttl = MISSING_TTL_MS;
    else if (lookups.get(symbol) === entry) lookups.delete(symbol);
  });
  lookups.delete(symbol);
  lookups.set(symbol, entry);
  while (lookups.size > LOOKUPS_MAX) lookups.delete(lookups.keys().next().value as string);
  return entry.p;
}
