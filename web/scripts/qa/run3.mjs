import * as c from "./cdp.mjs";
const L=(...a)=>console.log(...a);
const clickText=(t,sel="button,a")=>c.ev(`(()=>{const e=[...document.querySelectorAll('${sel}')].find(e=>e.innerText.trim().startsWith(${JSON.stringify(t)})||e.getAttribute('aria-label')===${JSON.stringify(t)});if(!e)return false;e.click();return true})()`);
await c.launch();
try{
await c.setup("light");
await c.goto("/",1500);
await c.ev("localStorage.clear()");await c.goto("/",1500);
L("buried",await c.ev(`(()=>{const b=document.querySelector('section[aria-label="Buried routine filings"] button');b.click();return b.getAttribute('aria-expanded')})()`));await c.sleep(300);
L("group",await c.ev(`(()=>{const b=document.querySelectorAll('section[aria-label="Buried routine filings"] li button')[0];b.click();return b.innerText})()`));await c.sleep(300);
L("rows",await c.ev(`document.querySelectorAll('section[aria-label="Buried routine filings"] li li').length`));
await c.shot("brief_buried");
L("Done",await clickText("Done"));await c.sleep(400);
L("cleared section:",await c.ev(`[...document.querySelectorAll('button')].map(b=>b.innerText.trim()).filter(t=>/cleared|Undo|Show/i.test(t))`));
await c.shot("brief_caughtup");
L("clear LS");await c.ev("localStorage.clear()");await c.goto("/",1500);
L("dig",await clickText("Dig in"));await c.sleep(2500);L("path",await c.ev("location.pathname"));await c.shot("dig_in");
L("issues",JSON.stringify(c.issues()));
}finally{await c.close()}
