// _tk_extra.mjs —— 補測：真觸控事件、方向鍵連按、C 滿氣、dock 幾何
import fs from "node:fs";
const task = await taskSpace("tkx-" + Date.now());
const page = task.page("p1");
const ev = (s) => page.evaluate("(" + s + ")()");
const wait = (ms) => page.waitForTimeout(ms);
const J = async (e) => JSON.parse(await ev("() => JSON.stringify(" + e + ")"));
const out = {};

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

const snap = () => J(`(() => { const st = __t.state();
  return { hp: st.p && st.p.hp, ehp: st.e && st.e.hp, gauge: st.gauge, hand: st.hand, projs: st.projs,
    p: st.p ? st.p.c + ',' + st.p.r : null, sel: [...document.querySelectorAll('#hand .chip')].findIndex(c => c.classList.contains('sel')),
    cdB: (document.getElementById('cd-buster') || {}).textContent,
    fxs: [...document.querySelectorAll('#grid-wrap .fx')].map(e => e.textContent) }; })()`);

// ---- 方向鍵：連按 10 次（20ms 間隔）vs 靜止對照 ----
const VK = { ArrowUp: 38, ArrowDown: 40, ArrowLeft: 37, ArrowRight: 39 };
const press = async (k) => {
  const p = { key: k, code: k, windowsVirtualKeyCode: VK[k], nativeVirtualKeyCode: VK[k] };
  await page.cdp("Input.dispatchKeyEvent", Object.assign({ type: "rawKeyDown" }, p));
  await page.cdp("Input.dispatchKeyEvent", Object.assign({ type: "keyUp" }, p));
};
out.arrows = {};
out.arrows.idleControl = { start: (await snap()).p, after800ms: (await (async () => { await wait(800); return snap(); })()).p };
for (const k of ["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown"]) {
  const a = await snap();
  for (let i = 0; i < 10; i++) { await press(k); await wait(20); }
  await wait(60);
  const b = await snap();
  out.arrows[k] = { before: a.p, after: b.p, changed: a.p !== b.p };
}
out.arrows.sourceGrep = await J(`(() => { const s = [...document.scripts].map(x => x.textContent).join(''); return { hasArrowWord: /Arrow(Up|Down|Left|Right)/.test(s), arrowHandlers: (s.match(/Arrow(Up|Down|Left|Right)/g) || []).length }; })()`);

// ---- C 滿氣 ----
let gaugeLog = [];
for (let i = 0; i < 16; i++) {
  for (let w = 0; w < 20; w++) { const s = await snap(); if (!/冷卻/.test(s.cdB || "")) break; await wait(120); }
  await ev("() => { __t.fireBuster(); }");
  await wait(500);
  const s = await snap();
  gaugeLog.push(s.gauge);
  if (s.gauge >= 100) break;
}
const gc0 = await snap();
await page.cdp("Input.dispatchKeyEvent", { type: "rawKeyDown", key: "c", code: "KeyC", windowsVirtualKeyCode: 67, nativeVirtualKeyCode: 67 });
await page.cdp("Input.dispatchKeyEvent", { type: "keyUp", key: "c", code: "KeyC", windowsVirtualKeyCode: 67, nativeVirtualKeyCode: 67 });
await wait(250);
const gc1 = await snap();
out.keyC_full = { gaugeLog, before: { gauge: gc0.gauge, hand: gc0.hand }, after: { gauge: gc1.gauge, hand: gc1.hand }, ok: gc1.gauge === 0 };

// ---- 真觸控（mobile emulation + dispatchTouchEvent）----
await page.cdp("Emulation.setDeviceMetricsOverride", { width: 390, height: 844, deviceScaleFactor: 2, mobile: true });
await page.cdp("Emulation.setTouchEmulationEnabled", { enabled: true, maxTouchPoints: 5 });
await wait(500);
out.mobile = { dock: await J(`(() => [...document.querySelectorAll('#touchbar button')].map(b => { const r = b.getBoundingClientRect(); return { t: b.textContent.trim(), x: Math.round(r.x), y: Math.round(r.y), w: Math.round(r.width), h: Math.round(r.height), inView: r.bottom <= innerHeight + 1 }; }))()`) };
const tapByLabel = async (label) => {
  const r = await J(`(() => { const b = [...document.querySelectorAll('#touchbar button')].find(b => b.textContent.includes(${JSON.stringify(label)})); if (!b) return null; const r = b.getBoundingClientRect(); return { x: r.x + r.width / 2, y: r.y + r.height / 2 }; })()`);
  if (!r) return null;
  await page.cdp("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [{ x: r.x, y: r.y, id: 1, radiusX: 8, radiusY: 8, force: 1 }] });
  await page.cdp("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
  return r;
};
// 先揀 chip 1（用 touch 點 chip）
const chipRect = await J(`(() => { const c = document.querySelector('#hand .chip'); if (!c) return null; const r = c.getBoundingClientRect(); return { x: r.x + r.width/2, y: r.y + r.height/2 }; })()`);
if (chipRect) {
  await page.cdp("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [{ x: chipRect.x, y: chipRect.y, id: 2, radiusX: 8, radiusY: 8, force: 1 }] });
  await page.cdp("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
  await wait(200);
}
const t0 = await snap();
const tapRect = await tapByLabel("出招");
await wait(300);
const t1 = await snap();
out.mobile.tapAttack = { rect: tapRect, handBefore: t0.hand, handAfter: t1.hand, projsBefore: t0.projs, projsAfter: t1.projs, reaction: JSON.stringify(t0.hand) !== JSON.stringify(t1.hand) };
const t2 = await snap();
const tapB = await tapByLabel("Buster");
await wait(300);
const t3 = await snap();
out.mobile.tapBuster = { rect: tapB, projsBefore: t2.projs, projsAfter: t3.projs, cdb: t3.cdB, reaction: t3.projs > t2.projs || /冷卻/.test(t3.cdB || "") };

fs.writeFileSync("C:/Users/kwoky/Temp/rockman45/ego/_tk_extra.json", JSON.stringify(out, null, 1));
console.log(JSON.stringify(out));
process.exit(0);
