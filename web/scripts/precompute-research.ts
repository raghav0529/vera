/**
 * Precompute research reports into public/data/research/{SYMBOL}.json so the demo never needs a live call.
 * Usage (from web/): npx tsx scripts/precompute-research.ts [SYMBOL ...]   (needs GEMINI_API_KEY in .env.local)
 * Default list: TATAPOWER DMART PIDILITIND IRCTC RELIANCE TCS DIXON ETERNAL. Add --refresh to ignore existing files.
 */
import fs from "node:fs";
import path from "node:path";
import { loadEnv } from "./env";
loadEnv();
import { reportFile, runResearch, readCachedReport } from "../lib/research/pipeline";

const DEFAULTS = ["TATAPOWER", "DMART", "PIDILITIND", "IRCTC", "RELIANCE", "TCS", "DIXON", "ETERNAL"];

async function main() {
  const args = process.argv.slice(2);
  const refresh = args.includes("--refresh");
  const symbols = args.filter((a) => !a.startsWith("--")).map((s) => s.toUpperCase());
  let failed = 0;
  for (const sym of symbols.length ? symbols : DEFAULTS) {
    if (!refresh && readCachedReport(sym)) {
      console.log(`${sym}: already cached, skipping`);
      continue;
    }
    try {
      const r = await runResearch(sym, (e) => e.type === "stage" && console.log(`  [${sym}] ${Math.round(e.progress * 100)}% ${e.message}`));
      const s = r.ledger.scorecard;
      console.log(
        `${sym}: OK  credibility ${r.ledger.credibility}  D${s.delivered}/P${s.partial}/M${s.missed}/pend${s.pending}/unv${s.unverifiable}  ` +
          `${r.cost.calls} calls, ${r.cost.inputTokens}+${r.cost.outputTokens} tok, ${(r.cost.ms / 1000).toFixed(0)}s -> ${reportFile(sym)}`,
      );
    } catch (e) {
      failed++;
      console.error(`${sym}: FAILED ${(e as Error).message}`);
    }
  }
  writeIndex();
  process.exit(failed ? 1 : 0);
}

/** public/data/research/index.json — the list of instantly-available reports (UI suggests these when live is busy). */
function writeIndex() {
  const dir = path.dirname(reportFile("X"));
  const symbols = fs
    .readdirSync(dir)
    .filter((f) => /^[A-Z0-9&-]+\.json$/.test(f) && f !== "index.json")
    .map((f) => f.replace(/\.json$/, ""))
    .sort();
  fs.writeFileSync(path.join(dir, "index.json"), JSON.stringify({ symbols, generatedAt: new Date().toISOString() }) + "\n");
  console.log(`index.json: ${symbols.length} cached reports`);
}
main();
