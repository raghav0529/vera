# VERA (Verified Equity Research Agent): setup, deploy and handoff guide

Written for: whoever runs, deploys or continues VERA, including a Claude Code session picking up the work.
Read with `CLAUDE.md` (working rules) and `README.md` (what VERA is).

---

## 1. State of the project

| Area | State |
|---|---|
| **Push** (`pipeline/`) | Snapshot of 243 NSE filings → 22 critical / 41 notable / 180 routine; results numbers from NSE XBRL (no LLM); 16 model calls in total. Static file: `web/public/data/snapshot.json`. |
| **Pull** (`web/lib/research/`) | 21 promise-ledger reports precomputed in `web/public/data/research/`. Live research for any other NSE ticker needs `GEMINI_API_KEY`. |
| **Frontend** (`web/`) | Mint canvas, one forest "hero" card per screen, lime accent, light and dark themes (`web/DESIGN.md`). Plain-language layer with lead sentences and a tap-to-explain glossary (`components/Term.tsx`). The tabs are a native swipe pager (`components/TabPager.tsx`). PWA icons are generated from `app/icon.svg`. |
| **Quality** | `npm run typecheck` is clean and the production build is green. `scripts/qa/fixcheck.mjs` and `scripts/qa/swipecheck.mjs` (13 gestures) pass, with no console/CSP errors and no horizontal scroll at 390 px. A fresh copy installs, type-checks, builds and serves every page with no keys. |
| **Security** | Rate-limited live research, an SSRF guard on fetched documents, CSP and security headers; forced refresh needs `VERA_REFRESH_SECRET`. |
| **Privacy** | `tools/share_check.py` must report "Clean" before any push or zip (section 2). |

**Local-only folders** (gitignored, never pushed):
- `private/`: personal notes.

---

## 2. Privacy gate (run before every push or zip)

```bash
python tools/share_check.py           # must end with "Clean"
```

`share_check.py` scans exactly what would be published:
- the repo files (everything git would commit);
- for API-key formats and the **exact values** in `web/.env.local`;
- for the git author's name, e-mail and handle, the local account name, any other e-mail address and private-LAN IP addresses;
- for any extra words listed in `private/blocked-terms.txt`.

It prints counts only, never values, and exits 1 if anything is found.

**Where secrets live:** only in `web/.env.local` (gitignored). Commits use the GitHub no-reply e-mail, set for this repo with `git config user.email <id>+<login>@users.noreply.github.com`.

---

## 3. Share as a zip / run on another machine

```bash
python tools/share_check.py --zip dist/VERA.zip
```
It builds the zip only when the scan is clean. The zip holds the repo files, under a top-level `VERA/` folder. It never includes `web/.env.local`, `private/`, `.venv`, `node_modules`, `.next`, caches or `.git`.

**On the new machine.** You need Node.js 20.9+, npm, and optionally Python 3.10+ and Chrome.
```bash
cd VERA/web
npm ci                      # exact versions from package-lock.json (an "allow-scripts" warning is harmless)
npm run dev                 # http://localhost:3000; works with NO keys
cp ../.env.example .env.local          # optional: add GEMINI_API_KEY (and GROQ_API_KEY) for live research

# optional: rebuild the push data (needs a network that can reach NSE)
cd .. && python -m venv .venv && .venv/bin/pip install -r pipeline/requirements.txt   # Windows: .venv\Scripts\pip
python pipeline/build_snapshot.py
```

**Claude Code on the new machine:**
- `CLAUDE.md` and `.claude/settings.json` carry over: the `frontend-design` plugin and its marketplace, and `.claude/skills/`.

---

## 4. Publish to GitHub

```bash
python tools/share_check.py    # must say Clean
git status                     # check: no .env.local, private/, dist/, node_modules, .next
git add -A
git commit -m "VERA: push digest + promise ledger for Indian equities"
gh repo create vera-research --public --source . --remote origin --push
```
- No `gh`? Create an empty repo at github.com/new, then run `git remote add origin <url>` and `git push -u origin main`.
- Afterwards, open the repo in a private browser window to confirm it is public.

