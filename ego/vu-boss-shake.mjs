// 批 A：BOSS 震屏幅度（forte = 14px）
const task = await taskSpace("vu-boss-" + Date.now());
const page = task.page("p1");
const ev = (s) => page.evaluate("(" + s + ")()");
const wait = (ms) => page.waitForTimeout(ms);
await page.goto("http://localhost:8000/");
await page.waitForLoadState("domcontentloaded");
await ev("() => { localStorage.removeItem('rm45save'); }");
await page.reload();
await page.waitForLoadState("domcontentloaded");
await wait(250);
await ev("() => { __t.setOpp('forte'); }");
await wait(120);
await ev("() => { __t.startBattle(); }");
await wait(350);
// 只受擊（唔死）：打一炮
await ev("() => { __t.setPos({c:0,r:1},{c:4,r:1}); __t.fireBuster(); }");
let maxHit = 0;
for (let i = 0; i < 30; i++) {
  const v = await ev("() => { var t = document.getElementById('grid-wrap').style.transform; var m = /translate\\(([-\\d.]+)px, ([-\\d.]+)px\\)/.exec(t); return m ? Math.max(Math.abs(+m[1]), Math.abs(+m[2])) : 0; }");
  if (v > maxHit) maxHit = v;
  await wait(50);
}
// 擊破 boss
await ev("() => { __t.killEnemy(); }");
let maxBoom = 0;
for (let i = 0; i < 10; i++) {
  const v = await ev("() => { var t = document.getElementById('grid-wrap').style.transform; var m = /translate\\(([-\\d.]+)px, ([-\\d.]+)px\\)/.exec(t); return m ? Math.max(Math.abs(+m[1]), Math.abs(+m[2])) : 0; }");
  if (v > maxBoom) maxBoom = v;
  await wait(40);
}
console.log(JSON.stringify({ hitShakeMax: +maxHit.toFixed(2), bossBoomShakeMax: +maxBoom.toFixed(2), sfx: await ev("() => window.__sfxCount()") }));
