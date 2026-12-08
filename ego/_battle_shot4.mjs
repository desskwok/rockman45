// _battle_shot4.mjs —— 等命中出 .fx 飄字，同框再射一發子彈後截圖
import fs from "node:fs";
const task = await taskSpace("bshot4-" + Date.now());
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
let fxSeen = 0, hpBefore = null, hpAfter = null, shotAt = null;
for (let i = 0; i < 24; i++) {
  const st = JSON.parse(await ev("() => JSON.stringify(__t.state())"));
  if (hpBefore === null) hpBefore = st.e.hp;
  await ev(`() => { __t.setPos({c:0,r:${st.e.r}},{c:${st.e.c},r:${st.e.r}}); __t.fireBuster(); }`);
  await wait(120);
  const fxs = await ev("() => document.querySelectorAll('#grid-wrap .fx').length");
  if (fxs > 0) {
    fxSeen = fxs;
    const st2 = JSON.parse(await ev("() => JSON.stringify(__t.state())"));
    hpAfter = st2.e.hp;
    // 再射一發（若冷卻就照截，起碼有飄字）
    await ev(`() => { __t.setPos({c:0,r:${st2.p.r}}, null); __t.fireBuster(); }`);
    await wait(60);
    shotAt = await ev("() => document.querySelectorAll('#grid-wrap .fx').length");
    break;
  }
  await wait(500);
}
const r = await page.cdp("Page.captureScreenshot", { format: "png" });
const out = "C:/Users/kwoky/Temp/rockman45/battle_after.png";
fs.writeFileSync(out, Buffer.from(r.data, "base64"));
console.log(JSON.stringify({ out, bytes: fs.statSync(out).size, fxSeen, shotAt, hpBefore, hpAfter }));
process.exit(0);
