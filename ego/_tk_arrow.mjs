// _tk_arrow.mjs —— 證實方向鍵無綁定：3s 靜止取樣 vs 狂按方向鍵
import fs from "node:fs";
const task = await taskSpace("tka-" + Date.now());
const page = task.page("p1");
const ev = (s) => page.evaluate("(" + s + ")()");
const wait = (ms) => page.waitForTimeout(ms);
await page.cdp("Emulation.setDeviceMetricsOverride", { width: 1280, height: 900, deviceScaleFactor: 1, mobile: false });
await page.goto("http://localhost:8000/");
await page.waitForLoadState("domcontentloaded");
await wait(400);
await ev("() => { __t.setOpp('forte'); }");
await wait(150);
await ev("() => { __t.startBattle(); }");
await wait(400);
const pos = async () => ev("() => { const s = __t.state(); return s.p.c + ',' + s.p.r; }");
const series = [];
for (let i = 0; i < 30; i++) { series.push(await pos()); await wait(100); }
// 狂按 ArrowUp 3s，同一取樣
const pressed = [];
const VK = { ArrowUp: 38 };
for (let i = 0; i < 30; i++) {
  await page.cdp("Input.dispatchKeyEvent", { type: "rawKeyDown", key: "ArrowUp", code: "ArrowUp", windowsVirtualKeyCode: 38, nativeVirtualKeyCode: 38 });
  await page.cdp("Input.dispatchKeyEvent", { type: "keyUp", key: "ArrowUp", code: "ArrowUp", windowsVirtualKeyCode: 38, nativeVirtualKeyCode: 38 });
  pressed.push(await pos());
  await wait(100);
}
const uniq = (a) => [...new Set(a)];
console.log(JSON.stringify({ idleSeriesChanges: uniq(series), pressedSeriesChanges: uniq(pressed),
  posAtStart: series[0], posAtEnd: pressed[pressed.length - 1] }));
process.exit(0);
