// _speed_cols.mjs — 用 __rmBg.cols() 量每秒位移（同 sp 比）。用法: <url> <label>
const URL_ = process.argv[2] || "http://localhost:8000/";
const LABEL = process.argv[3] || "cur";
const task = await taskSpace("cols-" + LABEL + "-" + Date.now());
const page = task.page("p1");
await page.cdp("Emulation.setDeviceMetricsOverride", { width: 390, height: 780, deviceScaleFactor: 1, mobile: true });
await page.goto(URL_);
await page.waitForLoadState("domcontentloaded");
await page.evaluate("() => { localStorage.removeItem('rm45bg'); localStorage.removeItem('rm45save'); }");
await page.reload();
await page.waitForLoadState("domcontentloaded");
await page.waitForTimeout(800);
const res = await page.evaluate(`(async () => {
  var a0 = window.__rmBg.frames(), c0 = window.__rmBg.cols(), t0 = performance.now();
  await new Promise(function (r) { setTimeout(r, 1000); });
  var c1 = window.__rmBg.cols(), t1 = performance.now(), a1 = window.__rmBg.frames();
  var out = [];
  for (var i = 0; i < c0.length; i++) {
    if (c0[i].y < 60 || c0[i].y > 200) continue;      // 避開 wrap 邊界
    var dy = c1[i].y - c0[i].y;
    if (dy <= 0) continue;                             // 中途 wrap，棄
    out.push({ x: Math.round(c0[i].x), sp: +c0[i].sp.toFixed(1), dy: +dy.toFixed(1), ratio: +(dy / (c0[i].sp * (t1 - t0) / 1000)).toFixed(2) });
  }
  var rs = out.map(function (o) { return o.ratio; }).sort(function (a, b) { return a - b; });
  return { n: out.length, medRatio: rs.length ? rs[Math.floor(rs.length / 2)] : -1,
    meanRatio: +(rs.reduce(function (a, b) { return a + b; }, 0) / Math.max(1, rs.length)).toFixed(3),
    frames: a1 - a0, dtMs: Math.round(t1 - t0), items: out };
})()`);
console.log(JSON.stringify({ label: LABEL, url: URL_, pass: res }));
