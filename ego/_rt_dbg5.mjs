const task = await taskSpace("dbg5-" + Date.now());
const page = task.page("p1");
const ev = (s) => page.evaluate("(" + s + ")()");
const wait = (ms) => page.waitForTimeout(ms);

await page.cdp("Emulation.setDeviceMetricsOverride", { width: 390, height: 780, deviceScaleFactor: 1, mobile: true });
await page.goto("http://localhost:8000/");
await page.waitForLoadState("domcontentloaded"); await wait(300);
await ev("() => localStorage.removeItem('rm45save')");
await page.reload(); await wait(500);

// 掛鉤：saveGame 寫入時影 stack
await ev(`() => {
  window.__w = [];
  var orig = Storage.prototype.setItem;
  Storage.prototype.setItem = function (k, v) {
    if (k === 'rm45save') window.__w.push(new Error().stack || 'no-stack');
    return orig.call(this, k, v);
  };
}`);

await ev("() => __t.startBattle()"); await wait(300);
await ev("() => window.__w.length = 0"); // 清掉開仗期間嘅寫入
await ev("() => document.getElementById('tb-retreat').click()"); await wait(120);
await ev("() => document.getElementById('rt-ok').click()"); await wait(600);
const w = await ev("() => window.__w.slice(0, 3)");
console.log("RETREAT WINDOW writes:", w.length);
if (w[0]) console.log(w[0].split('\n').slice(0, 8).join('\n'));
task.finish({ keep: false });
