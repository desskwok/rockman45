// _battle_shot6.mjs —— 等真正傷害數字（/^[-+]\d+$/ 飄字），同框射一發
import fs from "node:fs";
const task = await taskSpace("bshot6-" + Date.now());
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
await wait(400);
const st0 = JSON.parse(await ev("() => JSON.stringify(__t.state())"));
const res = { hp0: st0.p.hp, hp1: null, fmts: [], found: null, waitedMs: 0 };
let found = false;
for (let i = 0; i < 90; i++) {
  const s = JSON.parse(await ev("() => JSON.stringify({ p: __t.state().p.hp, e: __t.state().e.hp, fx: [...document.querySelectorAll('#grid-wrap .fx')].map(e=>e.textContent) })"));
  if (s.fx.length) res.fmts.push(s.fx.join('|'));
  const dmg = s.fx.find(t => /^[-+]?\d+$/.test(t));
  if (dmg) { res.found = dmg; res.hp1 = s.p; res.waitedMs = i*70; await ev("() => { __t.fireBuster(); }"); await wait(80); found = true; break; }
  // 每 ~700ms 對齊到敵人排，增加被打機會
  if (i % 10 === 0) {
    const st = JSON.parse(await ev("() => JSON.stringify(__t.state())"));
    await ev(`() => { __t.setPos({c:0,r:${st.e.r}}, null); }`);
  }
  await wait(70);
}
const fxNow = await ev("() => [...document.querySelectorAll('#grid-wrap .fx')].map(e=>e.textContent).join(',')");
const r = await page.cdp("Page.captureScreenshot", { format: "png" });
const out = "C:/Users/kwoky/Temp/rockman45/battle_after.png";
fs.writeFileSync(out, Buffer.from(r.data, "base64"));
console.log(JSON.stringify({ out, bytes: fs.statSync(out).size, res, fxNow, found, texts: [...new Set(res.fmts)].slice(0,20) }));
process.exit(0);
