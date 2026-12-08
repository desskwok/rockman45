// _battle_final.mjs —— 入戰鬥、射幾槍、命中出彈幕+傷害飄字，截圖
import fs from "node:fs";
const task = await taskSpace("bfinal-" + Date.now());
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
const started = await ev("() => { return __t.startBattle(); }");
await wait(300);
let st = JSON.parse(await ev("() => JSON.stringify(__t.state())"));
// 對齊同一行，玩家左邊、敵人右邊，保證子彈會中
await ev(`() => { __t.setPos({c:1,r:${st.e.r}},{c:4,r:${st.e.r}}); }`);
await wait(120);

let fired = 0, sawFx = false, hpBefore = null, hpAfter = null, fxSeen = [];
const r = { started, battle: st.battle, e0: st.e, fired: 0, sawFx: false, fx: [], hpDrop: false };
for (let i = 0; i < 80; i++) {
  await ev("() => { __t.fireBuster(); }");
  fired++;
  await wait(70);
  const s = JSON.parse(await ev("() => JSON.stringify({ hp: __t.state().e.hp, fx: [...document.querySelectorAll('#grid-wrap .fx')].map(e=>e.textContent), projs: __t.state().projs })"));
  const dmg = s.fx.find(t => /^-\d+$/.test(t));
  if (dmg) {
    sawFx = true;
    for (const t of s.fx) if (!fxSeen.includes(t)) fxSeen.push(t);
    hpAfter = s.hp;
    // 命中飄字一刻：等冷卻後補射，等子彈飛緊＋飄字仍在同框先截圖
    for (let k = 0; k < 12; k++) {
      const p = JSON.parse(await ev("() => JSON.stringify({ fx:[...document.querySelectorAll('#grid-wrap .fx')].map(e=>e.textContent), pr:__t.state().projs })"));
      if (p.pr > 0 && p.fx.some(t => /^-\d+$/.test(t))) break;
      await ev("() => { __t.fireBuster(); }");
      for (const t of p.fx) if (!fxSeen.includes(t)) fxSeen.push(t);
      await wait(30);
    }
    break;
  }
}
r.fired = fired; r.sawFx = sawFx; r.fx = fxSeen; r.hpAfter = hpAfter;
// 收尾狀態
const fin = JSON.parse(await ev("() => JSON.stringify(__t.state())"));
r.finProjs = fin.projs; r.finBattle = fin.battle;
const shot = await page.cdp("Page.captureScreenshot", { format: "png" });
const out = "C:/Users/kwoky/Temp/rockman45/battle_after.png";
fs.writeFileSync(out, Buffer.from(shot.data, "base64"));
r.out = out; r.bytes = fs.statSync(out).size;
console.log(JSON.stringify(r));
process.exit(0);
