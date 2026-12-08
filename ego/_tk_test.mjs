// _tk_test.mjs —— 觸控(dock 3大掣) + 鍵盤逐鍵實測（只讀驗收）
import fs from "node:fs";
const task = await taskSpace("tk-" + Date.now());
const page = task.page("p1");
const ev = (s) => page.evaluate("(" + s + ")()");
const wait = (ms) => page.waitForTimeout(ms);
const J = async (expr) => JSON.parse(await ev("() => JSON.stringify(" + expr + ")"));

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

const snap = () => J(`(() => {
  const st = __t.state();
  const sel = [...document.querySelectorAll('#hand .chip')].findIndex(c => c.classList.contains('sel'));
  const fxs = [...document.querySelectorAll('#grid-wrap .fx')].map(e => e.textContent);
  const toasts = [...document.querySelectorAll('#toast-stack .toast')].map(e => e.textContent);
  return { hp: st.p ? st.p.hp : null, ehp: st.e ? st.e.hp : null, gauge: st.gauge, hand: st.hand, projs: st.projs,
    p: st.p ? (st.p.c + ',' + st.p.r) : null, sel, selInfo: (document.getElementById('sel-info') || {}).textContent,
    fxs, toasts: toasts.slice(-2), cdB: (document.getElementById('cd-buster') || {}).textContent,
    tb: __t.touchbarCount() };
})()`);

const fireCd = async () => { for (let i = 0; i < 20; i++) { const s = await snap(); if (!/冷卻/.test(s.cdB || "")) return; await wait(120); } };

const clickBtn = async (label) => {
  const rect = await J(`(() => { const b = [...document.querySelectorAll('#touchbar button')].find(b => b.textContent.includes(${JSON.stringify(label)})); if (!b) return null; const r = b.getBoundingClientRect(); return { x: r.x + r.width/2, y: r.y + r.height/2, w: r.width, h: r.height }; })()`);
  if (!rect) return { error: "button not found" };
  await page.cdp("Input.dispatchMouseEvent", { type: "mousePressed", x: rect.x, y: rect.y, button: "left", clickCount: 1 });
  await page.cdp("Input.dispatchMouseEvent", { type: "mouseReleased", x: rect.x, y: rect.y, button: "left", clickCount: 1 });
  return rect;
};

const VK = { z: 90, x: 88, c: 67, r: 82, Enter: 13, Space: 32, ArrowUp: 38, ArrowDown: 40, ArrowLeft: 37, ArrowRight: 39, "1": 49, "2": 50, "3": 51, "4": 52, "5": 53 };
const CODE = { z: "KeyZ", x: "KeyX", c: "KeyC", r: "KeyR", Enter: "Enter", Space: "Space", ArrowUp: "ArrowUp", ArrowDown: "ArrowDown", ArrowLeft: "ArrowLeft", ArrowRight: "ArrowRight", "1": "Digit1", "2": "Digit2", "3": "Digit3", "4": "Digit4", "5": "Digit5" };
const pressKey = async (k) => {
  const p = { key: k, code: CODE[k] || "", windowsVirtualKeyCode: VK[k] || 0, nativeVirtualKeyCode: VK[k] || 0 };
  await page.cdp("Input.dispatchKeyEvent", Object.assign({ type: "rawKeyDown" }, p));
  await page.cdp("Input.dispatchKeyEvent", Object.assign({ type: "keyUp" }, p));
};

const out = { buttons: {}, keys: {}, note: "" };

// ===== 觸控：3 粒 dock 大掣 =====
// 0) 先揀 chip 1（鍵盤 1），令「出招」有目標
await fireCd();
await pressKey("1"); await wait(150);

// 1) 出招
let a = await snap();
const r1 = await clickBtn("出招"); await wait(250); let b = await snap();
out.buttons["出招"] = { rect: r1 && !r1.error ? [Math.round(r1.w) + "x" + Math.round(r1.h)] : r1.error,
  before: { hand: a.hand, sel: a.sel, projs: a.projs, cdB: a.cdB }, after: { hand: b.hand, sel: b.sel, projs: b.projs, cdB: b.cdB },
  reaction: JSON.stringify(a.hand) !== JSON.stringify(b.hand) || a.projs !== b.projs };

await wait(900);

// 2) Buster
a = await snap();
const r2 = await clickBtn("Buster"); await wait(250); b = await snap();
out.buttons["Buster"] = { rect: r2 && !r2.error ? [Math.round(r2.w) + "x" + Math.round(r2.h)] : r2.error,
  before: { projs: a.projs, cdB: a.cdB, gauge: a.gauge }, after: { projs: b.projs, cdB: b.cdB, gauge: b.gauge, fxs: b.fxs },
  reaction: b.projs > 0 || (b.cdB || "").includes("冷卻") };

