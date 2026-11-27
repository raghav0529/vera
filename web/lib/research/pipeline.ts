/**
 * PULL pipeline orchestrator: sources -> read -> extract (cheap, parallel) -> verify -> reconcile
 * (strong, 1 call) -> score in code -> ResearchReport.
 *
 * Caching layers: (1) in-memory Map of finished reports, (2) public/data/research/{SYMBOL}.json
 * (served by the route; written when the FS is writable), (3) per-URL caches of parsed PDF text and
 * per-transcript extractions in web/.cache/research/, so re-runs never re-pay for the same call.
 */
import path from "node:path";
import type { Quarter, ResearchEvent, ResearchReport, SourceDoc } from "../types";
import { extractTranscript, type Extraction } from "./extract";
import { hasGemini, hasGroq, newUsage } from "./llm";
import { readPdf } from "./pdf";
import { reconcile, type Doc } from "./reconcile";
import { fetchSources, type QuarterTable } from "./sources";
import { PreLlmError, REPORT_DIR, limiter, readJson, writeJson } from "./util";

export type Emit = (e: ResearchEvent) => void;

const memory = new Map<string, ResearchReport>();
export const reportFile = (symbol: string) => path.join(REPORT_DIR, `${symbol}.json`);

const MEMORY_MAX = 50;
function remember(r: ResearchReport) {
  memory.delete(r.symbol); // re-insert so Map order == recency
  memory.set(r.symbol, r);
  while (memory.size > MEMORY_MAX) memory.delete(memory.keys().next().value as string);
}

export function readCachedReport(symbol: string): ResearchReport | null {
  const m = memory.get(symbol);
  if (m) {
    remember(m);
    return m;
  }
  const f = readJson<ResearchReport>(reportFile(symbol));
  if (f?.ledger) remember(f);
  return f?.ledger ? f : null;
}

export function storeReport(r: ResearchReport) {
  remember(r);
  writeJson(reportFile(r.symbol), r); // fails harmlessly on read-only FS (Vercel)
}

export function tableToQuarters(t: QuarterTable | null, url: string, maxQ = 8): Quarter[] {
  if (!t) return [];
  const g = (...labels: string[]) => {
    const k = labels.find((l) => l in t.rows);
    return k ? t.rows[k] : null;
  };
  const rev = g("Sales", "Revenue");
  const op = t.isBank ? null : g("Operating Profit");
  const pbt = g("Profit before tax");
  const pat = g("Net Profit");
  const out: Quarter[] = [];
  for (let i = t.quarters.length - 1; i >= 0 && out.length < maxQ; i--) {
    out.push({
      quarter: t.quarters[i],
      revenue: rev?.[i] ?? null,
      ebitda: op?.[i] ?? null,
      pbt: pbt?.[i] ?? null,
      pat: pat?.[i] ?? null,
      is_bank: t.isBank,
      basis: url.includes("/consolidated") ? "Consolidated" : "Standalone",
      filed: null,
      source: url,
    });
  }
  return out;
}

