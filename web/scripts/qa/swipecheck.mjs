// Tab-pager swipe check with real CDP touch gestures. Usage: node swipecheck.mjs [base]
// Also captures a mid-swipe frame (finger held halfway) to prove both pages are on screen at once.
import { launch, setup, goto, close, ev, send, sleep, shot, issues } from "./cdp.mjs";
const base = process.argv[2] || "http://localhost:3000";

const touch = (type, x, y) => send("Input.dispatchTouchEvent", { type, touchPoints: type === "touchEnd" ? [] : [{ x, y }] });
async function drag(x0, y0, x1, y1, { steps = 12, ms = 180, hold = null } = {}) {
  await touch("touchStart", x0, y0);
  for (let i = 1; i <= steps; i++) {
    await touch("touchMove", x0 + ((x1 - x0) * i) / steps, y0 + ((y1 - y0) * i) / steps);
    await sleep(ms / steps);
  }
  if (hold) await hold();
  await touch("touchEnd");
  await sleep(1300);
  return ev("location.pathname");
}
const state = () => ev(`(()=>{const p=document.querySelector('[data-pager]');return p?{pos:+(p.scrollLeft/p.clientWidth).toFixed(2),active:[...p.children].findIndex(c=>c.hasAttribute('data-active')),title:document.title,tabCurrent:document.querySelector('nav [aria-current=page]')?.textContent.trim()}:null})()`);

const LEFT = [320, 430, 70, 436], RIGHT = [70, 430, 320, 436];
const cases = [
  ["Brief, swipe left → Alerts", "/", LEFT, "/alerts"],
  ["Alerts, swipe right → Brief", "/alerts", RIGHT, "/"],
  ["Alerts, swipe left → Portfolio", "/alerts", LEFT, "/portfolio"],
  ["Portfolio, swipe left → Research", "/portfolio", LEFT, "/research"],
  ["Research, swipe right → Portfolio", "/research", RIGHT, "/portfolio"],
  ["Brief, swipe right (first tab) stays", "/", RIGHT, "/"],
  ["Research, swipe left (last tab) stays", "/research", LEFT, "/research"],
  ["Brief, vertical scroll stays", "/", [200, 650, 215, 250], "/"],
  ["Brief, short drag snaps back", "/", [220, 430, 170, 432, 8, 700], "/"],
  ["Company page, swipe does nothing", "/company/TITAN", LEFT, "/company/TITAN"],
];

await launch(); await setup("light");
let fail = 0;
for (const [name, path, [x0, y0, x1, y1, steps, ms], want] of cases) {
  await goto(base + path, 2400);
  const got = await drag(x0, y0, x1, y1, { steps, ms });
  const s = await state();
  const settledOk = !s || (Number.isInteger(s.pos) && s.active === s.pos);
  const ok = got === want && settledOk;
  if (!ok) fail++;
  console.log(ok ? "PASS" : "FAIL", name, ok ? "" : `(got ${got}, ${JSON.stringify(s)})`);
}

// Tab tap glides instead of reloading, URL/title/tab follow; browser back glides back.
await goto(base + "/", 2400);
await ev(`window.__marker = 1`); // survives only if no full navigation happens
await ev(`[...document.querySelectorAll('nav a')].find(a=>a.textContent.includes('Portfolio')).click()`); await sleep(1400);
let s = await state();
const tapOk = (await ev("location.pathname")) === "/portfolio" && s.pos === 2 && (await ev("window.__marker")) === 1 && s.title.startsWith("Portfolio");
console.log(tapOk ? "PASS" : "FAIL", "tab tap glides to Portfolio without reload", tapOk ? "" : JSON.stringify(s)); if (!tapOk) fail++;
await ev("history.back()"); await sleep(1400);
s = await state();
const backOk = (await ev("location.pathname")) === "/" && s.pos === 0;
console.log(backOk ? "PASS" : "FAIL", "browser back glides to Brief", backOk ? "" : JSON.stringify(s)); if (!backOk) fail++;

// Mid-swipe frame: hold the finger halfway between Brief and Alerts.
await goto(base + "/", 2400);
let mid = null;
await drag(300, 430, 105, 434, { steps: 10, ms: 400, hold: async () => { await sleep(250); mid = await state(); await shot("swipe-midway", false); } });
const midOk = mid && mid.pos > 0.25 && mid.pos < 0.75;
console.log(midOk ? "PASS" : "FAIL", `mid-swipe shows both pages (pager at ${mid?.pos})`); if (!midOk) fail++;

const errs = issues().filter((i) => !/404/.test(i));
console.log("console/network issues:", errs.length ? errs : "none");
await close();
console.log(fail ? `${fail} FAILED` : "all swipe cases pass");
process.exit(fail ? 1 : 0);
