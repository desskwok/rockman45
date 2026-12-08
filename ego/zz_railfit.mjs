// zz_railfit.mjs —— 挑刺 HIGH#1 核實：真實 6 粒掣喺窄闊度下係咪溢出（唔注入假掣）
const task = await taskSpace("rf-" + Date.now());
const page = task.page("p1");
const R = {};
const ok = (n, c, extra) => { R[n] = { ok: !!c, extra: extra === undefined ? "" : extra }; };
const ev = (s) => page.evaluate("(" + s + ")()");
const wait = (ms) => page.waitForTimeout(ms);

await page.goto("http://localhost:8000/");
await page.waitForLoadState("domcontentloaded");
await wait(500);

for (const W of [320, 390, 420, 500]) {
  await page.cdp("Emulation.setDeviceMetricsOverride", { width: W, height: 780, deviceScaleFactor: 1, mobile: true });
  await wait(350);
  const m = await ev(`() => {
    var r = document.querySelector('#appbar .ab-rail');
    var btns = Array.from(r.querySelectorAll('.hv-btn'));
    var rr = r.getBoundingClientRect();
    var last = btns[btns.length - 1].getBoundingClientRect();
    var tourney = document.getElementById('hv-tourney').getBoundingClientRect();
    return { W: window.innerWidth, sw: r.scrollWidth, cw: Math.round(r.clientWidth),
             n: btns.length, railRight: Math.round(rr.right),
             lastRight: Math.round(last.right), tourneyRight: Math.round(tourney.right),
             tourneyW: Math.round(tourney.width),
             overflowed: r.scrollWidth > r.clientWidth,
             lastFullyVisible: Math.round(last.right) <= window.innerWidth };
  }`);
  ok("fit_" + W, m.overflowed === false && m.lastFullyVisible === true, JSON.stringify(m));
}
const pass = Object.values(R).filter(x => x.ok).length;
const total = Object.keys(R).length;
console.log(JSON.stringify({ pass, total, R }, null, 1));
process.exit(pass === total ? 0 : 1); // F3：3/4（fit_320 溢出已接受）→ 預期 exit 1
