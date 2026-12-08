// _battle_shot5.mjs —— 命中出傷害數字(.fx)一刻：同框有飛行子彈
import fs from "node:fs";
const task = await taskSpace("bshot5-" + Date.now());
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
const st0 = JSON.parse(await ev("() => JSON.stringify(__t.state())"));
await ev(`() => { __t.setPos({c:0,r:${st0.e.r}},{c:${st0.e.c},r:${st0.e.r}}); }`);
const res = { start: st0.e.hp, fxText: null, hpAfter: null, fxAt: null };
let hit = false;
await ev("() => { __t.fireBuster(); }");
for (let i = 0; i < 50; i++) {
  await wait(60);
  const s = await ev("() => JSON.stringify({ hp: __t.state().e.hp, fx: [...document.querySelectorAll('#grid-wrap .fx')].map(e=>e.textContent) })");
  const o = JSON.parse(s);
  if (o.hp < res.start || o.fx.length) { res.fxAt = i*60; res.hpAfter = o.hp; res.fxText = o.fx.join(','); hit = true; break; }
}
if (hit) {
  await ev("() => { __t.fireBuster(); }");   // 同框再有子彈
  await wait(80);
}
const fxNow = await ev("() => [...document.querySelectorAll('#grid-wrap .fx')].map(e=>e.textContent).join(',')");
const r = await page.cdp("Page.captureScreenshot", { format: "png" });
const out = "C:/Users/kwoky/Temp/rockman45/battle_after.png";
fs.writeFileSync(out, Buffer.from(r.data, "base64"));
console.log(JSON.stringify({ out, bytes: fs.statSync(out).size, res, fxNow, hit }));
process.exit(0);
