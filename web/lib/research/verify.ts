/**
 * Anti-hallucination guard (no LLM involved).
 *
 * The extraction model is asked for verbatim quotes. LLMs paraphrase and occasionally invent, so
 * every quote is checked against the actual page text of the source PDF: tokens are normalised
 * (lower-case alphanumerics) and we slide a window over each page looking for >= 80% token
 * overlap with the quote. Quotes that do not match anywhere are dropped by the caller, and the
 * page number is corrected to wherever the quote was really found.
 */
import type { Page } from "./pdf";

const tok = (s: string) =>
  s
    .toLowerCase()
    .replace(/[\u2018\u2019\u201c\u201d]/g, "")
    .replace(/[^a-z0-9%.]+/g, " ")
    .replace(/\.(?=\s|$)/g, "")
    .split(" ")
    .filter(Boolean);

export interface QuoteCheck {
  ok: boolean;
  score: number;
  page: number | null;
}

export function makeVerifier(pages: Page[], threshold = 0.8) {
  const toks = pages.map((p) => ({ page: p.page, t: tok(p.text) }));

  const scoreOnPage = (q: string[], t: string[]): number => {
    if (!q.length || !t.length) return 0;
    const need = new Map<string, number>();
    for (const w of q) need.set(w, (need.get(w) ?? 0) + 1);
    const win = Math.min(t.length, Math.ceil(q.length * 1.4) + 3);
    const have = new Map<string, number>();
    let hit = 0;
    let best = 0;
    for (let i = 0; i < t.length; i++) {
      const add = t[i];
      const needAdd = need.get(add) ?? 0;
      if (needAdd) {
        const h = have.get(add) ?? 0;
        if (h < needAdd) hit++;
        have.set(add, h + 1);
      }
      if (i >= win) {
        const rem = t[i - win];
        const nr = need.get(rem) ?? 0;
        if (nr) {
          const h = have.get(rem)!;
          if (h <= nr) hit--;
          have.set(rem, h - 1);
        }
      }
      if (hit > best) best = hit;
    }
    return best / q.length;
  };

  return (quote: string, claimedPage?: number | null): QuoteCheck => {
    const q = tok(quote);
    if (q.length < 4) return { ok: false, score: 0, page: null };
    // check the claimed page first (cheap), then everything else
    const order = [...toks].sort((a, b) => (a.page === claimedPage ? -1 : b.page === claimedPage ? 1 : 0));
    let best: QuoteCheck = { ok: false, score: 0, page: null };
    for (const p of order) {
      const s = scoreOnPage(q, p.t);
      if (s > best.score) best = { ok: s >= threshold, score: s, page: p.page };
      if (s >= 0.97) break;
    }
    best.ok = best.score >= threshold;
    return best;
  };
}
