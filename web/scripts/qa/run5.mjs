import * as c from "./cdp.mjs";
const L=(...a)=>console.log(...a);
const clickT=(t)=>c.ev(`(()=>{const e=[...document.querySelectorAll('button,[role=radio],[role=tab]')].find(e=>e.innerText.trim()===${JSON.stringify(t)});if(!e)return false;e.click();return true})()`);
const T=async(n=2500)=>(await c.ev('document.body.innerText')).split(String.fromCharCode(10)).filter(Boolean).join(' | ').slice(0,n);
const rows=()=>c.ev(`[...document.querySelectorAll('a[href^="/company/"]')].map(a=>a.getAttribute('href').slice(9))`);
await c.launch();
try{
await c.setup("light");
await c.goto("/portfolio",1800);
L("rows",(await rows()).length,"svgs",await c.ev(`document.querySelectorAll('a[href^="/company/"] svg').length`),"paths",await c.ev(`[...document.querySelectorAll('a[href^="/company/"] svg path')].filter(p=>(p.getAttribute('d')||'').length>20).length`));
L("A-Z",(await rows()).join(","));
await clickT("Day");await c.sleep(300);L("Day",(await rows()).join(","));
await clickT("PAT YoY");await c.sleep(300);L("PAT",(await rows()).join(","));await c.shot("portfolio_pat");
await clickT("A–Z");await c.sleep(300);L("A-Z again",(await rows()).slice(0,4).join(","));
await c.ev(`document.querySelector('a[href="/company/RELIANCE"]').click()`);await c.sleep(2000);
L("path",await c.ev("location.pathname"));
await c.shot("company_reliance");
L(await T());
L("buttons",await c.ev(`[...document.querySelectorAll('a,button')].map(e=>e.innerText.trim()).filter(Boolean).join(' / ')`));
L("tbl rows",await c.ev(`document.querySelectorAll('table tr').length`),"cols",await c.ev(`[...document.querySelectorAll('table tr:first-child th, table tr:first-child td')].map(x=>x.innerText).join(',')`));
L("issues",JSON.stringify(c.issues()));
// chart interaction
L("chart svg",await c.ev(`document.querySelectorAll('svg[role=img], svg').length`));
await c.goto("/company/NOTREAL",1500);L("NOTREAL:",await T());
await c.goto("/company/TCS",1800);await c.shot("company_tcs");L("TCS bank-less ok:",await T());
await c.goto("/company/HDFCBANK",1800);await c.shot("company_hdfcbank");
L("HDFCBANK:",await T());
L("issues",JSON.stringify(c.issues()));
}finally{await c.close()}
