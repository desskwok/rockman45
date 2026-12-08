// ego/audit_extra.mjs — measure opp + map rows/buttons for cross-view row comparison
import fs from "node:fs";
const OUT = "C:/Users/kwoky/Temp/rockman45/ego/audit_out";
const task = await taskSpace("auditx-" + Date.now());
const page = task.page("p1");
const wait = (ms) => page.waitForTimeout(ms);
const ev = (expr) => page.evaluate(expr);
const KEYS = ["backgroundColor","backgroundImage","color","boxShadow","clipPath","fontSize","fontFamily","fontWeight","letterSpacing","borderTopWidth","borderTopColor","borderTopLeftRadius","paddingTop","paddingRight","paddingLeft","paddingBottom","gap","minHeight","opacity"];
function mExpr(sels, scope){return `(() => { const KEYS=${JSON.stringify(KEYS)},SELS=${JSON.stringify(sels)},SC=${JSON.stringify(scope||null)}; const root=SC?document.querySelector(SC):document; const out=[]; for(const sel of SELS){ const el=(root||document).querySelector(sel); if(!el){out.push({sel,missing:true});continue;} const cs=getComputedStyle(el),o={sel}; for(const k of KEYS)o[k]=String(cs[k]); const r=el.getBoundingClientRect(); o.rect=[Math.round(r.x),Math.round(r.y),Math.round(r.width),Math.round(r.height)]; out.push(o);} return JSON.stringify(out); })()`;}
async function measure(s,sc){return JSON.parse(await ev(mExpr(s,sc)));}
async function shot(n){const r=await page.cdp("Page.captureScreenshot",{format:"png"});fs.writeFileSync(OUT+"/"+n,Buffer.from(r.data,"base64"));return OUT+"/"+n;}
async function boot(){await page.goto("http://localhost:8000/");await page.waitForLoadState("domcontentloaded");await wait(300);}
const res={shots:[],elements:{}};
await boot(); await ev("(() => __t.openOpp(true))()"); await wait(250);
res.shots.push(await shot("view_opp.png"));
res.elements.opp = await measure(["#opp-home","#ov-go","#oppview .ov-card"],"#oppview");
await boot(); await ev("(() => __t.openMap(true))()"); await wait(250);
res.shots.push(await shot("view_map.png"));
res.elements.map = await measure(["#mp-home","#mapview .mp-node","#mapview .mp-go","#mapview .mp-choice"],"#mapview");
fs.writeFileSync(OUT+"/raw_extra.json", JSON.stringify(res,null,2));
console.log("DONE", JSON.stringify(res.shots));
process.exit(0);
