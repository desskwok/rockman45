const task = await taskSpace("dbg6-" + Date.now());
const page = task.page("p1");
const ev = (s) => page.evaluate("(" + s + ")()");
const wait = (ms) => page.waitForTimeout(ms);

await page.cdp("Emulation.setDeviceMetricsOverride", { width: 390, height: 780, deviceScaleFactor: 1, mobile: true });
await page.goto("http://localhost:8000/");
await page.waitForLoadState("domcontentloaded"); await wait(300);
await ev("() => localStorage.removeItem('rm45save')");
await page.reload(); await wait(500);
await ev(`() => { window.__kd = []; window.addEventListener('keydown', function (e) { window.__kd.push(e.key); }, true); }`);

await ev("() => __t.startBattle()"); await wait(200);
await ev("() => document.getElementById('tb-retreat').click()"); await wait(150);
const before = await ev(`() => ({ modal: document.querySelector('#rt-modal').className, vis: getComputedStyle(document.getElementById('rt-modal')).display, rtOpen: (typeof rtOpen !== 'undefined') ? rtOpen : 'na' })`);
console.log("BEFORE " + JSON.stringify(before));

await page.cdp("Input.dispatchKeyEvent", { type: "keyDown", key: "Escape", code: "Escape", windowsVirtualKeyCode: 27 });
await page.cdp("Input.dispatchKeyEvent", { type: "keyUp", key: "Escape", code: "Escape", windowsVirtualKeyCode: 27 });
await wait(250);
const after = await ev(`() => ({ modal: document.querySelector('#rt-modal').className, kd: window.__kd, battle: __t.state().battle })`);
console.log("AFTER " + JSON.stringify(after));
task.finish({ keep: [] });
