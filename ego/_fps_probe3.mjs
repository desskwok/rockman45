// _fps_probe3.mjs — 乾淨量測＋target 斷線自動重開
const base = "fps3-" + Date.now();
let ti = 0;
let task = await taskSpace(base + "-" + (ti++));
let page = task.page("p1");
const wait = (ms) => page.waitForTimeout(ms);

async function boot() {
  await page.cdp("Emulation.setDeviceMetricsOverride", { width: 1200, height: 900, deviceScaleFactor: 1, mobile: false });
  await page.goto("http://localhost:8000/");
  await page.waitForLoadState("domcontentloaded");
  await wait(600);
}
async function revive() {
  try { task = await taskSpace(base + "-" + (ti++)); page = task.page("p1"); } catch (e) {}
  await boot();
}
const ev = (s) => page.evaluate("(" + s + ")()");
await boot();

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
const drain = async () => {
  for (let i = 0; i < 40; i++) {
    if ((await ev("() => __t.state().projs")) === 0) break;
    await wait(150);
  }
  await ev("() => { var s=document.getElementById('__fpsx'); if(s) s.textContent=''; }");
  await wait(250);
};
let failures = 0;
for (const rep of [1, 2, 3]) {
  for (const g of order) {
    const [css, fire] = GROUPS[g];
    let done = false;
    for (let attempt = 1; attempt <= 3 && !done; attempt++) {
      try {
        await ev("() => { if (!__t.state().battle || __t.state().gameOver) __t.startBattle(); }");
        await drain();
        const r = await page.evaluate(`(${MEASURE})(${JSON.stringify(css === null ? "" : css)}, ${fire}, 2400)`);
        (out[g] = out[g] || []).push(r); done = true;
      } catch (e) {
        failures++;
        console.error("retry " + g + " rep" + rep + " attempt" + attempt + " :: " + String(e.message || e).slice(0, 80));
        await revive();
      }
    }
  }
}
try { await ev("() => { var s=document.getElementById('__fpsx'); if(s) s.textContent=''; }"); } catch (e) {}
const med = (a) => { const b = a.slice().sort((x, y) => x - y); return b[(b.length - 1) >> 1]; };
const rows = order.map(g => {
  const f = (out[g] || []).map(x => +x.fps.toFixed(1));
  return { g, n: f.length, fps: f, median: f.length ? +med(f).toFixed(1) : null, maxP: (out[g] || []).map(x => x.maxP), avgP: (out[g] || []).map(x => x.avgP), rs: (out[g] || []).map(x => x.restarts) };
});
console.log("SUMMARY " + JSON.stringify({ failures, rows }));
process.exit(0);
