/**
 * Dev fixture for the Research screen (/research/[symbol]?mock=1). Illustrative content in the shape the
 * research API returns; the UI labels it as a sample.
 */
import type { ResearchReport } from "./types";

const base = "https://www.tatapower.com/investors";

export function mockResearch(symbol = "TATAPOWER"): ResearchReport {
  return {
    symbol,
    name: symbol === "TATAPOWER" ? "Tata Power Company" : symbol,
    generatedAt: "2026-11-14T07:40:00+05:30",
    sources: [
      { id: "T1", kind: "transcript", label: "Q3 FY26 earnings call (Feb 2026)", url: `${base}/q3fy26-transcript.pdf` },
      { id: "T2", kind: "transcript", label: "Q4 FY26 earnings call (May 2026)", url: `${base}/q4fy26-transcript.pdf` },
      { id: "T3", kind: "transcript", label: "Q1 FY27 earnings call (Aug 2026)", url: `${base}/q1fy27-transcript.pdf` },
      { id: "T4", kind: "transcript", label: "Q2 FY27 earnings call (Nov 2026)", url: `${base}/q2fy27-transcript.pdf` },
      { id: "AR1", kind: "annual_report", label: "Integrated Annual Report FY26", url: `${base}/annual-report-fy26.pdf` },
    ],
    business: {
      oneLiner:
        "Integrated power utility: thermal and renewable generation, transmission and distribution to ~13 million customers, plus solar cell and module manufacturing and rooftop EPC.",
      segments: [
        { name: "Thermal generation & coal", share: 41, note: "Mundra under Sec 11 tariff till Jun 2026" },
        { name: "Transmission & distribution", share: 34, note: "Odisha discoms, Mumbai, Delhi" },
        { name: "Renewables", share: 21, note: "Generation, EPC, rooftop, cells & modules" },
        { name: "Others", share: 4, note: null },
      ],
      cite: { sourceId: "AR1", quote: "Our integrated presence across the power value chain provides resilience; T&D now contributes over a third of revenue.", page: 42 },
    },
    financials: {
      quarters: [
        { quarter: "Sep 2026", revenue: 17914, ebitda: 3818, pbt: 1712, pat: 1262, is_bank: false, basis: "Consolidated", filed: null, source: `${base}/q2fy27-results.pdf` },
        { quarter: "Jun 2026", revenue: 18035, ebitda: 3884, pbt: 1795, pat: 1324, is_bank: false, basis: "Consolidated", filed: null, source: `${base}/q1fy27-results.pdf` },
        { quarter: "Mar 2026", revenue: 17096, ebitda: 3530, pbt: 1550, pat: 1306, is_bank: false, basis: "Consolidated", filed: null, source: `${base}/q4fy26-results.pdf` },
        { quarter: "Dec 2025", revenue: 15793, ebitda: 3383, pbt: 1458, pat: 1188, is_bank: false, basis: "Consolidated", filed: null, source: `${base}/q3fy26-results.pdf` },
        { quarter: "Sep 2025", revenue: 15738, ebitda: 3349, pbt: 1371, pat: 1093, is_bank: false, basis: "Consolidated", filed: null, source: `${base}/q2fy26-results.pdf` },
      ],
      note: "Consolidated, ₹ crore. EBITDA includes other income as reported.",
    },
    ledger: {
      promises: [
        {
          id: "p1", madeIn: "Q3 FY26", topic: "Cell plant ramp-up", claim: "4.3 GW cell line at Tirunelveli to reach full utilisation by Q1 FY27.",
          target: "~100% cell utilisation", dueBy: "Q1 FY27", outcome: "partial", actual: "Cell line at ~78% utilisation in Q1 FY27; full run-rate reached only in September.",
          assessment: "Direction delivered, but a quarter late; yield issues on the TOPCon line cited.",
          said: { sourceId: "T1", quote: "We expect the cell line to be fully stabilised and running at full capacity by the first quarter of next year.", page: 6 },
          evidence: [
            { sourceId: "T3", quote: "Cell utilisation for the quarter was around 78 percent; we had some yield challenges on the TOPCon line.", page: 5 },
            { sourceId: "T4", quote: "September was our first month at full nameplate on cells.", page: 4 },
          ],
        },
        {
          id: "p2", madeIn: "Q3 FY26", topic: "Rooftop solar", claim: "Rooftop solar order book to cross ₹2,000 cr by year-end on PM Surya Ghar demand.",
          target: "> ₹2,000 cr order book", dueBy: "Q4 FY26", outcome: "delivered", actual: "Rooftop order book at ₹2,340 cr as of March 2026.",
          assessment: "Exceeded by ~17%; residential installations doubled YoY.",
          said: { sourceId: "T1", quote: "With Surya Ghar, we are confident the rooftop order book will cross two thousand crores by March.", page: 9 },
          evidence: [{ sourceId: "T2", quote: "Our rooftop order book stood at ₹2,340 crore at the end of the year.", page: 7 }],
        },
        {
          id: "p3", madeIn: "Q3 FY26", topic: "Odisha discom losses", claim: "AT&C losses in Odisha discoms to fall below 20% in FY26.",
          target: "< 20% AT&C", dueBy: "Q4 FY26", outcome: "missed", actual: "FY26 AT&C losses at 21.6%, flat on FY25.",
          assessment: "Missed; collection efficiency improved but theft reduction in TPSODL lagged.",
          said: { sourceId: "T1", quote: "We are on track to bring Odisha AT&C losses below 20 percent this financial year.", page: 11 },
          evidence: [{ sourceId: "AR1", quote: "Aggregate AT&C losses across Odisha discoms were 21.6% in FY26.", page: 88 }],
        },
        {
          id: "p4", madeIn: "Q4 FY26", topic: "Renewable capacity", claim: "Commission 2.5 GW of renewable capacity in FY27.",
          target: "2.5 GW in FY27", dueBy: "Q4 FY27", outcome: "pending", actual: "1.1 GW commissioned in H1 FY27.",
          assessment: "On a run-rate basis, 44% done at the half-way mark; H2 is typically heavier.",
          said: { sourceId: "T2", quote: "For FY27 we are targeting about 2.5 gigawatts of renewable commissioning.", page: 8 },
          evidence: [{ sourceId: "T4", quote: "We have commissioned 1.1 GW in the first half and the balance is under execution.", page: 6 }],
        },
        {
          id: "p5", madeIn: "Q4 FY26", topic: "Net debt", claim: "Keep net debt / EBITDA below 3× despite the capex step-up.",
          target: "< 3.0× net debt/EBITDA", dueBy: "Q2 FY27", outcome: "delivered", actual: "Net debt/EBITDA at 2.6× in Q2 FY27.",
          assessment: "Delivered; equity infusion in renewables arm helped.",
          said: { sourceId: "T2", quote: "We will keep net debt to EBITDA under three times even as capex goes to twenty-five thousand crores.", page: 12 },
          evidence: [{ sourceId: "T4", quote: "Net debt to EBITDA is at 2.6 times.", page: 10 }],
        },
        {
          id: "p6", madeIn: "Q1 FY27", topic: "Mundra plant", claim: "Mundra to stay profitable after Section 11 expiry through new PPAs with states.",
          target: "PAT-positive Mundra", dueBy: "Q2 FY27", outcome: "partial", actual: "Mundra PAT of ₹42 cr in Q2 vs ₹310 cr in Q1; only Gujarat PPA signed.",
          assessment: "Stayed profitable, but barely; two of three expected PPAs not signed.",
          said: { sourceId: "T3", quote: "Even after Section 11 ends, we expect Mundra to remain profitable through long-term PPAs with the states.", page: 7 },
          evidence: [{ sourceId: "T4", quote: "Mundra posted a profit of 42 crores this quarter; discussions with Maharashtra and Punjab continue.", page: 8 }],
        },
        {
          id: "p7", madeIn: "Q1 FY27", topic: "Pumped hydro", claim: "Bhivpuri 1 GW pumped-storage project to achieve financial closure by Q2.",
          target: "Financial closure", dueBy: "Q2 FY27", outcome: "unverifiable", actual: null,
          assessment: "Not mentioned on the Q2 call or in any filing since; cannot confirm either way.",
          said: { sourceId: "T3", quote: "We expect financial closure for Bhivpuri in the second quarter.", page: 9 },
          evidence: [],
        },
        {
          id: "p8", madeIn: "Q2 FY27", topic: "Module exports", claim: "Begin exporting modules to the US in H2 FY27, targeting 500 MW.",
          target: "500 MW exports", dueBy: "Q4 FY27", outcome: "pending", actual: null,
          assessment: "Too early; first shipment is guided for January.",
          said: { sourceId: "T4", quote: "We will start US module exports in the second half, with an initial target of about 500 megawatts.", page: 5 },
          evidence: [],
        },
      ],
      scorecard: { delivered: 2, partial: 2, missed: 1, pending: 2, unverifiable: 1 },
      credibility: 62,
      verdict:
        "Management delivers on balance-sheet promises but runs a quarter late on operational ramps. Discount Odisha loss guidance; trust leverage guidance.",
    },
    guidance: [
      { topic: "Capex", statement: "FY27 consolidated capex of ~₹25,000 cr, about 70% towards renewables and T&D.", cite: { sourceId: "T4", quote: "Capex this year will be around twenty-five thousand crores, seventy percent in clean energy and networks.", page: 11 } },
      { topic: "Renewables", statement: "2.5 GW commissioning in FY27; 1.4 GW expected in H2.", cite: { sourceId: "T4", quote: "We remain committed to 2.5 GW for the year.", page: 6 } },
      { topic: "Manufacturing", statement: "Cell and module plant to run at 90%+ utilisation through H2.", cite: { sourceId: "T4", quote: "We expect both lines to run above ninety percent for the rest of the year.", page: 4 } },
      { topic: "Leverage", statement: "Net debt/EBITDA to stay below 3×.", cite: { sourceId: "T4", quote: "Leverage will remain comfortably below three times.", page: 10 } },
    ],
    bullBear: {
      bull: [
        { point: "Rooftop and manufacturing are now real profit pools, not optionality.", cite: { sourceId: "T4", quote: "Renewables EBITDA grew 38 percent year on year.", page: 3 } },
        { point: "Leverage guidance has been met every quarter for two years.", cite: { sourceId: "T4", quote: "Net debt to EBITDA is at 2.6 times.", page: 10 } },
        { point: "Regulated T&D gives a stable base for the capex cycle.", cite: { sourceId: "AR1", quote: "Regulated businesses contribute 55% of PAT.", page: 31 } },
      ],
      bear: [
        { point: "Odisha loss reduction keeps slipping; it is the largest swing in regulated returns.", cite: { sourceId: "AR1", quote: "AT&C losses were 21.6% in FY26.", page: 88 } },
        { point: "Mundra’s profitability after Section 11 is thin and PPA-dependent.", cite: { sourceId: "T4", quote: "Mundra posted a profit of 42 crores this quarter.", page: 8 } },
        { point: "Operational ramps have run a quarter late twice in a row.", cite: { sourceId: "T3", quote: "We had some yield challenges on the TOPCon line.", page: 5 } },
      ],
    },
    cost: { calls: 4, inputTokens: 171_400, outputTokens: 10_900, models: ["gemini-2.5-flash", "gemini-2.5-pro"], cached: false, ms: 41_200 },
  };
}
