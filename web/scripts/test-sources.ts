/** Live test of sources + pdf + quote-verify (no LLM). Usage: npx tsx scripts/test-sources.ts TATAPOWER DIXON */
import { fetchSources } from "../lib/research/sources";
import { readPdf } from "../lib/research/pdf";
import { makeVerifier } from "../lib/research/verify";
import { tableToQuarters } from "../lib/research/pipeline";

async function main() {
  const symbols = process.argv.slice(2);
  for (const sym of symbols.length ? symbols : ["TATAPOWER", "DIXON"]) {
    console.log(`\n===== ${sym} =====`);
    const b = await fetchSources(sym.toUpperCase());
    console.log("name:", b.name, "| table quarters:", b.table?.quarters.slice(-3).join(", "), "| bank:", b.table?.isBank);
    console.log("rows:", Object.keys(b.table?.rows ?? {}).join(", "));
    console.log("latest quarters:", JSON.stringify(tableToQuarters(b.table, b.screenerUrl, 2)));
    console.log("AR:", b.annualReport?.label, b.annualReport?.url);
    for (const t of b.transcripts) console.log(" ", t.id, t.label, t.url);
    const t = b.transcripts[0];
    const t0 = Date.now();
    const pages = await readPdf(t.url);
    const chars = pages.reduce((n, p) => n + p.text.length, 0);
    console.log(`read ${t.id}: ${pages.length} pages, ${chars} chars, ${Date.now() - t0}ms`);
    const mid = pages[Math.floor(pages.length / 2)];
    console.log("sample p" + mid.page + ":", mid.text.slice(0, 220));
    const verify = makeVerifier(pages);
    const words = mid.text.split(" ");
    const real = words.slice(40, 70).join(" ");
    const slightlyOff = words.slice(40, 70).map((w, i) => (i % 9 === 4 ? "xyz" : w)).join(" "); // ~89% overlap
    const fake = "We will triple our revenue every quarter and expand into twelve new countries by next March without any capital expenditure";
    console.log("verify real     :", JSON.stringify(verify(real, 1)), "(claimed page 1 -> should correct to", mid.page + ")");
    console.log("verify near     :", JSON.stringify(verify(slightlyOff, mid.page)));
    console.log("verify fabricated:", JSON.stringify(verify(fake, mid.page)));
  }
}
main().catch((e) => {
  console.error(e);
  process.exit(1);
});
