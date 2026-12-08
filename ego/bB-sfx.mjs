const task = await taskSpace("bbs-" + Date.now());
const page = task.page("p1");
const ev = (s) => page.evaluate("(" + s + ")()");
const wait = (ms) => page.waitForTimeout(ms);
await page.goto("http://localhost:8000/");
await page.waitForLoadState("domcontentloaded");
await wait(300);
// 真用戶手勢解鎖 AudioContext
await page.cdp("Input.dispatchMouseEvent", { type: "mousePressed", x: 600, y: 500, button: "left", clickCount: 1, buttons: 1 });
await page.cdp("Input.dispatchMouseEvent", { type: "mouseReleased", x: 600, y: 500, button: "left", clickCount: 1, buttons: 0 });
await wait(200);
const r = await ev(`() => {
  const c0 = window.__sfxCount();
  __t.startBattle(); __t.killEnemy();
  __t.startBattle(); __t.killEnemy();   // 同一 frame 內第二個 boom（<40ms）應被節流
  const c1 = window.__sfxCount();
  return { c0, c1, delta: c1 - c0 };
}`);
await wait(150);
const r2 = await ev(`() => { const c2 = window.__sfxCount(); __t.startBattle(); __t.killEnemy(); return { c2, c3: window.__sfxCount() }; }`);
console.log(JSON.stringify({ burst: r, spaced: r2 }, null, 1));
process.exit(0);
