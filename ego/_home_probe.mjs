// _home_probe.mjs —— 主頁初次載入可見性
import fs from "node:fs";
const task = await taskSpace("hp-" + Date.now());
const page = task.page("p1");
const ev = (s) => page.evaluate("(" + s + ")()");
const wait = (ms) => page.waitForTimeout(ms);
await page.cdp("Emulation.setDeviceMetricsOverride", { width: 1280, height: 900, deviceScaleFactor: 1, mobile: false });
await page.goto("http://localhost:8000/");
await page.waitForLoadState("domcontentloaded");
await ev("() => { localStorage.removeItem('rm45save'); }");
await page.reload();
await page.waitForLoadState("domcontentloaded");
const samples = {};
for (const t of [300, 500, 800, 1400]) {
  await wait(t === 300 ? 300 : t - 300);
  samples[t] = JSON.parse(await ev(`() => { const b = document.getElementById('hv-battle');
    const sc = document.querySelector('#homeview .hv-scene');
    return JSON.stringify({ h: b ? b.offsetHeight : -1, scene: sc ? sc.offsetHeight : -1,
      cls: document.getElementById('homeview').className }); }`));
}
console.log(JSON.stringify(samples));
const out = JSON.parse(await ev(`() => {
  const g = document.getElementById('homeview');
  const b = document.getElementById('hv-battle');
  const sc = document.querySelector('#homeview .hv-scene');
  const c = getComputedStyle(g);
  return JSON.stringify({ homeCls: g.className, display: c.display, opacity: c.opacity, vis: c.visibility,
    hvBattleH: b ? b.offsetHeight : -1, hvBattleDisplay: b ? getComputedStyle(b).display : null,
    sceneH: sc ? sc.offsetHeight : -1, battleVisible: b ? !!(b.offsetWidth || b.offsetHeight || b.getClientRects().length) : null,
    buttons: [...document.querySelectorAll('#touchbar button')].length, viewport: innerWidth + 'x' + innerHeight });
}`));
console.log(JSON.stringify(out));
process.exit(0);
