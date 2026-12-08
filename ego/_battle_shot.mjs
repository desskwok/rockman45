// _battle_shot.mjs —— 戰鬥畫面截圖（1280x900）
import fs from "node:fs";
const task = await taskSpace("bshot-" + Date.now());
const page = task.page("p1");
const ev = (s) => page.evaluate("(" + s + ")()");
const wait = (ms) => page.waitForTimeout(ms);
await page.cdp("Emulation.setDeviceMetricsOverride", { width: 1280, height: 900, deviceScaleFactor: 1, mobile: false });
await page.goto("http://localhost:8000/");
await page.waitForLoadState("domcontentloaded");
await ev("() => { localStorage.removeItem('rm45save'); }");
await page.reload();
await page.waitForLoadState("domcontentloaded");
await wait(400);
await ev("() => { __t.setOpp('forte'); }");
await wait(150);
await ev("() => { __t.startBattle(); }");
await wait(500);
// 打幾槍：不同行，營造彈幕+傷害飄字
await ev("() => { __t.setPos({c:0,r:1},{c:6,r:1}); __t.fireBuster(); }");
await wait(180);
await ev("() => { __t.setPos({c:0,r:2},{c:6,r:2}); __t.fireBuster(); }");
await wait(180);
await ev("() => { __t.setPos({c:0,r:0},{c:6,r:0}); __t.fireBuster(); }");
await wait(120);
const state = await ev(`() => {
  const g = document.getElementById('grid-wrap');
  return {
    battleView: (document.getElementById('battleview') || {}).style ? getComputedStyle(document.getElementById('battleview')).display : 'n/a',
    bullets: document.querySelectorAll('.bullet, .blt, [class*=bullet]').length,
    floats: document.querySelectorAll('[class*=float], .dmg, [class*=dmg]').length,
    gridTransform: g ? g.style.transform : '',
    bodyText: document.body.innerText.slice(0,80)
  };
}`);
await page.cdp("Emulation.setDeviceMetricsOverride", { width: 1280, height: 900, deviceScaleFactor: 1, mobile: false });
const r = await page.cdp("Page.captureScreenshot", { format: "png" });
const out = "C:/Users/kwoky/Temp/rockman45/battle_after.png";
fs.writeFileSync(out, Buffer.from(r.data, "base64"));
console.log(JSON.stringify({ out, bytes: fs.statSync(out).size, state }));
process.exit(0);
