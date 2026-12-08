// _meteor_rep.mjs —— 完全複製 round-10 step15 序列，逐次 print 玩家位置/傷害（10 次）
const task = await taskSpace("mr-" + Date.now());
const page = task.page("p1");
const ev = (s) => page.evaluate("(" + s + ")()");
const wait = (ms) => page.waitForTimeout(ms);
const boot = async (setup) => {
  await page.goto("http://localhost:8000/");
  await page.waitForLoadState("domcontentloaded");
  await ev("() => { localStorage.removeItem('rm45save'); }");
  await page.reload();
  await page.waitForLoadState("domcontentloaded");
  await wait(250);
  if (setup) await ev(setup);
};
const out = [];
for (let k = 0; k < 10; k++) {
  await boot("() => __t.startBattle()");
  await ev("() => __t.setOpp('star')");
  const a = JSON.parse(await ev("() => { var i=__t.tickSkill(6.05); var p=__t.state().p; return JSON.stringify({c:p.c,r:p.r,hp:p.hp,meteor:i.meteor,last:i.last,active:__t.state().battle}); }"));
  await wait(1150);
  const b = JSON.parse(await ev("() => { var p0=__t.state().p; var i=__t.tickSkill(0); var p=__t.state().p; return JSON.stringify({c0:p0.c,r0:p0.r,c:p.c,r:p.r,hp:p.hp,last:i.last,d:Math.abs(p.c-p0.c)+Math.abs(p.r-p0.r)}); }"));
  out.push({ k, warn: a, hit: b });
}
console.log(JSON.stringify(out));
process.exit(0);
