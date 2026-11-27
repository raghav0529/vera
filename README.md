# VERA

**Verified Equity Research Agent.** A mobile-first agent for a fundamental investor in Indian equities. It does two things:

- **Push — the Brief.** Every NSE filing across an 18-stock portfolio, triaged so the few that matter come first and the routine ones are filed away. Results filings arrive with Revenue / EBITDA / PBT / PAT vs last quarter and last year, read from the exchange's own XBRL. Management changes arrive with the person's background, taken from the profile the company is required to file. Price and volume alerts use thresholds you set, and show how often a rule *would* have fired before you commit to it.
- **Pull — the Promise ledger.** For any NSE company: what management said on its last four earnings calls, against what actually happened. Every promise is graded Kept / Short / Missed / Pending, every grade carries a verbatim quote from the transcript (with page), and the credibility score is computed in code from those grades.

Push and pull are one loop: any filing in the Brief opens the ledger for that company.

It is built to be read on a phone by someone who isn't a finance professional: every table opens with a plain-English sentence ("Profit up 16% on last year, sales up 15%"), jargon is tap-to-explain, receipts open in a bottom sheet, and the tabs swipe like pages. It installs as a PWA and has light and dark themes.

**Live:** https://vera-research.vercel.app (best on a phone; add it to your home screen)

**Origin.** I started VERA from an AI-engineer build brief (a push digest plus pull research for Indian equities) and developed it as my own project. I built it with Claude Code: a lead agent that planned, reviewed and integrated, with subagents routed per task (Haiku for lookups and QA, Sonnet for bulk implementation, Opus for design and reasoning).

## How it works

```
NSE filings ─┐                         ┌─ rules triage (free) ─ 243 filings → 22 critical / 41 notable / 180 filed away
NSE XBRL ────┼─ pipeline/ (Python) ────┼─ exact results numbers, QoQ/YoY computed in code (no LLM)
Yahoo EOD ───┘   build_snapshot.py     └─ Flash-Lite, batched 8 per call, only for the ~60 that matter → snapshot.json

screener.in ── last 4 transcripts ─ PDF text ─ Flash-Lite extracts promises per call (parallel, cached)
                                              ─ every quote verified against the page text in code (no match → dropped)
                                              ─ Flash reconciles promises vs later calls + 13 quarters of results (1 call)
                                              ─ citations rebuilt in code from verified quotes; score computed in code
```

| Step | Model | Why |
|---|---|---|
| Filing triage, categories, importance | Rules (`pipeline/classify.py`) | Free, instant, deterministic; NSE's own labels + text patterns |
| Results numbers | None — NSE XBRL | Exact figures from the filing itself |
| Filing headline + "why it matters" + person profile | Gemini Flash-Lite, 8 filings per call | Bulk extraction; ~10 calls for the whole portfolio |
| Promise extraction per transcript | Gemini Flash-Lite (Groq fallback) | Bulk, parallel, cached by document |
| Promised-vs-delivered judgement | Gemini Flash (chain of models; Groq last) | The one step that needs reasoning |

A research report costs a median of **4 model calls, ~48k tokens, ~50 s**, and nothing on a repeat (cached). The whole thing runs on free tiers. Measured on identical inputs, Gemini Flash as the promise grader left ~2 promises per report "unverifiable" vs ~5.4 for the Groq fallback — which is why Groq is the fallback and not the default.

## Discipline

- **Primary sources only** for the ledger: the company's own transcripts and filed numbers. The model is told to use nothing else, quotes it returns are checked against the PDF text, and it can only cite evidence by ID — the app builds the citation, so it cannot invent one.
- **No grade without a receipt:** a promise graded without citable evidence is downgraded to "no evidence".
- **Security:** rate-limited live research (per-visitor, concurrency and daily caps; cache served first), SSRF guard on every fetched document (https only, public DNS only, re-checked on each redirect, 20 MB / 150-page caps), strict CSP and security headers, no secrets in the client bundle.

## Run it

```bash
# data (Python 3.10+)
python -m venv .venv && .venv/Scripts/pip install -r pipeline/requirements.txt   # macOS/Linux: .venv/bin/pip
cp .env.example web/.env.local   # add a free GEMINI_API_KEY (and optionally GROQ_API_KEY)
python pipeline/build_snapshot.py            # → web/public/data/snapshot.json  (--no-llm for rules only)

# app (works with no keys: the demo data is precomputed)
cd web && npm ci
npx tsx scripts/precompute-research.ts       # optional: cache ledgers for the demo set
npm run dev                                  # http://localhost:3000
```

## Repo map

| Path | What |
|---|---|
| `pipeline/` | Push data: NSE/Yahoo/XBRL clients (`sources.py`), triage rules (`classify.py`), batched enrichment (`llm.py`), snapshot builder |
| `web/lib/research/` | Pull engine: sources, PDF reading, extraction, quote verification, reconciliation, model routing, rate-limit guard |
| `web/app/`, `web/components/` | The Next.js PWA (Brief, Alerts, Portfolio, Company, Research) |
| `web/lib/types.ts` | The data contract shared by both sides |
| `tools/` | `share_check.py`: privacy gate (no keys or personal data before any push or zip) |
| `docs/` | Setup and deploy guide (`HANDOFF.md`), competitive landscape |

## Known limits

Free-tier quotas cap live research at a few dozen new companies a day (21 companies are precomputed: 17 of the portfolio plus 4 research picks). NSE blocks many cloud IPs, so the push snapshot is built on a schedule from a machine that can reach it and shipped as static data. Companies that don't hold earnings calls (ITC) have no ledger — the app says so.
