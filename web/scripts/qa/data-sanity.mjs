import fs from "node:fs";
const s=JSON.parse(fs.readFileSync(new URL("../../public/data/snapshot.json",import.meta.url)));
const out=[];const bad=(m)=>out.push(m);
for(const f of s.filings){
 if(!f.title||!f.title.trim())bad(`empty title ${f.id} ${f.symbol}`);
 if(f.title&&/…$/.test(f.title)) {} 
 const t=f.importance>=70?"critical":f.importance>=40?"notable":"routine";
 if(t!==f.tier)bad(`tier mismatch ${f.id} ${f.symbol} imp=${f.importance} tier=${f.tier} (${f.title.slice(0,50)})`);
 if((f.tier==="critical"||f.tier==="notable")&&!(f.summary&&f.summary.trim()))bad(`no summary ${f.tier} ${f.id} ${f.symbol}`);
 if(f.url&&!f.url.startsWith("https://"))bad(`non-https url ${f.id} ${f.url}`);
 if(!f.url)bad(`no url ${f.id}`);
 if(f.summary&&/undefined|null|NaN/.test(f.summary+f.title))bad(`bad text ${f.id}`);
 if(f.enrich&&f.enrich.type==="person"&&!f.enrich.name)bad(`person no name ${f.id}`);
 if(f.enrich?.bioSource&&!f.enrich.bioSource.startsWith("https://"))bad(`bioSource non-https ${f.id}`);
}
const syms=new Set(s.companies.map(c=>c.symbol));
for(const f of s.filings)if(!syms.has(f.symbol))bad(`filing symbol not in companies ${f.symbol}`);
const ids=new Set();for(const f of s.filings){if(ids.has(f.id))bad("dup id "+f.id);ids.add(f.id)}
for(const c of s.companies){
 if(c.price==null||c.price.close==null||!isFinite(c.price.close))bad(`null price ${c.symbol}`);
 else{ if(!c.price.spark?.length)bad(`no spark ${c.symbol}`); const sp=c.price.spark||[];for(let i=1;i<sp.length;i++){if(Math.abs(sp[i]/sp[i-1]-1)>0.09)bad(`spark jump >9% ${c.symbol} idx${i} ${sp[i-1]}->${sp[i]}`)}
  const h=c.price.history||[];for(let i=1;i<h.length;i++){if(Math.abs(h[i].c/h[i-1].c-1)>0.09)bad(`history jump >9% ${c.symbol} ${h[i-1].d} ${h[i-1].c}->${h[i].c}`)}}
 const r=c.results; if(!r){bad(`no results ${c.symbol}`);continue}
 const q=r.quarters||[]; if(q.length<5)bad(`${c.symbol} only ${q.length} quarters`);
 
 for(const m of ["revenue","ebitda","pbt","pat"]){
   if(q[1]&&q[0][m]!=null&&q[1][m]){const exp=(q[0][m]/q[1][m]-1)*100; const st=r.qoq?.[m]; if(st==null)bad(`${c.symbol} ${m} qoq null`); else if(Math.abs(exp-st)>0.2)bad(`${c.symbol} ${m} qoq stored ${st} vs ${exp.toFixed(2)}`)}
   if(q[4]&&q[0][m]!=null&&q[4][m]){const exp=(q[0][m]/q[4][m]-1)*100; const st=r.yoy?.[m]; if(st==null)bad(`${c.symbol} ${m} yoy null`); else if(Math.abs(exp-st)>0.2)bad(`${c.symbol} ${m} yoy stored ${st} vs ${exp.toFixed(2)}`)}
   if(q[0][m]!=null&&q[1]?.[m]!=null&&q[1][m]<0)bad(`${c.symbol} ${m} prior negative base (pct misleading) ${q[1][m]}`)
 }
 if(q[4]&&q[4].quarter!==prevYear(q[0].quarter))bad(`${c.symbol} quarters[4]=${q[4].quarter} not year-ago of ${q[0].quarter}`);
}
function prevYear(q){const [m,y]=q.split(" ");return `${m} ${+y-1}`}
console.log("\nISSUES",out.length);console.log(out.join("\n"));
