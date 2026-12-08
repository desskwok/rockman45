import fs from "node:fs";
const task = await taskSpace("rt-probe4-" + Date.now());
const page = task.page("p1");
const ev = (s) => page.evaluate("(" + s + ")()");
const wait = (ms) => page.waitForTimeout(ms);
await page.cdp("Emulation.setDeviceMetricsOverride", { width: 390, height: 780, deviceScaleFactor: 1, mobile: true });
await page.goto("http://localhost:8000/");
await page.waitForLoadState("domcontentloaded"); await wait(300);
await ev("() => localStorage.removeItem('rm45save')");
await page.reload(); await wait(500);
const r = await ev(`() => {
  var s1 = JSON.parse(localStorage.getItem('rm45save'));
  return { quests: s1.quests, keys: Object.keys(s1).filter(k=>/quest/i.test(k)) };
}`);
console.log(JSON.stringify(r, null, 1));
await ev("() => __t.startBattle()"); await wait(300);
const r2 = await ev(`() => {
  var s1 = JSON.parse(localStorage.getItem('rm45save'));
  return { quests: s1.quests, updated: s1.updated };
}`);
console.log(JSON.stringify(r2, null, 1));
task.finish({ keep: true });
