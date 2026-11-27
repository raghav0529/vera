import { spawn } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
export const BASE = "http://localhost:3300";
import { fileURLToPath } from "node:url";
export const SHOTS = fileURLToPath(new URL("./shots/", import.meta.url));
const CHROME = ["C:/Program Files/Google/Chrome/Application/chrome.exe","C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe"].find(fs.existsSync);
let proc, ws, id = 0; const pending = new Map(); export const events = [];
let sessionId;
export async function launch() {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "veraqa-"));
  proc = spawn(CHROME, ["--headless=new","--remote-debugging-port=9333","--user-data-dir="+dir,"--window-size=390,844","--no-first-run","--disable-gpu","--disable-extensions"],{stdio:"ignore"});
  let ver; for (let i=0;i<50;i++){ try{ ver = await (await fetch("http://127.0.0.1:9333/json/version")).json(); break;}catch{ await sleep(200);} }
  const targets = await (await fetch("http://127.0.0.1:9333/json/list")).json();
  const t = targets.find(x=>x.type==="page");
  ws = new WebSocket(t.webSocketDebuggerUrl);
  await new Promise(r=>ws.onopen=r);
  ws.onmessage = (m)=>{ const d = JSON.parse(m.data); if(d.id&&pending.has(d.id)){pending.get(d.id)(d);pending.delete(d.id);} else if(d.method) events.push(d); };
  for (const d of ["Page","Runtime","Network","Log"]) await send(d+".enable");
}
export const sleep = ms=>new Promise(r=>setTimeout(r,ms));
export function send(method, params={}) { return new Promise((res,rej)=>{ const i=++id; pending.set(i,d=>d.error?rej(new Error(method+": "+JSON.stringify(d.error))):res(d.result)); ws.send(JSON.stringify({id:i,method,params})); }); }
export async function setup(scheme="light") {
  await send("Emulation.setDeviceMetricsOverride",{width:390,height:844,deviceScaleFactor:3,mobile:true});
  await send("Emulation.setEmulatedMedia",{features:[{name:"prefers-color-scheme",value:scheme}]});
  await send("Emulation.setTouchEmulationEnabled",{enabled:true});
}
export async function goto(url, wait=1500) {
  events.length = 0;
  await send("Page.navigate",{url: url.startsWith("http")?url:BASE+url});
  await sleep(wait);
}
export async function ev(expr) { const r = await send("Runtime.evaluate",{expression:expr,awaitPromise:true,returnByValue:true}); if(r.exceptionDetails) throw new Error(JSON.stringify(r.exceptionDetails).slice(0,400)); return r.result.value; }
export async function shot(name, full=true) {
  fs.mkdirSync(SHOTS,{recursive:true});
  let params={format:"png"};
  if (full) { const m = await send("Page.getLayoutMetrics"); const h=Math.min(Math.ceil(m.cssContentSize.height),6000); params.clip={x:0,y:0,width:390,height:h,scale:1}; params.captureBeyondViewport=true; }
  const r = await send("Page.captureScreenshot",params);
  fs.writeFileSync(SHOTS+name+".png", Buffer.from(r.data,"base64"));
}
export function issues() {
  const out=[];
  for (const e of events) {
    if (e.method==="Runtime.consoleAPICalled" && ["error","warning"].includes(e.params.type)) out.push("console."+e.params.type+": "+e.params.args.map(a=>a.value??a.description).join(" ").slice(0,300));
    if (e.method==="Runtime.exceptionThrown") out.push("exception: "+JSON.stringify(e.params.exceptionDetails).slice(0,300));
    if (e.method==="Log.entryAdded" && ["error","warning"].includes(e.params.entry.level)) out.push("log."+e.params.entry.level+": "+e.params.entry.text+" "+(e.params.entry.url||""));
    if (e.method==="Network.loadingFailed") out.push("netfail: "+e.params.errorText+" "+(e.params.blockedReason||""));
    if (e.method==="Network.responseReceived" && e.params.response.status>=400) out.push("http"+e.params.response.status+" "+e.params.response.url);
  }
  return out;
}
export const probe = `(()=>{const de=document.documentElement;const t=document.body.innerText;
 const over=[...document.querySelectorAll('body *')].filter(e=>{const r=e.getBoundingClientRect();return r.width>0&&(r.right>de.clientWidth+1||r.left<-1)&&getComputedStyle(e).position!=='fixed'}).slice(0,5).map(e=>e.tagName+'.'+(e.className||'').toString().slice(0,60)+' r='+Math.round(e.getBoundingClientRect().right));
 const bad=(t.match(new RegExp('NaN|undefined|null|object Object|Infinity','g'))||[]);
 return {scrollW:de.scrollWidth,clientW:de.clientWidth,hscroll:de.scrollWidth>de.clientWidth,over,bad,len:t.length,title:document.title}})()`;
export async function close() { try{await send("Browser.close");}catch{} try{ws.close();}catch{} try{proc.kill();}catch{} }
