// _fps_pair.mjs — 配對交替量測（同一負載下 A/B 逐對比，抵銷機器漂移）
const task = await taskSpace("pair-" + Date.now());
const page = task.page("p1");
const ev = (s) => page.evaluate("(" + s + ")()");
const wait = (ms) => page.waitForTimeout(ms);
await page.cdp("Emulation.setDeviceMetricsOverride", { width: 1200, height: 900, deviceScaleFactor: 1, mobile: false });
await page.goto("http://localhost:8000/");
await page.waitForLoadState("domcontentloaded");
await wait(600);
await ev("() => __t.startBattle()");
await wait(400);

const SETUP = `(n) => {
  var wrap = document.getElementById('grid-wrap');
  var old = document.getElementById('__probeLayer'); if (old) old.remove();
  var L = document.createElement('div'); L.id = '__probeLayer';
  L.style.cssText = 'position:absolute;inset:0;pointer-events:none;';
  wrap.appendChild(L);
  var cls = ['proj buster','proj wide','proj cannon','proj bomb','proj spread','proj charged','proj enemy'];
  window.__pl = []; window.__f = 0;
  for (var i = 0; i < n; i++) {
    var d = document.createElement('div'); d.className = cls[i % cls.length];
    d.style.top = (8 + (i % 6) * 14) + '%';
    L.appendChild(d); window.__pl.push(d);
  }
  window.__pmove = function () { var f = ++window.__f; for (var j = 0; j < window.__pl.length; j++) window.__pl[j].style.left = ((j * 7 + (f % 3) * 0.5) % 88) + '%'; };
  window.__pl.forEach(function (d) { d.style.left = '10%'; });
  return window.__pl.length;
}`;

const MEASURE = `(css, dur) => new Promise(function (res) {
  var st = document.getElementById('__fx'); if (!st) { st = document.createElement('style'); st.id = '__fx'; document.head.appendChild(st); }
  st.textContent = css || '';
  var t0 = performance.now(), frames = 0;
  function loop() { frames++; if (window.__pmove) window.__pmove();
    if (performance.now() - t0 < dur) requestAnimationFrame(loop);
    else res({ fps: frames / ((performance.now() - t0) / 1000) }); }
  requestAnimationFrame(loop);
})`;

const OVER = {
  A_full: "",
  B_nofilter: ".proj, .proj::before, .proj::after { filter:none !important; }",
  C_noeffects: ".proj, .proj::before, .proj::after { filter:none !important; box-shadow:none !important; }",
  D_noAfterFilter: ".proj::after { filter:none !important; }",
  E_noBeforeFilter: ".proj::before { filter:none !important; }",
};
const N = Number(process.env.PROBE_N || 30);
await page.evaluate("(" + SETUP + ")(" + N + ")");
const pairs = Number(process.env.PROBE_PAIRS || 7);
const names = Object.keys(OVER);
const res = {}; names.forEach(n => res[n] = []);
for (let i = 0; i < pairs; i++) {
  for (const n of names) {
    const r = await page.evaluate(`(${MEASURE})(${JSON.stringify(OVER[n])}, 1500)`);
    res[n].push(+r.fps.toFixed(2));
  }
}
const med = (a) => { const b = a.slice().sort((x, y) => x - y); return b[(b.length - 1) >> 1]; };
console.log("SUMMARY " + JSON.stringify({ N, pairs, rows: names.map(n => ({ n, fps: res[n], median: +med(res[n]).toFixed(1) })) }));
process.exit(0);
