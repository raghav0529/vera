import * as c from "./cdp.mjs";
await c.launch();
try{await c.setup("light");await c.goto("/research/TATAPOWER",1500);
console.log(await c.ev(`(()=>{document.querySelectorAll('ul button[aria-expanded="false"]').forEach(b=>b.click());return null})()`));await c.sleep(400);
console.log(JSON.stringify(await c.ev(`[...document.querySelectorAll('figcaption a')].slice(0,6).map(a=>a.href+' :: '+a.innerText)`),null,1));
console.log(await c.ev(`document.querySelectorAll('a[href*="#page"]').length`));
await c.goto("/research/DMART",1500);console.log(await c.ev(`document.querySelector('section[aria-label="Credibility"]').innerText.split(String.fromCharCode(10)).join(' | ')`));
}finally{await c.close()}
