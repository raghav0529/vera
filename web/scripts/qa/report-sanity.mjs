import fs from "node:fs";
const dir=new URL("../../public/data/research/",import.meta.url);
for(const f of fs.readdirSync(dir)){
 const r=JSON.parse(fs.readFileSync(new URL(f,dir)));const L=r.ledger,P=L.promises;const issues=[];
 const by={};P.forEach(p=>by[p.outcome]=(by[p.outcome]||0)+1);
 for(const k of Object.keys(L.scorecard)) if((by[k]||0)!==L.scorecard[k])issues.push(`scorecard ${k} ${L.scorecard[k]} vs counted ${by[k]||0}`);
 const sids=new Set(r.sources.map(s=>s.id));
 const chk=(c,w)=>{ if(!c||!c.quote?.trim())issues.push("no quote "+w); else if(!sids.has(c.sourceId))issues.push("bad sourceId "+c.sourceId+" "+w)};
 P.forEach(p=>{chk(p.said,p.id+".said"); if(["delivered","partial","missed"].includes(p.outcome)&&!p.evidence.length)issues.push(`${p.id} graded ${p.outcome} w/o evidence`); p.evidence.forEach((e,i)=>chk(e,p.id+".ev"+i)); if(!p.actual&&["delivered","partial","missed"].includes(p.outcome))issues.push(p.id+" no actual")});
 r.guidance.forEach((g,i)=>chk(g.cite,"guid"+i)); r.bullBear.bull.forEach((g,i)=>chk(g.cite,"bull"+i));r.bullBear.bear.forEach((g,i)=>chk(g.cite,"bear"+i));
 const graded=(by.delivered||0)+(by.partial||0)+(by.missed||0);
 const srcNoUrl=r.sources.filter(s=>!/^https:/.test(s.url)).map(s=>s.id+":"+s.url);
 const generic=r.sources.filter(s=>/screener\.in\/?$/.test(s.url)).map(s=>s.id);
 const pages=P.flatMap(p=>[p.said,...p.evidence]).filter(c=>c.page!=null).length;
 const missingSrcLinks=r.sources.filter(s=>s.url==="https://www.screener.in/");
 console.log(f,"promises",P.length,"graded",graded,JSON.stringify(by),"cred",L.credibility,"quarters",[...new Set(P.map(p=>p.madeIn))].join(","),"| guid",r.guidance.length,"bull",r.bullBear.bull.length,"bear",r.bullBear.bear.length,"| cites w/ page",pages,"| generic screener url sources",generic.join(","),"| cost",JSON.stringify(r.cost));
 console.log("   verdict:",L.verdict);console.log("   issues:",issues.length?issues.join("; "):"none"," nonhttps:",srcNoUrl.join(","));
 const lens=[L.verdict.length,r.business.oneLiner.length];
}
