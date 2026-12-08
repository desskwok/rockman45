// 量 evaluate 延遲＋CPU（判斷 round-09 sweep 為何慢）
const task = await taskSpace("dbg-lat-" + Date.now());
const page = task.page("p1");
const ev = (s) => page.evaluate("(" + s + ")()");
const t0 = Date.now();
for (let i = 0; i < 10; i++) await ev("() => 1");
const t1 = Date.now();
await page.goto("http://localhost:8000/");
await page.waitForLoadState("domcontentloaded");
await page.waitForTimeout(350);
const t2 = Date.now();
await ev("() => __t.startBattle()");
for (let i = 0; i < 10; i++) await ev("() => 1");
const t3 = Date.now();
console.log(JSON.stringify({ idleEval_ms_avg: (t1 - t0) / 10, goto_ms: t2 - t0, battleEval_ms_avg: (t3 - t2) / 10, state: await ev("() => ({battle:__t.state().battle, errs:window.__errs||0})") }));
try { await task.finish({ keep: [] }); } catch (e) {}
