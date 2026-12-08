import fs from "node:fs";
const task = await taskSpace("rt-probe-" + Date.now());
const page = task.page("p1");
const ev = (s) => page.evaluate("(" + s + ")()");
const wait = (ms) => page.waitForTimeout(ms);
await page.cdp("Emulation.setDeviceMetricsOverride", { width: 390, height: 780, deviceScaleFactor: 1, mobile: true });
await page.goto("http://localhost:8000/");
await page.waitForLoadState("domcontentloaded"); await wait(300);
await ev("() => localStorage.removeItem('rm45save')");
await page.reload(); await wait(500);
const saveRaw = () => ev("() => localStorage.getItem('rm45save')");
await ev("() => __t.startBattle()"); await wait(300);
const s0 = await saveRaw();
await ev("() => document.getElementById('tb-retreat').click()"); await wait(100);
await ev("() => document.getElementById('rt-ok').click()"); await wait(600);
const s1 = await saveRaw();
let diff = [];
if (s0 !== s1) {
  const a = JSON.parse(s0), b = JSON.parse(s1);
  const walk = (x, y, p) => {
    if (typeof x !== typeof y) { diff.push([p, x, y]); return; }
    if (x && typeof x === "object") {
      const ks = new Set([...Object.keys(x), ...Object.keys(y || {})]);
      for (const k of ks) walk(x[k], (y || {})[k], p + "." + k);
    } else if (x !== y) diff.push([p, x, y]);
  };
  walk(a, b, "");
}
console.log(JSON.stringify({ same: s0 === s1, diffs: diff.slice(0, 30) }, null, 1));
task.finish();
