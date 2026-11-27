import * as c from "./cdp.mjs";
const L=(...a)=>console.log(...a);
const T=async(n=1500)=>(await c.ev('document.body.innerText')).split(String.fromCharCode(10)).filter(Boolean).join(' | ').slice(0,n);
await c.launch();
try{
await c.setup("light");
await c.goto("/research",1500);await c.shot("research_home");
L("HOME:",await T(900));
L("suggest links",await c.ev(`[...document.querySelectorAll('a[href^="/research/"]')].map(a=>a.getAttribute('href')).join(',')`));
// search
const inp=await c.ev(`(()=>{const i=document.querySelector('input');return i?i.outerHTML.slice(0,200):null})()`);L("input:",inp);
await c.ev(`(()=>{const i=document.querySelector('input');i.focus();const s=Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set;s.call(i,'tata');i.dispatchEvent(new Event('input',{bubbles:true}))})()`);await c.sleep(500);
L("after typing 'tata':",await T(700));await c.shot("research_search_tata");
await c.ev(`(()=>{const i=document.querySelector('input');const s=Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set;s.call(i,'zzzz');i.dispatchEvent(new Event('input',{bubbles:true}))})()`);await c.sleep(500);
L("after 'zzzz':",await T(500));await c.shot("research_search_zzzz");
for(const sym of ["TATAPOWER","DMART","PIDILITIND","IRCTC","RELIANCE","TCS","DIXON","ETERNAL"]){
  const t0=Date.now();
  await c.goto("/research/"+sym,600);
  for(let i=0;i<30;i++){ if(await c.ev(`!!document.querySelector('section[aria-label="Credibility"]')`))break; await c.sleep(200);}
  const ttr=Date.now()-t0;
  // expand all
  const n=await c.ev(`(()=>{const bs=[...document.querySelectorAll('ul button[aria-expanded="false"]')];bs.forEach(b=>b.click());return bs.length})()`);await c.sleep(400);
  const info=await c.ev(`(()=>{const g=document.querySelector('section[aria-label="Credibility"]');const links=[...document.querySelectorAll('a[href]')].filter(a=>a.href.startsWith('http')&&!a.href.startsWith(location.origin));return {cred:g?g.innerText.split(String.fromCharCode(10)).filter(Boolean).join(' | ').slice(0,260):null,links:links.length,pdfPage:links.filter(a=>/#page=\d+/.test(a.href)).length,nonHttps:links.filter(a=>!a.href.startsWith('https')).length,badRel:links.filter(a=>!/noopener/.test(a.rel)||a.target!=='_blank').length,quotes:document.querySelectorAll('blockquote').length,labels:[...document.querySelectorAll('span,p')].filter(e=>/^(Said|Evidence|Actual|Target)$/i.test(e.innerText.trim())).length,footer:document.querySelector('footer')?.innerText.split(String.fromCharCode(10)).join(' | ')}})()`);
  const p=await c.ev(c.probe);
  await c.shot("research_"+sym);
  L(sym,"ready in ms",ttr,"expanded",n,JSON.stringify(info),"probe",JSON.stringify({h:p.hscroll,over:p.over,bad:p.bad}),"issues",JSON.stringify(c.issues()));
}
// dark for TATAPOWER top viewport
await c.setup("dark");await c.goto("/research/TATAPOWER",2000);await c.shot("research_TATAPOWER_dark");
}finally{await c.close()}
