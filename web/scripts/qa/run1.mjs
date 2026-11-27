import * as c from "./cdp.mjs";
const routes=["/","/alerts","/portfolio","/company/RELIANCE","/company/NOTREAL","/company/%E0","/research","/research/TATAPOWER","/research/DMART","/research/PIDILITIND","/research/%E0","/research/NOPE"];
const res=[];
await c.launch();
try{
for(const scheme of ["light","dark"]){
  await c.setup(scheme);
  for(const r of routes){
    const t0=Date.now();
    await c.goto(r,2000);
    const p=await c.ev(c.probe);
    const name=(r==="/"?"home":r.slice(1).replace(/[\/%]/g,"_"))+"_"+scheme;
    await c.shot(name);
    res.push({route:r,scheme,probe:p,issues:c.issues()});
    console.log(scheme,r,JSON.stringify(p),JSON.stringify(c.issues()));
  }
}}finally{await c.close()}
