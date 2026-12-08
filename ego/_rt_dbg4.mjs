const task = await taskSpace("dbg4-" + Date.now());
const page = task.page("p1");
const ev = (s) => page.evaluate("(" + s + ")()");
const wait = (ms) => page.waitForTimeout(ms);

await page.cdp("Emulation.setDeviceMetricsOverride", { width: 390, height: 780, deviceScaleFactor: 1, mobile: true });
await page.goto("http://localhost:8000/");
await page.waitForLoadState("domcontentloaded"); await wait(300);
await ev("() => localStorage.removeItem('rm45save')");
await page.reload(); await wait(500);

// ---- F7 診斷：撤退前後存檔 diff ----
await ev("() => __t.startBattle()"); await wait(300);
const s0 = await ev("() => localStorage.getItem('rm45save')");
await ev("() => document.getElementById('tb-retreat').click()"); await wait(120);
await ev("() => document.getElementById('rt-ok').click()"); await wait(600);
const s1 = await ev("() => localStorage.getItem('rm45save')");
console.log("F7 same?", s0 === s1);
if (s0 !== s1) {
  const a = JSON.parse(s0), b = JSON.parse(s1);
  const keys = new Set([...Object.keys(a), ...Object.keys(b)]);
  for (const k of keys) {
    const x = JSON.stringify(a[k]), y = JSON.stringify(b[k]);
    if (x !== y) console.log("DIFF key=" + k + " old=" + String(x).slice(0, 200) + " new=" + String(y).slice(0, 200));
  }
}

// ---- H4 診斷：結算現場 ----
await ev("() => __t.startBattle()"); await wait(200);
await ev("() => __t.killEnemy()"); await wait(500);
const h = await ev(`() => {
  var tb = document.getElementById('touchbar');
  var b = document.getElementById('tb-retreat');
  return { tbDisp: tb ? tb.style.display : 'none-el', tbComp: tb ? getComputedStyle(tb).display : '?',
    btnComp: b ? getComputedStyle(b).display : '?', offsetParentNull: b ? (b.offsetParent === null) : '?',
    vis: __t.retreatVisible(), st: __t.state(), ov: document.querySelector('#overlay').className };
}`);
console.log("H4 " + JSON.stringify(h, null, 1));
task.finish();
