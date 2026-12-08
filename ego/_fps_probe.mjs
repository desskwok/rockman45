// _fps_probe.mjs — 可靠 fps 量測：同一個 evaluate 內射擊＋rAF 計數
const task = await taskSpace("fps-" + Date.now());
const page = task.page("p1");
const ev = (s) => page.evaluate("(" + s + ")()");
const wait = (ms) => page.waitForTimeout(ms);

await page.cdp("Emulation.setDeviceMetricsOverride", { width: 1200, height: 900, deviceScaleFactor: 1, mobile: false });
await page.goto("http://localhost:8000/");
await page.waitForLoadState("domcontentloaded");
await wait(600);
await ev("() => __t.startBattle()");
await wait(400);

const MEASURE = `(css, fire, dur) => new Promise(function (res) {
  var st = document.getElementById('__fpsx');
  if (!st) { st = document.createElement('style'); st.id = '__fpsx'; document.head.appendChild(st); }
  st.textContent = css || '';
  if (__t.state().gameOver || !__t.state().battle) __t.startBattle();
  var t0 = performance.now(), frames = 0, maxProjs = 0, restarts = 0;
  var ivs = [];
  if (fire) {
    var k = 0;
    ivs.push(setInterval(function () { try { __t.forceFire(k % 3); k++; } catch (e) {} }, 55));
    ivs.push(setInterval(function () { try { __t.fireBuster(); } catch (e) {} }, 55));
  }
  var guard = setInterval(function () {
    var s = __t.state();
    if (s.projs > maxProjs) maxProjs = s.projs;
    if (s.gameOver) { restarts++; __t.startBattle(); }
  }, 50);
  function loop() {
    frames++;
    if (performance.now() - t0 < dur) requestAnimationFrame(loop);
    else {
      var dt = (performance.now() - t0) / 1000;
      ivs.forEach(clearInterval); clearInterval(guard);
      var s2 = __t.state();
      if (s2.projs > maxProjs) maxProjs = s2.projs;
      res({ fps: frames / dt, frames: frames, secs: dt, maxProjs: maxProjs, restarts: restarts,
        domProjs: document.querySelectorAll('.proj').length });
    }
  }
  requestAnimationFrame(loop);
})`;

const GROUPS = {
  D_static: "",
  A_new: "",
  B_noeffects: ".proj, .proj::before, .proj::after { filter:none !important; box-shadow:none !important; clip-path:none !important; }",
  C_nofilter: ".proj, .proj::before, .proj::after { filter:none !important; }",
  E_noAfter: ".proj::after { display:none !important; }",
  F_beforeShadowOnly: ".proj::before { filter:none !important; }",
  G_afterShadowOnly: ".proj::after { filter:none !important; }",
};

const out = {};
const order = ["D_static", "A_new", "B_noeffects", "C_nofilter", "E_noAfter", "F_beforeShadowOnly", "G_afterShadowOnly"];
for (const rep of [1, 2, 3]) {
  for (const g of order) {
    const fire = g !== "D_static";
    const r = await page.evaluate(`(${MEASURE})(${JSON.stringify(GROUPS[g])}, ${fire}, 2000)`);
    out[g] = out[g] || [];
    out[g].push(r);
  }
}
await page.evaluate("() => { var s=document.getElementById('__fpsx'); if(s) s.textContent=''; }");

const med = (a) => { const b = a.slice().sort((x, y) => x - y); return b[(b.length - 1) >> 1]; };
console.log(JSON.stringify({
  summary: order.map(g => {
    const fps = out[g].map(x => +x.fps.toFixed(1));
    return { g, fps, median: +med(fps).toFixed(1), maxProjs: out[g].map(x => x.maxProjs), restarts: out[g].map(x => x.restarts) };
  })
}, null, 1));
process.exit(0);
