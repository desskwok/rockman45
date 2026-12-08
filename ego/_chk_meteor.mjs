// _chk_meteor.mjs —— 15_star_meteor 重現測試：step15 序列 ×10 次，要求 10/10 命中減 30
const task = await taskSpace("cm-" + Date.now());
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
const R = [], ok = (n, c, extra) => R.push({ n: n, ok: !!c, extra: extra || "" });
let pass = 0, total = 0;
for (let k = 0; k < 10; k++) {
  await boot("() => __t.startBattle()");
  await ev("() => __t.setOpp('star')");
  await wait(150);
  await ev("() => __t.setPlayerHp(9000)");
  let st1 = null, st2 = null, starOk = false;
  for (let n = 0; n < 3 && !starOk; n++) {
    st1 = JSON.parse(await ev(`() => { var i=__t.tickSkill(6.05); var p=__t.state().p;
      return JSON.stringify({ meteor:i.meteor, last:i.last, hp:p.hp }); }`));
    await wait(1150);
    st2 = JSON.parse(await ev(`() => { var b=__t.state().p.hp; var i=__t.tickSkill(0);
      return JSON.stringify({ d: b - __t.state().p.hp, last:i.last }); }`));
    starOk = st1.meteor === true && st1.last === "meteor:warn" && st2.last === "meteor:hit" && st2.d >= 30;
  }
  total++;
  if (starOk) pass++;
  ok("iter" + k, starOk, JSON.stringify({ st1: st1, st2: st2 }));
}
console.log(JSON.stringify({ test: "15_star_meteor_regress", pass: pass, total: total, R: R }, null, 1));
process.exit(0);
