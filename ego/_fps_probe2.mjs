// _fps_probe2.mjs — 乾淨量測：每次跑之前等彈幕清空，記錄平均同峰值彈數
const task = await taskSpace("fps2-" + Date.now());
const page = task.page("p1");
const ev = (s) => page.evaluate("(" + s + ")()");
const wait = (ms) => page.waitForTimeout(ms);

await page.cdp("Emulation.setDeviceMetricsOverride", { width: 1200, height: 900, deviceScaleFactor: 1, mobile: false });
await page.goto("http://localhost:8000/");
await page.waitForLoadState("domcontentloaded");
await wait(600);

const MEASURE = `(css, fire, dur) => new Promise(function (res) {
  var st = document.getElementById('__fpsx');
  if (!st) { st = document.createElement('style'); st.id = '__fpsx'; document.head.appendChild(st); }
  st.textContent = css || '';
  var t0 = performance.now(), frames = 0, maxP = 0, sumP = 0, nP = 0, restarts = 0;
  var ivs = [], k = 0;
  if (fire) {
    ivs.push(setInterval(function () { try { __t.forceFire(k % 3); k++; } catch (e) {} }, 60));
    ivs.push(setInterval(function () { try { __t.fireBuster(); } catch (e) {} }, 120));
  }
  var guard = setInterval(function () {
    var s = __t.state();
    if (s.projs > maxP) maxP = s.projs;
    sumP += s.projs; nP++;
    if (s.gameOver) { restarts++; __t.startBattle(); }
  }, 50);
  function loop() {
    frames++;
    if (performance.now() - t0 < dur) requestAnimationFrame(loop);
    else {
      var dt = (performance.now() - t0) / 1000;
      ivs.forEach(clearInterval); clearInterval(guard);
      res({ fps: frames / dt, maxP: maxP, avgP: +(sumP / Math.max(1, nP)).toFixed(1), restarts: restarts });
    }
  }
  requestAnimationFrame(loop);
})`;

const drain = async () => {
  for (let i = 0; i < 60; i++) {
    const p = await ev("() => __t.state().projs");
    if (p === 0) break;
    await wait(120);
  }
  await ev("() => { var s=document.getElementById('__fpsx'); if(s) s.textContent=''; }");
  await wait(250);
};

const GROUPS = {
  D_static: [null, false],
  A_new: ["", true],
  B_noeffects: [".proj, .proj::before, .proj::after { filter:none !important; box-shadow:none !important; clip-path:none !important; }", true],
  C_nofilter: [".proj, .proj::before, .proj::after { filter:none !important; }", true],
  E_noAfter: [".proj::after { display:none !important; }", true],
  F_noBeforeFilter: [".proj::before { filter:none !important; }", true],
  G_noAfterFilter: [".proj::after { filter:none !important; }", true],
  H_noBoxShadow: [".proj, .proj::before, .proj::after { box-shadow:none !important; }", true],
};
const order = ["D_static", "A_new", "B_noeffects", "C_nofilter", "E_noAfter", "F_noBeforeFilter", "G_noAfterFilter", "H_noBoxShadow"];
const out = {};
for (const rep of [1, 2, 3]) {
  for (const g of order) {
    const [css, fire] = GROUPS[g];
    await ev("() => { if (!__t.state().battle || __t.state().gameOver) __t.startBattle(); }");
    await drain();
    console.error("run "+g+" "+rep); const r = await page.evaluate(`(${MEASURE})(${JSON.stringify(css === null ? "" : css)}, ${fire}, 2400)`);
    (out[g] = out[g] || []).push(r);
  }
}
await ev("() => { var s=document.getElementById('__fpsx'); if(s) s.textContent=''; }");
const med = (a) => { const b = a.slice().sort((x, y) => x - y); return b[(b.length - 1) >> 1]; };
const rows = order.map(g => {
  const f = out[g].map(x => +x.fps.toFixed(1));
  return { g, fps: f, median: +med(f).toFixed(1), maxP: out[g].map(x => x.maxP), avgP: out[g].map(x => x.avgP), rs: out[g].map(x => x.restarts) };
});
console.log("SUMMARY " + JSON.stringify(rows));
process.exit(0);
