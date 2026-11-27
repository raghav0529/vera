/**
 * Step 5 (stronger model, ONE call) and step 6 (scoring in plain code).
 *
 * The reconcile model never sees PDFs or raw transcripts, only the compact, quote-verified
 * extractions plus the standardised quarterly numbers. It refers to evidence by ID; the code then
 * rebuilds each Cite from the verified extraction (so quotes in the final report are verbatim by
 * construction, the LLM cannot invent a citation).
 */
import type { Cite, Outcome, Promise as LedgerPromise, ResearchReport, SourceDoc } from "../types";
import type { Extraction } from "./extract";
import { geminiJson, type Usage } from "./llm";
import type { SourceBundle } from "./sources";

const OUTCOMES: Outcome[] = ["delivered", "partial", "missed", "pending", "unverifiable"];

const str = { type: "string" };
export const RECONCILE_SCHEMA = {
  type: "object",
  properties: {
    ledger: {
      type: "array",
      items: {
        type: "object",
        properties: {
          promiseId: str,
          outcome: { type: "string", enum: OUTCOMES },
          actual: str,
          assessment: str,
          evidenceIds: { type: "array", items: str },
          numbers: {
            type: "array",
            items: { type: "object", properties: { row: str, quarter: str }, required: ["row", "quarter"] },
          },
        },
        required: ["promiseId", "outcome", "actual", "assessment", "evidenceIds", "numbers"],
      },
    },
    verdict: str,
    guidance: {
      type: "array",
      items: { type: "object", properties: { id: str, topic: str, statement: str }, required: ["id", "topic", "statement"] },
    },
    bull: { type: "array", items: { type: "object", properties: { point: str, id: str }, required: ["point", "id"] } },
    bear: { type: "array", items: { type: "object", properties: { point: str, id: str }, required: ["point", "id"] } },
  },
  required: ["ledger", "verdict", "guidance", "bull", "bear"],
};

const SYSTEM = `You are a sceptical equity research analyst checking whether management delivers on what it says.
STRICT RULES:
- Use ONLY the provided excerpts and numbers. Do not use outside knowledge, news, or memory of this company. If the provided material does not support a judgement, the outcome is "unverifiable" (or "pending" if the promised horizon has not yet passed as of today's date).
- Outcomes: delivered = target met or beaten (or, for a target whose deadline is still ahead, the interim run-rate is clearly on or ahead of the pro-rata pace); partial = directionally right but short, late, behind pro-rata pace, or only some of it; missed = clearly not achieved, abandoned, cut or reversed (including management itself admitting a shortfall); pending = deadline still ahead AND no interim evidence either way; unverifiable = no evidence in the provided material.
- Judge pace for multi-quarter targets: e.g. Rs 25,000 cr FY27 capex with Rs 5,300 cr spent in Q1 is ~21% of the year in 25% of the time: say so explicitly in "assessment" ("on pace", "behind pace") and grade accordingly. Only use "pending" when there is genuinely nothing to measure yet.
- An investor reads this ledger to learn whether management's word is reliable, so prefer promises that CAN be graded: past-deadline targets first, then ones with interim evidence.
- "actual" must contain the real number or fact from the excerpts/numbers table (e.g. "OPM 17.2% in Sep 2026 vs 18-20% guided"). Never invent a number. All figures in the table are in Rs crore unless marked %.
- Cite evidence ONLY by the IDs given (progress ids like T1-g2, concern ids, promise ids). To use the numbers table list {row, quarter} pairs that exist in it.
- Keep every text field to one plain sentence. The verdict is at most 2 sentences contrasting the narrative (what was said) with the numbers (what happened).
- Bull and bear: exactly up to 3 each, each tied to one id; they must come from the provided excerpts.`;

const fmt = (n: number | null) => (n === null ? "-" : String(n));

function tableText(t: SourceBundle["table"], maxQ = 9): string {
  if (!t) return "(quarterly numbers unavailable)";
  const n = t.quarters.length;
  const from = Math.max(0, n - maxQ);
  const lines = [`Row | ${t.quarters.slice(from).join(" | ")}`];
  for (const [label, vals] of Object.entries(t.rows)) if (vals.some((v) => v !== null)) lines.push(`${label} | ${vals.slice(from).map(fmt).join(" | ")}`);
  return lines.join("\n");
}

export interface Doc {
  src: SourceBundle["transcripts"][number];
  ex: Extraction;
}

interface Item {
  cite: Cite;
}

export interface ReconcileOutput {
  ledger: ResearchReport["ledger"];
  guidance: ResearchReport["guidance"];
  bullBear: ResearchReport["bullBear"];
}

