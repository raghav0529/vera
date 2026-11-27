/**
 * Dev fixture used only when /data/snapshot.json is missing or unreadable (or with ?sample=1).
 * Deterministic: the same seed always yields the same prices, so screenshots are stable.
 */
import type { Category, Company, Filing, Quarter, ResultsBlock, Snapshot, Tier } from "./types";

const GENERATED = "2026-11-14T07:30:00+05:30";
const LAST_SESSION = "2026-11-13";

function rng(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function sessions(n: number, last: string): string[] {
  const out: string[] = [];
  const d = new Date(`${last}T12:00:00Z`);
  while (out.length < n) {
    const wd = d.getUTCDay();
    if (wd !== 0 && wd !== 6) out.unshift(d.toISOString().slice(0, 10));
    d.setUTCDate(d.getUTCDate() - 1);
  }
  return out;
}

const DATES = sessions(61, LAST_SESSION);

/** shocks: index-from-end -> [pct move, volume multiple] */
function priceBlock(seed: number, base: number, vol: number, drift: number, shocks: Record<number, [number, number]> = {}) {
  const r = rng(seed);
  let c = base;
  const history = DATES.map((d, i) => {
    const fromEnd = DATES.length - 1 - i;
    const shock = shocks[fromEnd];
    const move = shock ? shock[0] / 100 : drift / 100 + (r() - 0.5) * 0.032;
    if (i > 0) c = c * (1 + move);
    const v = Math.round(vol * (0.7 + r() * 0.6) * (shock ? shock[1] : 1));
    return { d, c: Math.round(c * 100) / 100, v };
  });
  const last = history[history.length - 1];
  const prev = history[history.length - 2];
  const prior = history.slice(-21, -1);
  const volAvg20 = prior.reduce((s, x) => s + x.v, 0) / prior.length;
  const closes = history.map((h) => h.c);
  return {
    asOf: last.d,
    close: last.c,
    chgPct: Math.round((last.c / prev.c - 1) * 10000) / 100,
    volume: last.v,
    volAvg20: Math.round(volAvg20),
    volRatio: Math.round((last.v / volAvg20) * 100) / 100,
    high52: Math.round(Math.max(...closes) * 1.12),
    low52: Math.round(Math.min(...closes) * 0.86),
    spark: closes.slice(-60),
    history,
  };
}

const QTRS = ["Sep 2026", "Jun 2026", "Mar 2026", "Dec 2025", "Sep 2025"];

/** rev = latest revenue; growth = quarterly growth; margins as fractions. */
function results(sym: string, rev: number, qGrowth: number, ebitdaM: number | null, patM: number, bank = false, shock = 1): ResultsBlock {
  const quarters: Quarter[] = QTRS.map((q, i) => {
    const revenue = Math.round(rev / Math.pow(1 + qGrowth, i));
    const k = i === 0 ? shock : 1;
    const pat = Math.round(revenue * patM * k);
    return {
      quarter: q,
      revenue,
      ebitda: bank || ebitdaM == null ? null : Math.round(revenue * ebitdaM * (i === 0 ? Math.sqrt(shock) : 1)),
      pbt: Math.round(pat * 1.33),
      pat,
      is_bank: bank,
      basis: "Consolidated",
      filed: null,
      source: `https://www.nseindia.com/companies-listing/corporate-filings-financial-results?symbol=${sym}`,
    };
  });
  const pct = (a: number | null, b: number | null) => (a == null || b == null || b === 0 ? null : Math.round((a / b - 1) * 1000) / 10);
  const ch = (x: Quarter, y: Quarter) => ({
    revenue: pct(x.revenue, y.revenue),
    ebitda: pct(x.ebitda, y.ebitda),
    pbt: pct(x.pbt, y.pbt),
    pat: pct(x.pat, y.pat),
  });
  const q0 = quarters[0];
  return {
    quarters,
    qoq: ch(q0, quarters[1]),
    yoy: ch(q0, quarters[4]),
    margins: {
      ebitda: q0.ebitda != null && q0.revenue ? Math.round((q0.ebitda / q0.revenue) * 1000) / 10 : null,
      pat: q0.pat != null && q0.revenue ? Math.round((q0.pat / q0.revenue) * 1000) / 10 : null,
    },
  };
}

const C = (symbol: string, name: string, sector: string, price: ReturnType<typeof priceBlock>, res: ResultsBlock | null): Company => ({
  symbol,
  name,
  sector,
  price,
  results: res,
});

const companies: Company[] = [
  C("RELIANCE", "Reliance Industries", "Energy & Telecom", priceBlock(1, 1290, 1.4e7, 0.05), results("RELIANCE", 258000, 0.02, 0.17, 0.073)),
  C("HDFCBANK", "HDFC Bank", "Banking", priceBlock(2, 790, 2.1e7, 0.04), results("HDFCBANK", 95130, 0.015, null, 0.217, true)),
  C("ICICIBANK", "ICICI Bank", "Banking", priceBlock(3, 1500, 1.6e7, 0.08), results("ICICIBANK", 52300, 0.03, null, 0.27, true)),
  C("BAJFINANCE", "Bajaj Finance", "NBFC", priceBlock(4, 1010, 9e6, 0.12, { 0: [3.4, 2.3] }), results("BAJFINANCE", 21800, 0.045, null, 0.21, true)),
  C("TCS", "Tata Consultancy", "IT Services", priceBlock(5, 2510, 3.1e6, -0.05), results("TCS", 67400, 0.02, 0.27, 0.19)),
  C("INFY", "Infosys", "IT Services", priceBlock(6, 1180, 6.2e6, -0.03), results("INFY", 44900, 0.022, 0.24, 0.16)),
  C("PERSISTENT", "Persistent Systems", "IT Services", priceBlock(7, 5800, 6.5e5, 0.06, { 14: [-5.2, 2.8] }), results("PERSISTENT", 3780, 0.06, 0.16, 0.11, false, 0.72)),
  C("BHARTIARTL", "Bharti Airtel", "Telecom", priceBlock(8, 2010, 5.5e6, 0.07), results("BHARTIARTL", 53700, 0.035, 0.56, 0.12)),
  C("ITC", "ITC", "FMCG", priceBlock(9, 290, 1.5e7, -0.02), results("ITC", 26100, 0.05, 0.31, 0.19, false, 0.82)),
  C("ASIANPAINT", "Asian Paints", "Consumer", priceBlock(10, 2480, 1.6e6, 0.02), results("ASIANPAINT", 9300, 0.03, 0.19, 0.12)),
  C("TITAN", "Titan Company", "Consumer", priceBlock(11, 4700, 1.1e6, 0.06, { 6: [5.6, 3.1] }), results("TITAN", 18900, 0.025, 0.11, 0.075, false, 1.6)),
  C("ETERNAL", "Eternal (Zomato)", "Internet", priceBlock(12, 335, 4.4e7, 0.1), results("ETERNAL", 12300, 0.12, 0.04, 0.012)),
  C("SUNPHARMA", "Sun Pharma", "Pharma", priceBlock(13, 1920, 2.4e6, -0.04, { 1: [-4.6, 2.9] }), results("SUNPHARMA", 14400, 0.025, 0.27, 0.2, false, 0.7)),
  C("LT", "Larsen & Toubro", "Infrastructure", priceBlock(14, 4050, 2e6, 0.04), results("LT", 74300, 0.04, 0.1, 0.06)),
  C("HAL", "Hindustan Aeronautics", "Defence", priceBlock(15, 4950, 3.2e6, -0.03, { 0: [-2.1, 3.3] }), results("HAL", 7613, 0.08, 0.27, 0.24)),
  C("POLYCAB", "Polycab India", "Electricals", priceBlock(16, 7600, 5.4e5, 0.1, { 0: [6.2, 3.7] }), results("POLYCAB", 7210, 0.07, 0.14, 0.095, false, 1.25)),
  C("DIXON", "Dixon Technologies", "Electronics Mfg", priceBlock(17, 13800, 4.1e5, -0.1, { 3: [-6.8, 4.2] }), results("DIXON", 14200, 0.09, 0.04, 0.017, false, 0.55)),
  C("KAYNES", "Kaynes Technology", "Electronics Mfg", priceBlock(18, 3380, 7.2e5, 0.05, { 0: [-7.4, 3.9] }), results("KAYNES", 980, 0.08, 0.15, 0.08, false, 0.7)),
];

let seq = 106860000;
function F(
  symbol: string,
  time: string,
  category: Category,
  tier: Tier,
  importance: number,
  title: string,
  summary: string,
  why: string | null = null,
  nseCategory = "General Updates",
  enrich: Filing["enrich"] = null,
): Filing {
  const id = String(seq--);
  return {
    id,
    symbol,
    time,
    category,
    nseCategory,
    title,
    summary,
    why,
    importance,
    tier,
    url: `https://nsearchives.nseindia.com/corporate/${symbol}_${time.slice(8, 10)}${time.slice(5, 7)}2026_${id}.pdf`,
    enrich,
  };
}

const filings: Filing[] = [
  F("KAYNES", "2026-11-13T21:40:00+05:30", "management_change", "critical", 92, "CFO Jairam Sampath resigns; interim CFO named",
    "Jairam Sampath has resigned as Chief Financial Officer with effect from 13 Nov 2026 to pursue opportunities outside the company. Rajesh Menon, Group Financial Controller, takes over as interim CFO.",
    "Second CFO exit in 18 months, a week after an auditor query on receivables. The stock fell 7.4% on 3.9× volume.",
    "Cessation", { type: "person", name: "Rajesh Menon", role: "Interim CFO", change: "appointed", bio: "Chartered accountant; joined Kaynes in 2021 as Group Financial Controller after 14 years at Tata Electronics and Deloitte. Led the FY25 QIP documentation.", bioSource: null }),
  F("POLYCAB", "2026-11-13T17:05:00+05:30", "results", "critical", 95, "Q2 FY27: PAT +43% YoY on 53% revenue growth",
    "Consolidated revenue of ₹7,210 cr and PAT of ₹856 cr for the quarter ended 30 Sep 2026. Wires & cables volume grew in the high twenties; FMEG turned EBIT-positive.",
    "Beat on every line. Margin expanded 140 bp YoY despite copper volatility.", "Outcome of Board Meeting", { type: "results", quarter: "Sep 2026" }),
  F("HAL", "2026-11-13T14:17:00+05:30", "capex", "notable", 70, "₹6,200 cr order for 12 Su-30MKI from Ministry of Defence",
    "HAL has signed a contract with the Ministry of Defence for 12 Su-30MKI aircraft with associated equipment, to be delivered over three years from the Nashik division.",
    "Adds ~6% to the order book; delivery timeline matches management's Q1 commentary.", "Bagging/Receiving of orders/contracts"),
  F("BAJFINANCE", "2026-11-13T11:30:00+05:30", "fund_raise", "notable", 64, "Board approves ₹5,000 cr NCD issue on private placement",
    "The Borrowing Committee approved the issue of secured redeemable non-convertible debentures aggregating up to ₹5,000 cr in one or more tranches."),
  F("RELIANCE", "2026-11-13T18:25:00+05:30", "investor_meetings", "routine", 10, "Executives at Morgan Stanley Asia-Pacific Summit, 18–19 Nov",
    "Company executives will participate in one-on-one investor meetings in Singapore. No unpublished price-sensitive information will be shared.", null, "Analysts/Institutional Investor Meet/Con. Call Updates"),
  F("ITC", "2026-11-13T15:19:00+05:30", "unclassified", "routine", 5, "Allotment of 7,85,300 shares under ESOS",
    "ITC allotted 7,85,300 ordinary shares of ₹1 each on exercise of options under its Employee Stock Option Schemes.", null, "ESOP/ESOS/ESPS"),
  F("TCS", "2026-11-13T12:02:00+05:30", "investor_meetings", "routine", 8, "Schedule of analyst meetings, 17–21 Nov",
    "TCS management will meet institutional investors in Mumbai and Singapore. Presentations are already public."),
  F("INFY", "2026-11-13T09:44:00+05:30", "press_release", "routine", 18, "Infosys partners with a Nordic bank on core modernisation",
    "Multi-year engagement to modernise the bank’s core and payments stack on Infosys Finacle; deal value not disclosed."),
  F("HDFCBANK", "2026-11-13T16:35:00+05:30", "management_change", "notable", 52, "V. Srinivasa Rangan re-appointed Executive Director for one year",
    "Re-appointment effective 23 Nov 2026 following RBI approval, subject to shareholder approval.", null, "Change in Director(s)",
    { type: "person", name: "V. Srinivasa Rangan", role: "Executive Director", change: "appointed", bio: "Chartered and cost accountant; joined HDFC Ltd in 1986 and was its CFO before the merger. Oversees finance, treasury and investor relations at HDFC Bank.", bioSource: null }),
  F("ASIANPAINT", "2026-11-13T10:12:00+05:30", "agm_egm", "routine", 6, "Postal ballot notice dispatched", "Notice of postal ballot for appointment of an Independent Director sent to shareholders.", null, "Postal Ballot"),
  F("SUNPHARMA", "2026-11-12T20:05:00+05:30", "litigation", "critical", 88, "USFDA warning letter for Halol facility",
    "The USFDA has issued a warning letter to the Halol (Gujarat) facility following its inspection in June 2026. Existing supplies continue; new approvals from the site may be withheld.",
    "Halol supplies ~8% of US revenue. Last warning letter took 30 months to clear.", "Litigation / Dispute / Regulatory Action"),
  F("DIXON", "2026-11-12T19:23:00+05:30", "M&A", "critical", 81, "Binding term sheet for 51% of a display-module JV",
    "Dixon will acquire 51% of a display module venture with a Chinese partner, subject to Press Note 3 approval. Consideration not disclosed.",
    "Approval risk is the swing factor: the previous JV took nine months to clear.", "Acquisition"),
  F("LT", "2026-11-12T13:30:00+05:30", "capex", "notable", 58, "‘Significant’ order in Middle East power transmission",
    "L&T Power Transmission & Distribution won orders classified as significant (₹1,000–2,500 cr) for 400 kV substations.", null, "Bagging/Receiving of orders/contracts"),
  F("ETERNAL", "2026-11-12T11:00:00+05:30", "investor_meetings", "routine", 7, "Earnings call transcript for Q2 FY27 uploaded", "Transcript of the 28 Oct earnings call is available on the website.", null, "Analysts/Institutional Investor Meet/Con. Call Updates"),
  F("BHARTIARTL", "2026-11-12T09:30:00+05:30", "credit_rating", "notable", 44, "CRISIL reaffirms AA+/Stable; outlook unchanged", "CRISIL reaffirmed the long-term rating at AA+/Stable on ₹20,000 cr of bank facilities.", null, "Credit Rating"),
  F("TITAN", "2026-11-11T17:40:00+05:30", "management_change", "notable", 60, "Jewellery division CEO appointed",
    "Ajoy Chawla’s successor as CEO, Jewellery Division, named with effect from 1 Jan 2027.", "Jewellery is ~88% of revenue; continuity matters more than the name.", "Change in Management",
    { type: "person", name: "Ranjani Krishnaswamy", role: "CEO, Jewellery", change: "appointed", bio: "Joined Titan in 2009; ran Tanishq retail and CaratLane integration. Previously at Hindustan Unilever in sales.", bioSource: null }),
  F("ICICIBANK", "2026-11-11T16:00:00+05:30", "insider_trading", "routine", 6, "Disclosure under SEBI (PIT) Regulations", "Designated person disclosed sale of 12,000 shares.", null, "Insider Trading"),
  F("PERSISTENT", "2026-11-11T10:20:00+05:30", "investor_meetings", "routine", 6, "Participation in Kotak investor conference", "Management to attend group meetings on 15 Nov."),
  F("RELIANCE", "2026-11-10T19:00:00+05:30", "press_release", "routine", 20, "Jio Platforms launches enterprise AI cloud", "Launch of an AI inference cloud offering for enterprises from Jamnagar data centres."),
  F("KAYNES", "2026-11-10T18:15:00+05:30", "unclassified", "routine", 15, "Clarification on news item regarding receivables", "Kaynes clarified that receivables reported in the media include unbilled revenue and are in line with disclosures.", null, "Clarification"),
  F("HAL", "2026-11-09T13:30:00+05:30", "results", "critical", 83, "Q2 FY27: PAT +16% YoY, revenue +15%", "Standalone total income ₹7,613 cr vs ₹6,628 cr a year ago; PAT ₹1,839 cr.", null, "Outcome of Board Meeting", { type: "results", quarter: "Sep 2026" }),
  F("ITC", "2026-11-09T11:00:00+05:30", "dividend", "routine", 20, "Record date for interim dividend of ₹6.50", "Record date fixed as 21 Nov 2026."),
  F("ASIANPAINT", "2026-11-08T12:00:00+05:30", "investor_meetings", "routine", 6, "Analyst meet schedule", "Group meetings with investors in Mumbai."),
  F("LT", "2026-11-07T18:00:00+05:30", "agm_egm", "routine", 6, "Scrutinizer’s report on postal ballot", "All resolutions passed with requisite majority."),
  F("BAJFINANCE", "2026-11-06T17:13:00+05:30", "fund_raise", "notable", 62, "QIP of ₹8,500 cr closes at ₹1,082 per share", "Special Committee approved allotment of equity shares to qualified institutional buyers.", null, "Outcome of Board Meeting"),
  F("TCS", "2026-11-05T19:00:00+05:30", "unclassified", "routine", 5, "Loss of share certificates", "Intimation of loss of share certificates by shareholders."),
  F("DIXON", "2026-11-04T09:00:00+05:30", "investor_meetings", "routine", 6, "Investor call schedule", "Management will attend investor calls through the week."),
];

filings.sort((a, b) => (a.time < b.time ? 1 : -1));

const count = (t: Tier) => filings.filter((f) => f.tier === t).length;

export const MOCK_SNAPSHOT: Snapshot = {
  generatedAt: GENERATED,
  window: { from: "2026-10-15", to: "2026-11-14" },
  companies,
  filings,
  stats: { filings: filings.length, critical: count("critical"), notable: count("notable"), routine: count("routine"), llmCalls: 0 },
};