// 3) Custom：先 gauge<100 試一次，再儲到 100 再試
await wait(900);
a = await snap();
const r3 = await clickBtn("Custom"); await wait(250); b = await snap();
const customLow = { before: a.gauge, after: b.gauge, toasts: b.toasts, reaction: false };
// 儲 gauge：狂射 Buster 至 >=100（最多 14 次）
let gaugeLog = [];
for (let i = 0; i < 14; i++) {
  await fireCd();
  await clickBtn("Buster");
  await wait(750);
  const s = await snap(); gaugeLog.push(s.gauge);
  if (s.gauge >= 100) break;
}
a = await snap();
const r3b = await clickBtn("Custom"); await wait(250); b = await snap();
out.buttons["Custom"] = { rect: r3 && !r3.error ? [Math.round(r3.w) + "x" + Math.round(r3.h)] : r3.error,
  lowGauge: customLow, gaugeProgression: gaugeLog,
  fullGauge: { before: { gauge: a.gauge, hand: a.hand }, after: { gauge: b.gauge, hand: b.hand, toasts: b.toasts } },
  reaction: b.gauge === 0 && b.hand.filter(Boolean).length >= a.hand.filter(Boolean).length };

// ===== 鍵盤逐鍵 =====
// 方向鍵（對照：移動自動）
out.keys.arrays = {};
for (const k of ["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight"]) {
  a = await snap();
  await pressKey(k); await wait(200);
  b = await snap();
  out.keys.arrays[k] = { before: a.p, after: b.p, pChanged: a.p !== b.p, handled: "無 keydown 綁定（程式源頭無 Arrow 處理；移動自動）" };
}

// 1-5 揀 chip
out.keys.numbers = {};
for (const k of ["1", "2", "3", "4", "5"]) {
  a = await snap();
  await pressKey(k); await wait(150);
  b = await snap();
  out.keys.numbers[k] = { selBefore: a.sel, selAfter: b.sel, selInfo: b.selInfo, ok: b.sel === (+k - 1) };
}

// Z 普通射擊
await fireCd(); a = await snap(); await pressKey("z"); await wait(120); b = await snap();
out.keys.z = { projsBefore: a.projs, fxs: b.fxs, cdB: b.cdB, reaction: b.projs > 0 || b.fxs.length > 0 };
await wait(900);

// Space 射擊
a = await snap(); await pressKey("Space"); await wait(120); b = await snap();
out.keys.Space = { projsBefore: a.projs, fxs: b.fxs, cdB: b.cdB, reaction: b.projs > 0 || b.fxs.length > 0 };
await wait(900);

// X 出招（先揀 1）
await pressKey("1"); await wait(120); a = await snap(); await pressKey("x"); await wait(200); b = await snap();
out.keys.x = { handBefore: a.hand, handAfter: b.hand, cdB: b.cdB, reaction: JSON.stringify(a.hand) !== JSON.stringify(b.hand) || (b.cdB || "").includes("冷卻") };
await wait(900);

// Enter 出招（先揀 2）
await pressKey("2"); await wait(120); a = await snap(); await pressKey("Enter"); await wait(200); b = await snap();
out.keys.Enter = { handBefore: a.hand, handAfter: b.hand, reaction: JSON.stringify(a.hand) !== JSON.stringify(b.hand) || (b.cdB || "").includes("冷卻") };

// C（gauge 唔夠時）
const gNow = (await snap()).gauge;
out.keys.c_lowGauge = { gauge: gNow, expect: "gauge<100 時 doCustom 直接 return（無反應，設計）" };

// R 重開
a = await snap();
await pressKey("r"); await wait(350); b = await snap();
out.keys.r = { ehpBefore: a.ehp, ehpAfter: b.ehp, hpAfter: b.hp, reaction: b.ehp !== a.ehp || b.hp !== a.hp };

// 集氣：靜止 1.7s → chargeReady；再 Space 出 40 大彈
await wait(1800);
const ch = await J("(() => { const s = __t.state(); return { chargeReady: s.chargeReady, busterUntil: null }; })()");
await pressKey("Space"); await wait(150);
const ch2 = await snap();
out.keys.charge = { chargeReadyBefore: ch.chargeReady, fxs: ch2.fxs, projs: ch2.projs, charged: ch2.fxs.some(t => /集氣/.test(t)) || false };

// 其他對照鍵（未綁定）
out.keys.other = {};
for (const k of ["w", "a", "s", "d", "q", "e", "f", "g"]) {
  a = await snap(); await pressKey(k); await wait(120); b = await snap();
  out.keys.other[k] = { pChanged: a.p !== b.p, ehpChanged: a.ehp !== b.ehp, handChanged: JSON.stringify(a.hand) !== JSON.stringify(b.hand) };
}

fs.writeFileSync("C:/Users/kwoky/Temp/rockman45/ego/_tk_result.json", JSON.stringify(out, null, 1));
console.log(JSON.stringify(out));
process.exit(0);
