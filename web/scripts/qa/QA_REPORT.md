# VERA QA report

## Environment
- Windows 11, Node 24, Next 16.4.6 production build (`VERA_SKIP_TYPECHECK=1 npm run build`, `next start -p 3300`).
- `npm run typecheck` and `npm run lint`: both clean (no output, exit 0).
- Headless Chrome via CDP, 390x844 @3x, mobile + touch, light and dark `prefers-color-scheme`.
- Data: snapshot generated 2026-11-14 02:01 IST (243 filings, 18 companies, window 15 Oct to 14 Nov). Cached research present: TATAPOWER, DMART, PIDILITIND, IRCTC, RELIANCE, TCS, DIXON, ETERNAL.
- Scripts: `web/scripts/qa/*.mjs` (run1 route sweep, run2/3 brief, run4 alerts, run5 portfolio/company, run6/8 research, data-sanity, report-sanity). Screenshots in `shots/` (gitignored).
- Side effect: invalid-symbol tests (NOPE, ZZZZNOTREAL, and "Dig in" on HAL) consumed the live-research rate limit on that server instance (see BUG 4). Server and browser stopped afterwards.

## Results

| Test case | Result | Notes |
|---|---|---|
| typecheck / lint | PASS | clean |
| Build + start | PASS | all routes build; PPR/cache-components enabled |
| `/` window chips | PASS | 24h: 4 filings/4 cos/1 worth; 3d: 22/10/5; 7d: 31/13/8; 30d: 243/18/58. Hero matches card counts and my recomputation from snapshot |
| `/` results card | PASS | HAL card shows Revenue/EBITDA/PBT/PAT with QoQ and YoY, margins |
| `/` management card | PASS | person, role, "Appointed" chip; bio shows "No public bio found in the filing" when null |
| `/` Done + persistence | PASS | localStorage `vera.done.v1`; survives reload; caught-up state and "Cleared" section work |
| `/` Buried | PASS | expands, groups expand to rows |
| `/` Dig in | PARTIAL | navigates to `/research/HAL`, but HAL is not cached so it triggers a live run (BUG 3) |
| `/` Filing links | FAIL | 56 of 57 are https + `_blank` + noopener; one critical card has `href="-"` (BUG 1) |
| `/alerts` | PASS | steppers 1%..15% and 1.5x..8x clamp correctly (buttons disable), calibration count updates (86 at 4%/2x, 504 at 1%, 1 at 15%/8x), settings persist, removing all categories shows "nothing in particular" and 0 filings, no console errors |
| `/portfolio` | PASS | 18 rows, 18 sparklines, A-Z / Day / PAT YoY sort correctly; row tap goes to `/company/SYMBOL` |
| `/company/RELIANCE` (+TCS, HDFCBANK) | PASS | chart, 5-quarter table, filings, "Check management's promises" button; banks show EBITDA n/a gracefully |
| `/company/NOTREAL` | PASS (minor) | friendly "Not in your portfolio" page, but HTTP 200 |
| `/company/%E0` | PARTIAL | HTTP 400 with raw JSON, unstyled, no nav (BUG 9) |
| `/research` home | PASS (note) | search box + try chips + portfolio chips. The box does not filter suggestions while typing (it is a plain symbol input; by design) |
| `/research/TATAPOWER` + 7 others | PASS with bugs | gauge, scorecard filters, ledger grouped by quarter, expanding shows Said/Delivered quotes with `#page=N` source links, guidance, bull/bear, cost footer "served from cache". See BUG 2, 5, 6, 7 |
| "Too early" logic (<3 graded) | PASS with bug | DMART/PIDILITIND/TCS show "Too early". Subline wrong when 0 promises (BUG 5) |
| `/research/%E0`, `/api/research/BAD$$` | PASS | 400 JSON error (page version unstyled, BUG 9) |
| API cached JSON + `?stream=1` | PASS | 7-8 ms, `cost.cached: true`, SSE stages then result |
| API unknown symbol | FAIL | `ZZZZNOTREAL` returns 500 with a stack trace in server log rather than 404 (BUG 8) |
| PWA | PASS | manifest valid JSON; icon-192, icon-512, maskable-512, apple-icon, icon.svg all 200 image/png. `/favicon.ico` 404 (minor, `<link rel=icon>` is present) |
| Security headers on `/` | PASS | CSP, nosniff, Referrer-Policy strict-origin-when-cross-origin, X-Frame-Options DENY, Permissions-Policy all present. No CSP violations or console errors on any route in light or dark |
| Performance | PASS | TTFB 4-8 ms for `/`, `/portfolio`, `/research/TATAPOWER` (local); HTML 12-27 KB; JS about 190 KB gzipped across 8-9 files; research page ready in about 0.6 s |
| Layout (overflow, NaN/undefined/null, dark mode) | PASS | no horizontal scroll on any route; no NaN/undefined/null text; dark mode readable |
| Data sanity | PARTIAL | no empty titles, no null prices, tiers match thresholds (>=70 critical, >=40 notable), every critical/notable has a summary, QoQ/YoY recomputed within 0.2 pp for all 18 companies x 4 metrics, quarters[4] is year-ago for all. Failures: 1 non-https URL, 2 suspicious price jumps (BUG 1, 10) |

