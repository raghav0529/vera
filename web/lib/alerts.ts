import type { AlertRules, Company, Filing } from "./types";

/** Minimum sessions of history before a day's volume can be compared to "usual". */
const MIN_LOOKBACK = 5;
const LOOKBACK = 20;

export interface MoveHit {
  symbol: string;
  name: string;
  date: string; // YYYY-MM-DD
  close: number;
  chgPct: number;
  volRatio: number;
  price: boolean; // breached the price threshold
  volume: boolean; // breached the volume threshold
}

export interface Calibration {
  sessions: string[]; // evaluable session dates, oldest first
  perSession: number[]; // move hits per session, aligned with `sessions`
  moveHits: number;
  filingHits: number; // category-matched filings in the snapshot window
  filingDays: number; // span of the snapshot window in days
  perWeek: number; // move hits per 5 sessions
  loudest: { symbol: string; count: number } | null;
  level: "quiet" | "balanced" | "noisy";
}

/** Re-evaluate the user's thresholds over every past session in each company's EOD history. */
export function scanMoves(companies: Company[], rules: AlertRules): MoveHit[] {
  const hits: MoveHit[] = [];
  for (const c of companies) {
    const h = c.price?.history;
    if (!h || h.length < MIN_LOOKBACK + 1) continue;
    for (let i = MIN_LOOKBACK; i < h.length; i++) {
      const prev = h[i - 1].c;
      if (!prev) continue;
      const chgPct = (h[i].c / prev - 1) * 100;
      const from = Math.max(0, i - LOOKBACK);
      let sum = 0;
      let n = 0;
      for (let j = from; j < i; j++) {
        if (h[j].v > 0) {
          sum += h[j].v;
          n++;
        }
      }
      const avg = n ? sum / n : 0;
      const volRatio = avg > 0 ? h[i].v / avg : 0;
      const price = Math.abs(chgPct) >= rules.priceMovePct;
      const volume = volRatio >= rules.volumeMultiple;
      if (price || volume) {
        hits.push({ symbol: c.symbol, name: c.name, date: h[i].d, close: h[i].c, chgPct, volRatio, price, volume });
      }
    }
  }
  return hits.sort((a, b) => (a.date === b.date ? Math.abs(b.chgPct) - Math.abs(a.chgPct) : a.date < b.date ? 1 : -1));
}

export function matchFilings(filings: Filing[], rules: AlertRules): Filing[] {
  const set = new Set(rules.categories);
  return filings.filter((f) => set.has(f.category));
}

export function calibrate(companies: Company[], filings: Filing[], rules: AlertRules, windowDays: number): Calibration {
  const hits = scanMoves(companies, rules);
  const dates = new Set<string>();
  for (const c of companies) {
    const h = c.price?.history;
    if (!h) continue;
    for (let i = MIN_LOOKBACK; i < h.length; i++) dates.add(h[i].d);
  }
  const sessions = [...dates].sort();
  const idx = new Map(sessions.map((d, i) => [d, i]));
  const perSession = sessions.map(() => 0);
  const bySym = new Map<string, number>();
  for (const hit of hits) {
    const i = idx.get(hit.date);
    if (i != null) perSession[i]++;
    bySym.set(hit.symbol, (bySym.get(hit.symbol) ?? 0) + 1);
  }
  let loudest: Calibration["loudest"] = null;
  for (const [symbol, count] of bySym) if (!loudest || count > loudest.count) loudest = { symbol, count };
  const perWeek = sessions.length ? (hits.length / sessions.length) * 5 : 0;
  const filingHits = matchFilings(filings, rules).length;
  // Fatigue is judged on the price/volume part: that's what the thresholds control. Filing volume is
  // reported alongside but depends on which categories are switched on.
  return {
    sessions,
    perSession,
    moveHits: hits.length,
    filingHits,
    filingDays: windowDays,
    perWeek,
    loudest,
    level: perWeek <= 4 ? "quiet" : perWeek <= 10 ? "balanced" : "noisy",
  };
}

/** Biggest movers on the last session, for the "caught up" state. */
export function topMovers(companies: Company[], n = 4) {
  return companies
    .filter((c) => c.price)
    .map((c) => ({
      c,
      score: Math.abs(c.price!.chgPct) / 2 + Math.max(0, c.price!.volRatio - 1),
    }))
    .sort((a, b) => b.score - a.score)
    .slice(0, n)
    .map((x) => x.c);
}
