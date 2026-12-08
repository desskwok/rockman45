// medfix_shots.mjs —— 截 地圖 current node / 戰鬥 HP 面板，驗 filter 光暈
import fs from "node:fs";
const task = await taskSpace("medfix-" + Date.now());
const page = task.page("p1");
const ev = (s) => page.evaluate("(" + s + ")()");
const wait = (ms) => page.waitForTimeout(ms);
const DSF = 2;
await page.cdp("Emulation.setDeviceMetricsOverride", { width: 1280, height: 900, deviceScaleFactor: DSF, mobile: false });
await page.goto("http://localhost:8000/");
await page.waitForLoadState("domcontentloaded");
await ev("() => { localStorage.removeItem('rm45save'); }");
await page.reload();
await page.waitForLoadState("domcontentloaded");
await wait(400);
const out = {};

// ---- A) 地圖 current node ----
await ev("() => __t.startBattle()");
await wait(200);
const mapOk = await ev("() => __t.openMap(true)");
await wait(500);
const mapBox = await ev("() => { var e=document.querySelector('#mp-list .mp-node.cur'); if(!e) return null; var r=e.getBoundingClientRect(); var cs=getComputedStyle(e); return {x:r.x,y:r.y,w:r.width,h:r.height, filter:cs.filter, shadow:cs.boxShadow, border:cs.borderColor}; }");
let r1 = await page.cdp("Page.captureScreenshot", { format: "png" });
fs.writeFileSync("C:/Users/kwoky/Temp/rockman45/shots/medfix_map.png", Buffer.from(r1.data, "base64"));
out.map = { mapOk, box: mapBox };

// ---- B) 戰鬥 HP 面板 ----
await ev("() => { var b=document.querySelector('#mapview .mp-back, #mapview .mp-close'); if(b) b.click(); }");
await wait(200);
await ev("() => __t.startBattle()");
await wait(700);
const hp = await ev("() => { var e=document.querySelector('.hp-block'); if(!e) return null; var r=e.getBoundingClientRect(); var cs=getComputedStyle(e); return {x:r.x,y:r.y,w:r.width,h:r.height, filter:cs.filter, shadow:cs.boxShadow, ff:cs.fontFamily, ls:cs.letterSpacing, clip:cs.clipPath}; }");
let r2 = await page.cdp("Page.captureScreenshot", { format: "png" });
fs.writeFileSync("C:/Users/kwoky/Temp/rockman45/shots/medfix_battle.png", Buffer.from(r2.data, "base64"));
out.hp = hp;
out.dsf = DSF;
out.sizes = [fs.statSync("C:/Users/kwoky/Temp/rockman45/shots/medfix_map.png").size, fs.statSync("C:/Users/kwoky/Temp/rockman45/shots/medfix_battle.png").size];
console.log(JSON.stringify(out));
process.exit(0);
