// _meteor_dist.mjs —— 量度隕石 warn→hit 期間玩家自動移動距離（30 次）
const task = await taskSpace("md-" + Date.now());
const page = task.page("p1");
const ev = (s) => page.evaluate("(" + s + ")()");
const wait = (ms) => page.waitForTimeout(ms);
await page.goto("http://localhost:8000/");
await page.waitForLoadState("domcontentloaded");
await ev("() => { localStorage.removeItem('rm45save'); }");
await page.reload();
await page.waitForLoadState("domcontentloaded");
await wait(300);
await ev("() => { __t.startBattle(); __t.setOpp('star'); }");
const rows = [];
for (let k = 0; k < 30; k++) {
  await ev("() => { __t.setOpp('star'); __t.setPos(0,1); __t.setPlayerHp(9000); }");
  const before = JSON.parse(await ev("() => { var i=__t.tickSkill(6.05); var p=__t.state().p; return JSON.stringify({c:p.c,r:p.r,last:i.last,meteor:i.meteor}); }"));
  await wait(1150);
  const after = JSON.parse(await ev("() => { var b=__t.state().p; var i=__t.tickSkill(0); var p=__t.state().p; return JSON.stringify({c0:b.c,r0:b.r,c:p.c,r:p.r,last:i.last,d:Math.abs(p.c-b.c)+Math.abs(p.r-b.r),hp:p.hp}); }"));
  rows.push({ k, warn: before.last, meteor: before.meteor, hit: after.last, moved: after.d, hp: after.hp });
}
const dist = {};
rows.forEach(r => dist[r.moved] = (dist[r.moved] || 0) + 1);
console.log(JSON.stringify({ movedDist: dist, hits: rows.filter(r => r.moved <= 1).length, total: rows.length, sample: rows.slice(0, 8) }, null, 1));
process.exit(0);