export async function runResearch(symbolIn: string, emit: Emit = () => {}): Promise<ResearchReport> {
  const symbol = symbolIn.toUpperCase();
  const t0 = Date.now();
  if (!hasGemini() && !hasGroq()) throw new Error("Research needs GEMINI_API_KEY — see .env.example");
  const usage = newUsage();
  const stage = (s: Extract<ResearchEvent, { type: "stage" }>["stage"], message: string, progress: number) =>
    emit({ type: "stage", stage: s, message, progress });

  stage("sources", `Finding ${symbol}'s earnings-call transcripts…`, 0.03);
  const bundle = await fetchSources(symbol);
  if (!bundle.transcripts.length)
    throw new PreLlmError(`No earnings-call transcripts found for ${symbol} (${bundle.name}); nothing primary to analyse.`, 404);
  const resultsSrc: SourceDoc = {
    id: "R",
    kind: "results",
    label: "Quarterly results (standardised from company filings)",
    url: bundle.screenerUrl,
  };
  const sources: SourceDoc[] = [
    ...bundle.transcripts.map(({ id, kind, label, url }) => ({ id, kind, label, url })),
    ...(bundle.annualReport ? [bundle.annualReport] : []),
    resultsSrc,
  ];
  stage("sources", `Found ${bundle.transcripts.length} transcripts for ${bundle.name}`, 0.08);

  // Read all PDFs in parallel
  let readN = 0;
  const pagesBy = await Promise.all(
    bundle.transcripts.map(async (t) => {
      stage("reading", `Reading ${t.label}…`, 0.1 + 0.1 * (readN / bundle.transcripts.length));
      try {
        const p = await readPdf(t.url);
        readN++;
        stage("reading", `Read ${t.label} (${p.length} pages)`, 0.1 + 0.15 * (readN / bundle.transcripts.length));
        return p;
      } catch (e) {
        readN++;
        stage("reading", `Skipping ${t.label}: ${(e as Error).message}`, 0.2);
        return null;
      }
    }),
  );
  const readable = bundle.transcripts.map((t, i) => ({ t, pages: pagesBy[i] })).filter((x) => x.pages);
  if (!readable.length) throw new PreLlmError(`Could not download any transcript PDF for ${symbol} (source hosts may be blocking this server).`, 502);

  // Extract per transcript, parallel, throttled (free-tier RPM)
  const gate = limiter(3);
  let extN = 0;
  const docs: Doc[] = (
    await Promise.all(
      readable.map(({ t, pages }, i) =>
        gate(async () => {
          stage("extracting", `Extracting promises from ${t.label}…`, 0.3 + 0.35 * (extN / readable.length));
          const isNewest = i === 0;
          let ex: Extraction;
          try {
            ex = await extractTranscript(t.url, t.label, pages!, isNewest, usage);
          } catch (e) {
            if (isNewest) throw e;
            stage("extracting", `Skipping ${t.label}: ${(e as Error).message}`, 0.5);
            return null;
          }
          extN++;
          stage(
            "extracting",
            `${t.label}: ${ex.promises.length} promises, ${ex.progress.length} progress notes (${ex.stats.dropped} unverifiable quotes dropped)`,
            0.3 + 0.35 * (extN / readable.length),
          );
          return { src: t, ex } as Doc;
        }),
      ),
    )
  ).filter((d): d is Doc => !!d);

  stage("reconciling", "Reconciling promises against reported numbers…", 0.72);
  const rec = await reconcile(bundle, docs, usage, resultsSrc);

  const newest = docs[0];
  const biz = newest.ex.business ?? docs.map((d) => d.ex.business).find(Boolean) ?? null;
  const pct = (x: string) => {
    const m = /(\d+(?:\.\d+)?)/.exec(x);
    return m ? Number(m[1]) : null;
  };
  const report: ResearchReport = {
    symbol,
    name: bundle.name,
    generatedAt: new Date().toISOString(),
    sources,
    business: {
      oneLiner: biz?.oneLiner || `${bundle.name} (business description not found in the latest transcript).`,
      segments: (biz?.segments ?? []).filter((s) => s.name).map((s) => ({ name: s.name, share: s.share ? pct(s.share) : null, note: s.note || null })),
      cite: biz?.quote ? { sourceId: newest.src.id, quote: biz.quote, page: biz.page || null } : null,
    },
    financials: {
      quarters: tableToQuarters(bundle.table, bundle.screenerUrl),
      note: bundle.table ? "Standardised quarterly figures (₹ crore) from the company's filings." : "Quarterly numbers unavailable.",
    },
    ledger: rec.ledger,
    guidance: rec.guidance,
    bullBear: rec.bullBear,
    cost: {
      calls: usage.calls,
      inputTokens: usage.inputTokens,
      outputTokens: usage.outputTokens,
      models: [...usage.models],
      cached: false,
      ms: Date.now() - t0,
    },
  };
  storeReport(report);
  stage("done", "Done", 1);
  return report;
}
