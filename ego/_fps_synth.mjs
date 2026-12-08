// _fps_synth.mjs — 合成固定 40 粒彈幕壓測（唔靠 game 射擊，數目固定），A/B 交替量
const task = await taskSpace("synth-" + Date.now());
const page = task.page("p1");
const ev = (s) => page.evaluate("(" + s + ")()");
const wait = (ms) => page.waitForTimeout(ms);
await page.cdp("Emulation.setDeviceMetricsOverride", { width: 1200, height: 900, deviceScaleFactor: 1, mobile: false });
await page.goto("http://localhost:8000/");
await page.waitForLoadState("domcontentloaded");
await wait(600);
await ev("() => __t.startBattle()");
await wait(500);

// 建 40 粒合成彈（class 輪流用 buster/wide/cannon/bomb/spread/charged/enemy），每幀改 left 迫重繪
const SETUP = `(n) => {
  var wrap = document.getElementById('grid-wrap');
  var old = document.getElementById('__probeLayer'); if (old) old.remove();
  var L = document.createElement('div'); L.id = '__probeLayer';
  L.style.cssText = 'position:absolute;inset:0;pointer-events:none;';
  wrap.appendChild(L);
  var cls = ['proj buster','proj wide','proj cannon','proj bomb','proj spread','proj charged','proj enemy'];
  window.__pl = [];
  for (var i = 0; i < n; i++) {
    var d = document.createElement('div'); d.className = cls[i % cls.length];
    d.style.top = (8 + (i % 6) * 14) + '%';
    d.style.left = (6 + (i * 7 % 88)) + '%';
    L.appendChild(d); window.__pl.push(d);
  }
  var f = 0;
  window.__pmove = function () { f++; for (var j = 0; j < window.__pl.length; j++) window.__pl[j].style.left = (6 + (j * 7 % 88) + (f % 3) * 0.6) + '%'; };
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
  none: "",
  icons: ".proj, .proj::before, .proj::after { display:none !important; }",
  nofilter: ".proj, .proj::before, .proj::after { filter:none !important; }",
  noBeforeFilter: ".proj::before { filter:none !important; }",
  noAfterFilter: ".proj::after { filter:none !important; }",
  noAfter: ".proj::after { display:none !important; }",
  noBoxShadow: ".proj, .proj::before, .proj::after { box-shadow:none !important; }",
  noClip: ".proj::before, .proj::after { clip-path:none !important; }",
};

const out = {};
async function setN(n) { await ev("() => { window.__pmove = null; return 1; }"); await page.evaluate("(" + SETUP + ")(" + n + ")"); }
await setN(40);
const N = await ev("() => window.__pl.length");
const order = ["none", "icons", "nofilter", "noBeforeFilter", "noAfterFilter", "noAfter", "noBoxShadow", "noClip"];
for (let rep = 1; rep <= 4; rep++) {
  for (const g of order) {
    const r = await page.evaluate(`(${MEASURE})(${JSON.stringify(OVER[g])}, 1800)`);
    (out[g] = out[g] || []).push(+r.fps.toFixed(1));
  }
}
await ev("() => { var s=document.getElementById('__fx'); if(s) s.textContent=''; var o=document.getElementById('__probeLayer'); if(o) o.remove(); }");
const med = (a) => { const b = a.slice().sort((x, y) => x - y); return b[(b.length - 1) >> 1]; };
console.log("SUMMARY " + JSON.stringify({ N, rows: order.map(g => ({ g, fps: out[g], median: +med(out[g]).toFixed(1) })) }));
process.exit(0);
