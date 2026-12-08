// _fps_base.mjs — 基準曲線：同一頁連續量 6 個 2 秒窗，睇 fps 有冇隨時間掉
const task = await taskSpace("fpsbase-" + Date.now());
const page = task.page("p1");
const ev = (s) => page.evaluate("(" + s + ")()");
const wait = (ms) => page.waitForTimeout(ms);
await page.cdp("Emulation.setDeviceMetricsOverride", { width: 1200, height: 900, deviceScaleFactor: 1, mobile: false });
await page.goto("http://localhost:8000/");
await page.waitForLoadState("domcontentloaded");
await wait(600);

const M = `(dur) => new Promise(function (res) {
  var t0 = performance.now(), n = 0;
  function loop() { n++; if (performance.now() - t0 < dur) requestAnimationFrame(loop);
    else res({ fps: n / ((performance.now() - t0) / 1000), projs: __t.state().projs, battle: __t.state().battle }); }
  requestAnimationFrame(loop);
})`;
const run = () => page.evaluate(`(${M})(2000)`);
const rows = [];
rows.push({ tag: "home1", ...(await run()) });
rows.push({ tag: "home2", ...(await run()) });
await ev("() => __t.startBattle()"); await wait(500);
for (let i = 1; i <= 4; i++) rows.push({ tag: "battle_idle" + i, ...(await run()) });
console.log(JSON.stringify(rows.map(r => ({ tag: r.tag, fps: +r.fps.toFixed(1), projs: r.projs })), null, 0));
process.exit(0);