---

## 5. Deploy to Vercel

**Dashboard (recommended):**
1. At vercel.com, choose **Add New → Project** and import the GitHub repo.
2. Set **Root Directory** to `web`. Leave the framework as Next.js and the build settings as the defaults.
3. Under **Environment Variables** (in the import screen, or later in **Project → Settings → Environment Variables**), add the following for **Production** (and Preview if you want):

   | Name | Needed? | Where to get it / meaning |
   |---|---|---|
   | `GEMINI_API_KEY` | For live research | aistudio.google.com/apikey (free tier) |
   | `GROQ_API_KEY` | Optional fallback | console.groq.com/keys |
   | `VERA_REFRESH_SECRET` | Optional | Any long random string; enables `/api/research/SYM?refresh=1&key=<secret>` |
   | `VERA_DAILY_LIVE_BUDGET` | Optional | Maximum uncached research runs per day (default 40) |
   | `VERA_MODEL_FAST`, `VERA_MODEL_SMART`, `VERA_GROQ_MODEL` | Optional | Model overrides; the defaults are tuned |

   With no keys at all, the deployment still serves the Brief and the 21 precomputed reports. `VERA_ORIGIN` isn't needed on Vercel.
4. Click **Deploy**. If you change env vars later, use **Deployments → ⋯ → Redeploy**; changes only apply to new deployments.

**CLI alternative:**
```bash
cd web
npx vercel login
npx vercel link
npx vercel env add GEMINI_API_KEY production   # paste the key at the prompt
npx vercel --prod
```

Never put keys in code, docs, commits, issues or chat. If a key is exposed, revoke it at its provider's console and create a new one.

**Verify the deployment** (from `web/`):
```bash
node scripts/qa/fixcheck.mjs https://<app>.vercel.app
node scripts/qa/swipecheck.mjs https://<app>.vercel.app
curl -sI https://<app>.vercel.app | grep -iE "content-security|x-frame|strict-transport"
curl -s https://<app>.vercel.app/api/research/TATAPOWER | head -c 200
```
Then open the app on a phone and add it to the home screen. Live research on a new ticker should either work (about 50 s) or fail gracefully, because exchange PDFs can be blocked from cloud IPs.

After deploying, put the live URL in `README.md` (the `**Live:**` line), commit and push. Vercel redeploys automatically.

---

## 6. Facts for anyone continuing the work

- **Gemini free tier:** 20 requests/day per model, resetting at midnight Pacific. `web/lib/research/llm.ts` and `pipeline/llm.py` walk a model chain and skip any model that reports a per-day 429. Groq (`openai/gpt-oss-120b`) is a weaker grader, so it's the fallback only.
- **Data sources:** NSE APIs need a homepage cookie, and many cloud IPs are blocked. The BSE JSON API returns 403. screener.in works. NSE "integrated filing" XBRL has results since 2025.
- **Low-RAM machines:** run `npm run typecheck` (it runs `next typegen` first) and then `VERA_SKIP_TYPECHECK=1 npm run build`. Run one server at a time, and never start a server while a build is running.
- **Next.js 16.4 with `cacheComponents`:** see `web/AGENTS.md`. The four tab routes all render `TabPager`, and tab switches use `history.pushState`, which Next syncs into `usePathname`.
- **Commands:**
  - `python pipeline/build_snapshot.py`
  - `cd web && npx tsx scripts/precompute-research.ts SYM... [--refresh]`
  - `node web/scripts/qa/{fixcheck,swipecheck}.mjs <base>`
  - `node web/scripts/qa/design-shots.mjs <prefix> <base> <light|dark>`
  - `node web/scripts/make-icons.mjs` (from `web/`)
