// _speed_probe.mjs — 量字雨每秒位移像素（A 態）。用法: node --import ./ego-shim.mjs _speed_probe.mjs <url> <label>
import fs from "fs";
const URL_ = process.argv[2] || "http://localhost:8000/";
const LABEL = process.argv[3] || "cur";
const task = await taskSpace("speed-" + LABEL + "-" + Date.now());
const page = task.page("p1");
await page.cdp("Emulation.setDeviceMetricsOverride", { width: 390, height: 780, deviceScaleFactor: 1, mobile: true });
await page.goto(URL_);
await page.waitForLoadState("domcontentloaded");
await page.evaluate("() => { localStorage.removeItem('rm45bg'); localStorage.removeItem('rm45save'); }");
await page.reload();
await page.waitForLoadState("domcontentloaded");
await page.waitForTimeout(900);
const res = await page.evaluate(`(async () => {
  var cv = document.getElementById('hv-bgb');
  var g = cv.getContext('2d');
  var W = cv.width, H = cv.height;
  var prof = function (d) {
    var out = [], x, y, i, s;
    for (x = 0; x + 12 <= W; x += 18) {
      var p = new Float64Array(H);
      for (y = 0; y < H; y++) {
        s = 0;
        for (i = x; i < x + 12; i++) { var o = (y * W + i) * 4; s += d[o] + d[o + 1] + d[o + 2]; }
        p[y] = s;
      }
      out.push({ x: x, p: p });
    }
    return out;
  };
  var snap = function () { return prof(g.getImageData(0, 0, W, H).data); };
  var f0 = window.__rmBg.frames();
  var A = snap();
  var t0 = performance.now();
  await new Promise(function (r) { setTimeout(r, 1000); });
  var B = snap();
  var t1 = performance.now();
  var f1 = window.__rmBg.frames();
  var dys = [];
  for (var k = 0; k < A.length; k++) {
    var pa = A[k].p, pb = B[k].p, best = 0, bestS = -1, dy, y, s, e;
    var eng = 0; for (y = 0; y < H; y++) eng += pa[y];
    if (eng < 200) continue;                       // 空列跳過
    for (dy = 4; dy <= 120; dy++) {
      s = 0; e = 0;
      for (y = 0; y + dy < H; y++) { s += pa[y] * pb[y + dy]; e += pa[y] * pa[y]; }
      if (e > 0) s = s / Math.sqrt(e);
      if (s > bestS) { bestS = s; best = dy; }
    }
    dys.push({ x: A[k].x, dy: best });
  }
  dys.sort(function (a, b) { return a.dy - b.dy; });
  var mid = dys.slice(Math.floor(dys.length * 0.2), Math.ceil(dys.length * 0.8));
  var med = mid.length ? mid[Math.floor(mid.length / 2)].dy : -1;
  var mean = mid.reduce(function (a, b) { return a + b.dy; }, 0) / Math.max(1, mid.length);
  return { W: W, H: H, cols: A.length, used: dys.length, med: med, mean: +mean.toFixed(1),
    dtMs: Math.round(t1 - t0), frames: f1 - f0, dys: dys, cfg: window.__rmBg.cfg() };
})()`);
console.log(JSON.stringify({ label: LABEL, url: URL_, res: res }));