## Bugs (ranked)

### Major

**BUG 1 (Major): a critical filing has `url: "-"`, giving a dead "Filing" link**
- Route: `/` (7d/30d), `/company/SUNPHARMA`, `/alerts`.
- Steps: open `/`, tap 30d, find SUNPHARMA "Clarification sought on news regarding eye-care drug production halt" (id 106839459, critical, importance 74), tap "Filing".
- Expected: opens the NSE PDF in a new tab. Actual: opens `http://localhost:3300/-` (404 page) in a new tab.
- Screenshot: `brief_30d_full.png`.
- Fix: pipeline should drop/flag filings with no attachment (`pipeline/build_snapshot.py`, url fallback to the NSE announcement page); UI should hide the link when `!/^https:/.test(url)`: `components/ui.tsx:63` (`ExtLink`) and `components/FilingCard.tsx` footer around line 128.

**BUG 2 (Major): citation links for several sources go to `https://www.screener.in/` (site root), not a document**
- Route: `/research/TATAPOWER` (T1 = latest Q2 FY27 call), `/research/DMART` (T1, T3, T4), PIDILITIND (T4), TCS (T4).
- Steps: expand a ledger row or guidance item citing T1, tap the source link.
- Expected: the transcript or filing the quote came from. Actual: screener.in home page (with `#page=N` appended). This undercuts "every claim carries a verifiable quote".
- Fix: `lib/research/sources.ts` should store the real transcript URL (or the company page `https://www.screener.in/company/SYM/consolidated/#documents`), and `components/research/Report.tsx:39-41` (`sourceHref`) should not append `#page=` to non-PDF URLs.

**BUG 3 (Major for demo): "Dig in" on any non-cached stock starts a live Gemini run**
- Route: `/` -> Dig in on HAL (and every portfolio name except RELIANCE, TCS, ETERNAL, DIXON).
- Expected: demo never depends on a live scrape; cached or clear "not generated" state. Actual: `/research/HAL` calls `/api/research/HAL?stream=1`; with the limiter exhausted it shows "Live research is taking a breather... try again in 56 min". Cached demo symbols (TATAPOWER, DMART, PIDILITIND, IRCTC) are not in the 18-stock portfolio, so the Brief's Dig in rarely lands on a cached report.
- Screenshot: `dig_in.png`.
- Fix: precompute reports for the portfolio names that surface in the Brief (HAL, HDFCBANK, KAYNES, BAJFINANCE...), or have `components/research/ResearchView.tsx` show a "precomputed for N companies" state before launching a live run.

**BUG 4 (Major): failed/invalid lookups burn the live-research quota**
- Route: `/api/research/ZZZZNOTREAL`, `/research/NOPE`.
- Steps: request any well-formed but nonexistent symbol; `admit()` is called before the symbol is validated, so it counts against the per-IP budget. After a few of these every live run is blocked for about an hour (observed "again in 58 min"). Also `/research/NOPE` is retried by the client, so each page visit may burn more.
- Fix: `app/api/research/[symbol]/route.ts:~64` call `admit` only after the source-index lookup succeeds (or do not count failed runs), and cache negative lookups.

