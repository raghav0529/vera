/**
 * Shared data contract for VERA.
 *
 * PUSH side: `Snapshot` is produced by the Python pipeline (pipeline/build_snapshot.py) and served
 * statically at /data/snapshot.json. The frontend never scrapes anything itself.
 *
 * PULL side: `ResearchReport` is produced on demand by /api/research/[symbol] (Gemini over the
 * company's own transcripts/annual reports), cached at /data/research/{SYMBOL}.json for demo tickers.
 *
 * All money values are in ₹ crore. All percentages are plain numbers (12.5 means 12.5%).
 */

// ───────────────────────────── PUSH ─────────────────────────────

export type Category =
  | "results"
  | "M&A"
  | "fund_raise"
  | "management_change"
  | "litigation"
  | "insider_trading"
  | "earnings_call"
  | "investor_meetings"
  | "credit_rating"
  | "dividend"
  | "bonus_split"
  | "capex"
  | "press_release"
  | "postal_ballot"
  | "agm_egm"
  | "pledging"
  | "unclassified";

/** critical = interrupt me; notable = show in digest; routine = collapsed under "buried". */
export type Tier = "critical" | "notable" | "routine";

export interface Quarter {
  quarter: string; // "Sep 2026"
  revenue: number | null;
  ebitda: number | null; // null for banks/lenders (not meaningful) or when not derivable
  pbt: number | null;
  pat: number | null;
  is_bank: boolean;
  basis: "Consolidated" | "Standalone";
  filed: string | null;
  source: string; // link to the NSE filing (iXBRL)
}

export interface Change {
  revenue: number | null; // % change
  ebitda: number | null;
  pbt: number | null;
  pat: number | null;
}

export interface ResultsBlock {
  quarters: Quarter[]; // newest first, up to 5 (so YoY is possible)
  qoq: Change | null; // quarters[0] vs quarters[1]
  yoy: Change | null; // quarters[0] vs quarters[4]
  margins: { ebitda: number | null; pat: number | null }; // latest quarter, % of revenue
}

export interface PriceBlock {
  asOf: string; // ISO date of last EOD bar
  close: number;
  chgPct: number; // last day % change
  volume: number;
  volAvg20: number; // average volume over the 20 sessions BEFORE the last one
  volRatio: number; // volume / volAvg20
  high52: number | null;
  low52: number | null;
  spark: number[]; // last ~60 closes, oldest first
  history: { d: string; c: number; v: number }[]; // last ~60 sessions, oldest first — lets the client re-evaluate custom thresholds on past days
}

export interface Company {
  symbol: string;
  name: string;
  sector: string;
  price: PriceBlock | null;
  results: ResultsBlock | null;
}

export interface PersonEnrichment {
  type: "person";
  name: string;
  role: string; // "CFO"
  change: "appointed" | "resigned" | "retired" | "other";
  bio: string | null; // short professional background, if found
  bioSource: string | null;
}

export interface ResultsEnrichment {
  type: "results";
  quarter: string; // which quarter the filing reports
}

export interface Filing {
  id: string; // NSE seq_id
  symbol: string;
  time: string; // ISO 8601 with +05:30 offset
  category: Category;
  nseCategory: string; // NSE's own label, e.g. "Outcome of Board Meeting"
  title: string; // short, human headline (<= 90 chars)
  summary: string; // 1–2 sentence plain summary (from NSE's text; may be LLM-tightened)
  why: string | null; // "why should I care" one-liner — only for critical/notable, may be null
  importance: number; // 0–100, used for ranking within tiers
  tier: Tier;
  url: string; // the filing PDF
  enrich: PersonEnrichment | ResultsEnrichment | null;
}

export interface Snapshot {
  generatedAt: string; // ISO
  window: { from: string; to: string }; // range of filings included (ISO dates)
  companies: Company[];
  filings: Filing[]; // newest first
  stats: { filings: number; critical: number; notable: number; routine: number; llmCalls: number };
}

/** Client-side alert rules (stored in localStorage). Defaults suggested in the UI. */
export interface AlertRules {
  volumeMultiple: number; // default 2
  priceMovePct: number; // default 4
  categories: Category[]; // default ["results","M&A","management_change","litigation","fund_raise","credit_rating","pledging"]
}

// ───────────────────────────── PULL ─────────────────────────────

export interface SourceDoc {
  id: string; // "T1".."T4" transcripts, "AR1" annual report
  kind: "transcript" | "annual_report" | "results";
  label: string; // "Q2 FY27 earnings call (Oct 2026)"
  url: string;
}

/** A pinpointed piece of evidence. Every claim in the report should carry at least one. */
export interface Cite {
  sourceId: string;
  quote: string; // verbatim or near-verbatim, <= 40 words
  page?: number | null;
}

export type Outcome = "delivered" | "partial" | "missed" | "pending" | "unverifiable";

export interface Promise {
  id: string;
  madeIn: string; // quarter/period the promise was made, e.g. "Q4 FY26"
  topic: string; // "Revenue growth", "EBITDA margin", "Capex", "New capacity"
  claim: string; // what management said, in plain words
  target: string | null; // "mid-teens growth", "18–20% margin", "₹5,000 cr"
  dueBy: string | null; // when it should have been delivered by
  outcome: Outcome;
  actual: string | null; // what actually happened, with the number
  assessment: string; // one sentence: why this outcome
  said: Cite; // where they promised it
  evidence: Cite[]; // where the delivery/miss shows up (later transcript or results)
}

export interface ResearchReport {
  symbol: string;
  name: string;
  generatedAt: string;
  sources: SourceDoc[];
  business: {
    oneLiner: string; // what the company does, one sentence
    segments: { name: string; share: number | null; note: string | null }[]; // share = % of revenue
    cite: Cite | null;
  };
  financials: {
    quarters: Quarter[]; // reused from results data where available
    note: string | null;
  };
  ledger: {
    promises: Promise[];
    scorecard: { delivered: number; partial: number; missed: number; pending: number; unverifiable: number };
    credibility: number; // 0–100, how reliably management delivers on what it says
    verdict: string; // two sentences max: the narrative-vs-numbers takeaway
  };
  guidance: { topic: string; statement: string; cite: Cite }[]; // current forward guidance (latest call)
  bullBear: { bull: { point: string; cite: Cite }[]; bear: { point: string; cite: Cite }[] };
  cost: { calls: number; inputTokens: number; outputTokens: number; models: string[]; cached: boolean; ms: number };
}

/** /api/research/[symbol]?stream=1 emits Server-Sent Events, each `data:` line is one of these. */
export type ResearchEvent =
  | { type: "stage"; stage: "sources" | "reading" | "extracting" | "reconciling" | "done"; message: string; progress: number }
  | { type: "result"; report: ResearchReport }
  | { type: "error"; message: string };
