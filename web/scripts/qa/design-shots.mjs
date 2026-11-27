// Design review screenshots (viewport-sized, 390x844) of the key screens. Usage: node design-shots.mjs <prefix> [base] [scheme]
import { launch, setup, goto, shot, close, ev, sleep } from "./cdp.mjs";
const prefix = process.argv[2] || "before", base = process.argv[3] || "http://localhost:3000", scheme = process.argv[4] || "light";
const only = process.argv[5] ? process.argv[5].split(",") : null;
await launch(); await setup(scheme);
const pages = [["brief", "/?w=3d"], ["alerts", "/alerts"], ["portfolio", "/portfolio"], ["company", "/company/TITAN"], ["research-home", "/research"], ["research", "/research/TATAPOWER"]];
const hideDev = `(()=>{const s=document.createElement('style');s.textContent='nextjs-portal{display:none!important}';document.head.appendChild(s)})()`;
for (const [n, p] of pages) {
  if (only && !only.includes(n)) continue;
  await goto(base + p, 2500);
  await ev(hideDev).catch(() => {});
  if (n === "brief") await ev(`(()=>{const b=[...document.querySelectorAll('button')].find(b=>/^3d$/i.test(b.textContent.trim()));b&&b.click();})()`).catch(()=>{});
  if (n === "research") for (let i = 0; i < 60; i++) { if (await ev(`!!document.querySelector('section[aria-label="Credibility"]')`)) break; await sleep(500); }
  await sleep(n === "research" ? 1800 : 600);
  await shot(`${prefix}-${scheme}-${n}`, false);
  if (n === "research" || n === "brief") { await ev("(document.querySelector('.pager-panel[data-active]')||window).scrollTo(0, 820)"); await sleep(400); await shot(`${prefix}-${scheme}-${n}-2`, false); }
  if (n === "research") {
    await ev("(document.querySelector('.pager-panel[data-active]')||window).scrollTo(0, 1640)"); await sleep(400); await shot(`${prefix}-${scheme}-${n}-3`, false);
    // Expand the first promise row and show its receipts.
    await ev(`(()=>{const b=document.querySelector('section[aria-label="Promise ledger"] li button[aria-expanded]');b&&b.click();b&&b.closest('li').scrollIntoView({block:'start'});})()`); await sleep(500);
    await shot(`${prefix}-${scheme}-${n}-receipts`, false);
  }
}
await close();
console.log("done");
