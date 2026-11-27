import * as c from "./cdp.mjs";
const B = process.argv[2] || "http://localhost:3400";
const L = console.log;
await c.launch();
try {
  for (const scheme of ["light", "dark"]) {
    await c.setup(scheme);
    await c.goto(B + "/", 2000);
    L(scheme, "brief ext links:", await c.ev(`[...document.querySelectorAll('a[href]')].filter(a=>!a.href.startsWith(location.origin)).filter(a=>{const u=new URL(a.href);return u.protocol!=='https:'||u.pathname==='/'}).length`),
      "bad internal '-' links:", await c.ev(`[...document.querySelectorAll('a[href]')].filter(a=>a.href.endsWith('/-')).length`),
      "tick btn heights:", await c.ev(`[...new Set([...document.querySelectorAll('button')].filter(b=>/^(Tick off|Ticked off)$/.test(b.innerText.trim())).map(b=>Math.round(b.getBoundingClientRect().height)))].join(',')`));
    for (const sym of ["TATAPOWER", "DMART"]) {
      await c.goto(B + "/research/" + sym, 600);
      for (let i = 0; i < 30; i++) { if (await c.ev(`!!document.querySelector('section[aria-label="Credibility"]')`)) break; await c.sleep(200); }
      await c.ev(`[...document.querySelectorAll('ul button[aria-expanded="false"]')].forEach(b=>b.click())`); await c.sleep(400);
      // Receipts open in a bottom sheet now: open the first promise's receipts so the headers check has something to read.
      await c.ev(`(()=>{const b=document.querySelector('section[aria-label="Promise ledger"] li button[aria-expanded="false"]');b&&b.click()})()`); await c.sleep(600);
      L(sym, scheme, await c.ev(`document.querySelector('section[aria-label="Credibility"]').innerText.split(String.fromCharCode(10)).filter(Boolean).join(' | ').slice(0,300)`),
        "| rootLinks:", await c.ev(`[...document.querySelectorAll('a[href]')].filter(a=>a.href.startsWith('http')&&!a.href.startsWith(location.origin)&&new URL(a.href).pathname==='/').length`),
        "| hdrs:", await c.ev(`[...new Set([...document.querySelectorAll('p')].map(p=>p.innerText.trim()).filter(t=>/^(Said|What happened)$/.test(t)))].join(',')`),
        "| sub:", await c.ev(`document.querySelector('article p').innerText`));
      await c.shot(`fix_${sym}_${scheme}`, false);
    }
  }
  await c.setup("light");
  await c.goto(B + "/research/%E0", 1500);
  L("redirect ->", await c.ev("location.pathname+location.search"), await c.ev(`document.body.innerText.includes("wasn’t a valid stock symbol")`));
  await c.shot("fix_invalid", false);
} finally { await c.close(); }
