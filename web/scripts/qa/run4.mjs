import * as c from "./cdp.mjs";
const L=(...a)=>console.log(...a);
const click=(label)=>c.ev(`(()=>{const e=document.querySelector('[aria-label=${JSON.stringify(label)}]');if(!e)return 'missing';if(e.disabled)return 'disabled';e.click();return 'ok'})()`);
const rule=()=>c.ev(`document.querySelector('section[aria-label="Alert rule"]').innerText.replace(/\s+/g,' ')`);
const cal=()=>c.ev(`document.querySelector('section[aria-label="Alert rule"]').innerText.match(/would have fired[\s\S]*?days\./)?.[0].replace(/\s+/g,' ')`);
await c.launch();
try{
await c.setup("light");
await c.goto("/alerts",1500);await c.ev("localStorage.clear()");await c.goto("/alerts",1500);
L("default:",await rule());L("cal:",await cal());
const cnt=()=>c.ev(`document.querySelectorAll('section[aria-label]:not([aria-label="Alert rule"]) li, main li').length`);
L("labels:",await c.ev(`[...document.querySelectorAll('[aria-label]')].map(e=>e.getAttribute('aria-label')).filter(x=>/crease|Remove|Add/.test(x))`));
for(const lab of ["Decrease price move","Decrease volume multiple"]){}
const labs=await c.ev(`[...document.querySelectorAll('[aria-label^="Decrease"]')].map(e=>e.getAttribute('aria-label'))`);
for(const dl of labs){
  const il=dl.replace("Decrease","Increase");
  for(let i=0;i<40;i++){ if((await click(dl))!=="ok")break; }
  L("MIN",dl,"=>",await rule(),"|",await cal());await c.shot("alerts_min_"+dl.replace(/\W+/g,"_"));
  L("issues",JSON.stringify(c.issues()));
  for(let i=0;i<80;i++){ if((await click(il))!=="ok")break; }
  L("MAX",il,"=>",await rule(),"|",await cal());await c.shot("alerts_max_"+dl.replace(/\W+/g,"_"));
}
await c.ev("0");
L("LS",await c.ev(`JSON.stringify(Object.fromEntries(Object.entries(localStorage)))`));
await c.goto("/alerts",1500);L("reload:",await rule());
// remove category
L("remove",await click("Remove Results"));await c.sleep(300);L(await cal());
await c.goto("/alerts",1500);L("persist after remove:",await rule());
L("remove all cats:");
for(let i=0;i<10;i++){const r=await c.ev(`(()=>{const e=document.querySelector('[aria-label^="Remove "]');if(!e)return 0;e.click();return 1})()`);if(!r)break;await c.sleep(100)}
L(await rule(),"|",await cal());await c.shot("alerts_nocats");
L("issues",JSON.stringify(c.issues()));
await c.ev("localStorage.clear()");
L("show older",await c.ev(`(()=>{const b=[...document.querySelectorAll('button')].find(b=>/Show older/.test(b.innerText));b?.click();return !!b})()`));await c.goto("/alerts",800);
}finally{await c.close()}