### Minor

**BUG 5 (Minor): "0 of 1 checkable promises kept" when there are 0 promises; empty ledger has no explanation**
- Route: `/research/DMART` (current API result has 0 promises). Verdict still claims "Management achieved the 500-store milestone..." while the ledger is empty.
- Fix: `components/research/Report.tsx:174` uses `Math.max(1, ...)`; render "No gradable promises found" when the graded count is 0 and show an empty-state message under "Promise ledger" (the section currently renders just "0 promises").
- Screenshot: `rp_dmart.png`.

**BUG 6 (Minor): local `web/.cache/research` and committed `public/data/research` disagree**
- DMART in `public/data/research/DMART.json` has 1 promise (delivered, cred 100); the API serves the older local cache with 0 promises (`readCachedReport` wins over the static file, `route.ts:16`). Local and Vercel will show different DMART pages.
- Fix: regenerate/clear `web/.cache/research` before commit or prefer the newer of the two.

**BUG 7 (Minor): reports contain graded promises with no evidence quote**
- DMART T2-g1 (delivered), ETERNAL T1-g1 (delivered), RELIANCE T3-p1 (missed) and T3-g5 (delivered) have `evidence: []`. Violates "every claim carries a verifiable quote" for the grade (the "said" quote exists).
- Fix: `lib/research/reconcile.ts` around lines 185-206: downgrade to `unverifiable`/`pending` or require at least one evidence cite for delivered/partial/missed.

**BUG 8 (Minor): unknown symbol returns HTTP 500**
- `/api/research/ZZZZNOTREAL` -> 500 `{"error":"No company found for symbol..."}` plus a stack trace in the server log. Expected 404. Fix: `app/api/research/[symbol]/route.ts:86` map "No company found" to 404.

**BUG 9 (Minor): malformed URL paths return raw JSON**
- `/company/%E0` and `/research/%E0` return a bare `{"error":"Invalid symbol..."}` 400 with no layout, nav or title, and a 404 favicon request. Expected: the styled not-found page. Fix: the proxy/middleware that validates symbols should rewrite page routes to `app/not-found.tsx`.

**BUG 10 (Minor, data): possible price discontinuity on 30 Oct**
- RELIANCE 1164.9 -> 1300 (+11.6%) and DIXON 11000 -> 12319 (+12%) on 2026-10-30 (results day). May be real; worth verifying against the Yahoo adjusted series since it drives the chart's largest feature and the Alerts calibration. `pipeline/build_snapshot.py` price fetch.
- Screenshot: `company_reliance.png`.

### Polish

- **BUG 11: Done button and chips below 44px tap target.** Done is `h-9` (36px) at `components/FilingCard.tsx:~142`; "More" 37x32; the symbol link in rows is 18px tall.
- **BUG 12: Gauge "TOO EARLY" label collides with the arc end** (`rp_dmart.png`); `Report.tsx:94-95`. Shorten to "early" or shrink arc.
- **BUG 13: "Delivered" heading in an expanded row is the "actual" text even when the outcome is Partial/Missed** (TATAPOWER row 1 is "Partial" but the block is headed DELIVERED). Rename to "What happened" (`Report.tsx` PromiseRow).
- **BUG 14: credibility wording vs counts.** IRCTC shows "Mostly delivers - 2 of 6 checkable promises kept" (score 67 counts partial as half). Say "2 kept, 4 partial".
- **BUG 15: copy.** "1 investor meetings" (pluralisation, `BriefView.tsx:~190`); subtitle on research reports reads "14 Nov · Company" (stray word); chart header says "61d" while the portfolio column says "60D"; Revenue numbers in the company results table nearly touch ("2,58,898 2,69,496") at 390px.
- **BUG 16: classification.** BAJFINANCE "Results - General Updates" (7 Nov) and HAL "Management change" tagged with HAL's -2.1% price chip are correct but weak; the Alerts list labels a Titan commercial paper redemption "Fund raise".
- Note: report verdict for RELIANCE says Rs 330,601 crore revenue while the table shows 3,32,861 (different definition: sales vs total income). Consider footnote.
