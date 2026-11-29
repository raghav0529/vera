# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users

Primary: a **cold first-time visitor** who opens the live link on a phone with no context, usually someone
evaluating the product, and often a retail investor who is new to Indian equities. In the first 30 seconds
they need to understand what VERA is, see that its claims are real and checkable, and know where to tap next.

Secondary: retail and semi-pro investors who use it as a daily habit. They clear the few filings that matter
in the morning (PUSH) and ask whether a management team keeps its word (PULL). The design must serve the cold
visitor without slowing this repeat user down.

## Product Purpose

VERA (Verified Equity Research Agent) is a mobile-first research agent for Indian equities with two halves
that form one loop:

- **PUSH (Brief and Alerts):** every NSE filing across a portfolio, triaged so the few that matter come first
  and routine ones are filed away. Results filings carry exact XBRL numbers versus last quarter and last
  year. Price and volume alerts show how often a rule *would have* fired.
- **PULL (Research / promise ledger):** for an NSE company, what management said on its last four earnings
  calls compared with what happened. Each promise is graded Kept, Short, Missed or Pending, and every grade
  carries a verbatim, page-cited quote. The credibility score is computed in code.

Any filing in the Brief opens the ledger for that company. Success means a visitor finishes the Brief (an
inbox they can clear) and trusts a ledger verdict because they can check the receipt.

## Positioning

Verification over opinion. VERA only states what it can prove from primary sources: the company's own
transcripts, filings and XBRL. It cites evidence by ID and builds citations in code, so it cannot invent one.
A promise with no citable evidence is downgraded to "no evidence" rather than guessed.

## Operating Context

- Read on a phone, often in short sessions. It installs as a PWA, the four tabs swipe like pages, and it has
  light and dark themes.
- The demo runs entirely on a committed, precomputed `snapshot.json` plus cached research for 21 companies.
  Live research is rate-limited and must never be required for the demo.

## Capabilities and Constraints

- **Fixed demo portfolio** of 18 NSE stocks. Nobody signs in and holdings can't be edited. The design must
  not imply accounts, sign-in or portfolio editing.
- Routes: Brief (`/`), Alerts, Portfolio, Company (`/company/[symbol]`), Research home and report
  (`/research/[symbol]`), and the 404.
- Companies that don't hold earnings calls (for example ITC) have no ledger, and the app says so.
- `web/lib/types.ts` is the data contract, and visual work does not change it.
- Terms: Brief, Tick off / Ticked off, Filed away, Check promises, Receipts, Kept / Short / Missed / Pending /
  No evidence, "Would have fired".

## Brand Commitments

- Name **VERA**, with the "V." mark. Earlier working names must never appear in public files
  (`tools/share_check.py` enforces this).
- Voice: plain, calm and exact. VERA adds a plain-English layer over the exact numbers and never removes the
  exact layer. Jargon is tap-to-explain.
- Management's verbatim words are visually distinct from VERA's own voice.

## Evidence on Hand

- `web/public/data/snapshot.json`: real NSE filings, XBRL results and Yahoo EOD prices.
- Precomputed research ledgers for the demo companies (`web/.cache/`, built by
  `scripts/precompute-research.ts`).
- No logos, testimonials, user counts or press. Monograms stand in for logos, and nothing else is to be
  fabricated.

## Product Principles

1. **Every claim carries its receipt.** If it can't be cited, it's labelled honestly ("No evidence") and never
   smoothed over.
2. **Orient the stranger, don't slow the regular.** Each screen says what it is and what to do in one glance.
   Explanations are layered and tappable, never walls of text.
3. **An inbox you can finish.** PUSH is finite and triaged: few things, clearly ranked, with a clear done state.
4. **Calm over loud.** Trustworthy, information-dense and quiet. Emphasis is rationed to what matters.
5. **Thin but working.** It runs on committed data, and every visible feature works.

## Accessibility & Inclusion

- **WCAG 2.2 AA** contrast for text and meaningful UI in both themes. Touch targets are at least **44×44px**.
- **Large text:** layouts must hold at 125–150% OS or browser text size (wrap, don't clip or truncate key
  figures). Older users are in scope.
- Meaning never relies on colour alone: verdict words carry the meaning, and colour and icon reinforce it.
  `prefers-reduced-motion` is respected.
