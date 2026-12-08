// _speed_cols2.mjs — 多次短窗（400ms）量位移，樣本更多
const URL_ = process.argv[2] || "http://localhost:8000/";
const LABEL = process.argv[3] || "cur";
const task = await taskSpace("cols2-" + LABEL + "-" + Date.now());
const page = task.page("p1");
await page.cdp("Emulation.setDeviceMetricsOverride", { width: 390, height: 780, deviceScaleFactor: 1, mobile: true });
await page.goto(URL_);
await page.waitForLoadState("domcontentloaded");
await page.evaluate("() => { localStorage.removeItem('rm45bg'); localStorage.removeItem('rm45save'); }");
await page.reload();
await page.waitForLoadState("domcontentloaded");
await page.waitForTimeout(800);
const res = await page.evaluate(`(async () => {
  var items = [], frames0 = window.__rmBg.frames();
  for (var w = 0; w < 4; w++) {
    var c0 = window.__rmBg.cols(), t0 = performance.now();
    await new Promise(function (r) { setTimeout(r, 400); });
    var c1 = window.__rmBg.cols(), t1 = performance.now();
    for (var i = 0; i < c0.length; i++) {
      if (c0[i].y < 40 || c0[i].y > 240) continue;
      var dy = c1[i].y - c0[i].y;
      if (dy <= 0) continue;
      items.push(+(dy / (c0[i].sp * (t1 - t0) / 1000)).toFixed(2));
    }
  }
  var sorted = items.slice().sort(function (a, b) { return a - b; });
  return { n: items.length, med: sorted.length ? sorted[Math.floor(sorted.length / 2)] : -1,
    mean: +(items.reduce(function (a, b) { return a + b; }, 0) / Math.max(1, items.length)).toFixed(3),
    min: sorted[0], max: sorted[sorted.length - 1], frames: window.__rmBg.frames() - frames0 };
})()`);
console.log(JSON.stringify({ label: LABEL, res: res }));
