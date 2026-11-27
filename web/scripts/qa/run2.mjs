import * as c from "./cdp.mjs";
const L=(...a)=>console.log(...a);
const clickText=(t,sel="button,a,[role=tab],[role=radio]")=>c.ev(`(()=>{const e=[...document.querySelectorAll('${sel}')].find(e=>e.innerText.trim()===${JSON.stringify(t)}||e.getAttribute('aria-label')===${JSON.stringify(t)});if(!e)return false;e.click();return true})()`);
const hero=()=>c.ev(`document.querySelector('p[class*="25px"]')?.innerText`);
const cards=()=>c.ev(`document.querySelectorAll('section[aria-label="Worth your time"] article').length`);
await c.launch();
try{
await c.setup("light");
await c.goto("/",1800);
for(const w of ["24h","3d","7d","30d"]){
  L("click",w,await clickText(w)); await c.sleep(500);
  L(w,"| hero:",JSON.stringify(await hero()),"| cards:",await cards(),"|",await c.ev(`[...document.querySelectorAll('p')].map(p=>p.innerText).find(t=>/cleared/.test(t))`));
  await c.shot("brief_"+w);
}
// 7d: inspect results card
await clickText("7d");await c.sleep(400);
L("results card text:",await c.ev(`(()=>{const a=[...document.querySelectorAll('article')].find(a=>/Revenue/.test(a.innerText));return a?a.innerText.replace(/\s+/g," "):null})()`));
L("mgmt cards:",await c.ev(`[...document.querySelectorAll('article')].filter(a=>/Appointed|Resigned|Retired/.test(a.innerText)).map(a=>a.innerText.replace(/\s+/g," ").slice(0,260))`));
// links
L("links:",JSON.stringify(await c.ev(`[...document.querySelectorAll('a')].filter(a=>/^Filing/.test(a.innerText.trim())).map(a=>[a.href.slice(0,60),a.target,a.rel]).filter((x,i)=>!x[0].startsWith('https')||x[1]!='_blank'||!/noopener/.test(x[2])).slice(0,10)`)),"total",await c.ev(`[...document.querySelectorAll('a')].filter(a=>/^Filing/.test(a.innerText.trim())).length`));
L("small tap targets:",JSON.stringify(await c.ev(`[...document.querySelectorAll('button,a')].map(e=>{const r=e.getBoundingClientRect();return [e.innerText.trim().slice(0,15)||e.getAttribute('aria-label'),Math.round(r.width),Math.round(r.height)]}).filter(x=>x[2]>0&&(x[2]<36||x[1]<36)).slice(0,15)`)));
// Done persist
await clickText("24h");await c.sleep(300);
L("done click",await clickText("Done"));await c.sleep(500);
L("after done hero:",JSON.stringify(await hero()));await c.shot("brief_done");
L("LS:",await c.ev(`JSON.stringify(Object.fromEntries(Object.entries(localStorage)))`));
await c.goto("/",1800);
L("after reload hero:",JSON.stringify(await hero()),"cards",await cards());
await c.shot("brief_done_reload");
L("undo",await clickText("Undo"));await c.sleep(300);
// Buried
L("buried click",await c.ev(`(()=>{const b=[...document.querySelectorAll('section[aria-label="Buried routine filings"] button')][0];b?.click();return !!b})()`));await c.sleep(500);
await c.shot("brief_buried");
L("buried rows:",await c.ev(`document.querySelectorAll('section[aria-label="Buried routine filings"] a').length`));
// Dig in
L("dig",await clickText("Dig in")); await c.sleep(2500); L("url after dig:",await c.ev("location.pathname")); await c.shot("dig_in");
L("issues",JSON.stringify(c.issues()));
// bad url filing in 30d
await c.goto("/",1500);await clickText("30d");await c.sleep(500);
L("cards with '-' href:",await c.ev(`[...document.querySelectorAll('a')].filter(a=>/^Filing/.test(a.innerText.trim())&&!a.href.startsWith('https')).map(a=>a.href+' '+a.closest('article')?.innerText.slice(0,60))`));
L("30d crit card sample href:",await c.ev(`[...document.querySelectorAll('a')].filter(a=>/^Filing/.test(a.innerText.trim())).length`));
await c.shot("brief_30d_full");
}finally{await c.close()}
