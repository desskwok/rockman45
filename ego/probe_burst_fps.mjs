// ego/probe_burst_fps.mjs — 集氣炮發射瞬間 frame gap 量度（主人：發射＋同心環＋扇形火花「唔順暢」）
// 度：fireBuster(charged) 前後 frame gap 分佈，搵長幀（>50ms）證實／否定掉幀。
// 跑法：cd ego && node --import ./ego-shim.mjs probe_burst_fps.mjs
import fs from "fs";
const ROOT = "C:/Users/kwoky/Temp/rockman45";
const LOGP = ROOT + "/ego/_probe_burst_fps.log";
const log = (s) => { fs.appendFileSync(LOGP, s + "\n"); console.log(s); };
fs.writeFileSync(LOGP, "===== run " + new Date().toISOString() + " =====\n");

const task = await taskSpace("burstfps-" + Date.now());
const page = task.page("p1");
const ev = (s) => page.evaluate("(" + s + ")()");
const wait = (ms) => page.waitForTimeout(ms);

await page.cdp("Emulation.setDeviceMetricsOverride", { width: 1280, height: 900, deviceScaleFactor: 1, mobile: false });
await page.goto("http://localhost:8000/");
await page.waitForLoadState("complete");
await ev("() => { try{localStorage.removeItem('rm45save');localStorage.removeItem('rm45log');}catch(e){} }");
await page.reload();
await page.waitForLoadState("complete");
await wait(400);

await ev("() => { __t.startBattle(); }");
await wait(300);
await ev("() => { __t.setAuto(false); __t.setPlayerHp(1000); }");
await wait(1700); // charge ready（CHARGE_MS=1500）

// 開 frame gap 錄影（page 內 rAF 計時）
await ev(`() => {
  window.__gaps = []; window.__rec = true;
  let last = performance.now();
  const tick = (t) => { if (!window.__rec) return; window.__gaps.push([t, t - last]); last = t; requestAnimationFrame(tick); };
  requestAnimationFrame(tick);
}`);
await wait(500);
const baselineN = await ev("() => window.__gaps.length");
// fire！記時刻
await ev("() => { window.__fireAt = performance.now(); __t.fireBuster(); }");
await wait(1500);
const all = JSON.parse(await ev("() => { window.__rec = false; return JSON.stringify(window.__gaps); }"));

const fireAt = JSON.parse(await ev("() => window.__fireAt"));
// 分段
const base = all.filter(([t]) => t < fireAt).map(([, g]) => g);
const burst = all.filter(([t]) => t >= fireAt && t <= fireAt + 700).map(([, g]) => g);
const tail = all.filter(([t]) => t > fireAt + 700).map(([, g]) => g);
const stat = (a) => {
  if (!a.length) return "n=0";
  const s = [...a].sort((x, y) => x - y);
  const p = (q) => s[Math.min(s.length - 1, Math.floor(s.length * q))];
  return "n=" + a.length + " avg=" + (a.reduce((x, y) => x + y, 0) / a.length).toFixed(1) +
    " p50=" + p(0.5).toFixed(1) + " p95=" + p(0.95).toFixed(1) + " max=" + s[s.length - 1].toFixed(1);
};
log("baseline(before fire): " + stat(base));
log("burst(fire 0-700ms)  : " + stat(burst));
log("tail(fire +700ms)    : " + stat(tail));
const long = all.filter(([t, g]) => t >= fireAt - 100 && t <= fireAt + 700 && g > 50)
  .map(([t, g]) => "@" + Math.round(t - fireAt) + "ms gap=" + g.toFixed(0));
log("long frames(>50ms, fire±0.7s): " + (long.length ? long.join(" | ") : "none"));
// 樣本行
log("gaps around fire: " + all.filter(([t]) => t >= fireAt - 200 && t <= fireAt + 700)
  .map(([t, g]) => Math.round(t - fireAt) + ":" + g.toFixed(0)).join(" "));