export function scoreLedger(promises: LedgerPromise[]) {
  const scorecard = { delivered: 0, partial: 0, missed: 0, pending: 0, unverifiable: 0 };
  for (const p of promises) scorecard[p.outcome]++;
  const graded = scorecard.delivered + scorecard.partial + scorecard.missed;
  // weighted: delivered 1, partial 0.5, missed 0; pending/unverifiable excluded
  const credibility = graded ? Math.round(((scorecard.delivered + 0.5 * scorecard.partial) / graded) * 100) : 0;
  return { scorecard, credibility };
}

export async function reconcile(
  bundle: SourceBundle,
  docs: Doc[], // T1 first
  usage: Usage,
  resultsSource: SourceDoc,
): Promise<ReconcileOutput> {
  const items = new Map<string, Item & { kind: "p" | "g" | "c"; doc: Doc; topic: string; claim: string; target: string; horizon: string }>();
  const promiseLines: string[] = [];
  const progressLines: string[] = [];
  const guidanceLines: string[] = [];
  const concernLines: string[] = [];

  docs.forEach((d, di) => {
    const cite = (quote: string, page: number): Cite => ({ sourceId: d.src.id, quote, page: page || null });
    d.ex.promises.forEach((p, i) => {
      const id = `${d.src.id}-p${i + 1}`;
      items.set(id, { kind: "p", doc: d, cite: cite(p.quote, p.page), topic: p.topic, claim: p.claim, target: p.target, horizon: p.horizon });
      const line = `${id} [${d.src.fq}] ${p.topic}: ${p.claim}${p.target ? ` | target: ${p.target}` : ""}${p.horizon ? ` | horizon: ${p.horizon}` : ""}`;
      (di === 0 ? guidanceLines : promiseLines).push(line);
    });
    if (di < 3)
      d.ex.progress.forEach((p, i) => {
        const id = `${d.src.id}-g${i + 1}`;
        // a progress statement that names the earlier commitment ("guided 22,000, spent 13,000") can itself become
        // a ledger row: management's own admission is the strongest evidence there is
        items.set(id, { kind: "g", doc: d, cite: cite(p.quote, p.page), topic: p.topic, claim: p.refersTo ? `${p.refersTo} (as recalled by management)` : p.statement, target: "", horizon: "" });
        progressLines.push(`${id} [${d.src.fq}] ${p.topic}: ${p.statement}${p.refersTo ? ` | updates: ${p.refersTo}` : ""}`);
      });
    d.ex.concerns.forEach((c, i) => {
      const id = `${d.src.id}-c${i + 1}`;
      items.set(id, { kind: "c", doc: d, cite: cite(c.quote, c.page), topic: c.topic, claim: c.concern, target: "", horizon: "" });
      if (di < 2) concernLines.push(`${id} [${d.src.fq}] ${c.topic}: ${c.concern}`);
    });
  });

  if (process.env.VERA_DEBUG)
    console.error(`[reconcile] ${bundle.symbol}: docs=${docs.map((d) => `${d.src.id}:${d.ex.promises.length}p/${d.ex.progress.length}g`).join(",")} A=${promiseLines.length} B=${progressLines.length} D=${guidanceLines.length} table=${bundle.table ? bundle.table.quarters.length : 0}q`);
  const prompt = `Today: ${new Date().toISOString().slice(0, 10)}.
Company: ${bundle.name} (${bundle.symbol}). Calls available, newest first: ${docs.map((d) => `${d.src.id}=${d.src.fq}`).join(", ")}.

A. PROMISES made on OLDER calls (to be judged):
${promiseLines.join("\n") || "(none)"}

B. PROGRESS statements by management (evidence, may update the promises):
${progressLines.join("\n") || "(none)"}

C. QUARTERLY NUMBERS (Rs crore; oldest to newest left to right):
${tableText(bundle.table)}

D. LATEST-CALL (${docs[0].src.id}) forward-looking statements = CURRENT GUIDANCE candidates:
${guidanceLines.join("\n") || "(none)"}

E. CONCERNS / risks raised:
${concernLines.join("\n") || "(none)"}

TASK:
1. "ledger": judge up to 16 of the most material, quantified promises (promiseId = the id). Use ids from section A; you may ALSO use a section-B id when that progress statement itself states both an earlier commitment and what was achieved (e.g. "we had guided X, we delivered Y") and no section-A promise covers it. If the same commitment was repeated on several calls, list it ONCE (use the earliest id and judge it against the latest evidence). Aim for most rows to be gradable (delivered / partial / missed) — apply the pace rule. For each: outcome, actual (real number from B/C), one-sentence assessment that states the comparison explicitly (promised vs actual, or pace), evidenceIds (ids from B or E that show delivery or miss; may be empty), numbers ({row, quarter} pairs from table C that you relied on; may be empty).
2. "verdict": max 2 sentences, numbers vs narrative.
3. "guidance": up to 6 current-guidance items chosen from section D (id = the D id; statement = plain-words restatement).
4. "bull" and "bear": up to 3 each; id must be any id from A, B, D or E that supports the point.`;

  const out = await geminiJson<{
    ledger: { promiseId: string; outcome: string; actual: string; assessment: string; evidenceIds: string[]; numbers: { row: string; quarter: string }[] }[];
    verdict: string;
    guidance: { id: string; topic: string; statement: string }[];
    bull: { point: string; id: string }[];
    bear: { point: string; id: string }[];
  }>({ tier: "smart", system: SYSTEM, prompt, schema: RECONCILE_SCHEMA, maxOutputTokens: 16384 }, usage);

  const table = bundle.table;
  const numberCite = (row: string, quarter: string): Cite | null => {
    if (!table) return null;
    const key = Object.keys(table.rows).find((k) => k.toLowerCase() === row.trim().toLowerCase());
    const qi = table.quarters.findIndex((q) => q.toLowerCase() === quarter.trim().toLowerCase());
    if (!key || qi < 0 || table.rows[key][qi] == null) return null;
    const unit = /%/.test(key) ? "" : " Rs cr";
    return { sourceId: resultsSource.id, quote: `${key} ${table.quarters[qi]}: ${table.rows[key][qi]}${unit}`, page: null };
  };

  if (process.env.VERA_DEBUG) {
    console.error(`[reconcile] ${bundle.symbol}: model returned ${out.ledger?.length ?? 0} ledger rows:`,
      (out.ledger ?? []).map((r) => `${r.promiseId}=${items.get(r.promiseId)?.kind ?? "UNKNOWN"}${items.get(r.promiseId)?.doc.src.id === docs[0].src.id ? "(T1)" : ""}`).join(" "));
  }
  const promises: LedgerPromise[] = [];
  const seen = new Set<string>();
  for (const row of out.ledger ?? []) {
    const it = items.get(row.promiseId);
    // unknown/hallucinated ids are dropped; current-call promises are guidance, not ledger; B-ids allowed (self-reported outcomes)
    if (!it || (it.kind !== "p" && it.kind !== "g") || (it.kind === "p" && it.doc.src.id === docs[0].src.id) || seen.has(row.promiseId)) continue;
    seen.add(row.promiseId);
    const evidence: Cite[] = [];
    for (const eid of row.evidenceIds ?? []) {
      const e = items.get(eid);
      if (e && eid !== row.promiseId) evidence.push(e.cite);
    }
    for (const n of row.numbers ?? []) {
      const c = numberCite(n.row, n.quarter);
      if (c) evidence.push(c);
    }
    let outcome = (OUTCOMES.includes(row.outcome as Outcome) ? row.outcome : "unverifiable") as Outcome;
    const graded = outcome === "delivered" || outcome === "partial" || outcome === "missed";
    // receipts rule: a grade must point at evidence. Management's own recollection IS the evidence for a self-reported
    // outcome; a forward promise graded without any verified cite is downgraded rather than shown unbacked.
    if (graded && !evidence.length) {
      if (it.kind === "g") evidence.push(it.cite);
      else {
        outcome = "unverifiable";
        row.assessment = `No verifiable evidence was citable for the model's judgement. ${row.assessment ?? ""}`.trim();
      }
    }
    promises.push({
      id: row.promiseId,
      madeIn: it.doc.src.fq,
      topic: it.topic,
      claim: it.claim,
      target: it.target || null,
      dueBy: it.horizon || null,
      outcome,
      actual: row.actual?.trim() || null,
      assessment: row.assessment?.trim() || "",
      said: it.cite,
      evidence,
    });
  }

  const pick = <T extends { id: string }>(arr: T[] | undefined, kinds: string[]) =>
    (arr ?? []).flatMap((x) => {
      const it = items.get(x.id);
      return it && kinds.includes(it.kind) ? [{ x, it }] : [];
    });

  const guidance = pick(out.guidance, ["p"])
    .filter(({ it }) => it.doc.src.id === docs[0].src.id)
    .map(({ x, it }) => ({ topic: x.topic || it.topic, statement: x.statement || it.claim, cite: it.cite }));
  const bb = (arr: { point: string; id: string }[] | undefined) =>
    pick(arr, ["p", "g", "c"]).slice(0, 3).map(({ x, it }) => ({ point: x.point, cite: it.cite }));

  const { scorecard, credibility } = scoreLedger(promises);
  return {
    ledger: { promises, scorecard, credibility, verdict: (out.verdict ?? "").trim() },
    guidance,
    bullBear: { bull: bb(out.bull), bear: bb(out.bear) },
  };
}
