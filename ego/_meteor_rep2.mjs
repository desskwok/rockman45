// _meteor_rep2.mjs —— 精確複製 round-10 step15（含 setOpp wait150 + setPlayerHp(9000) + 3 次重試）
// 逐次輸出：warn 位、impact 位、shield、hp delta、last
const task = await taskSpace("m2-" + Date.now());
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
  await wait(150);
  await ev("() => __t.setPlayerHp(9000)");
  let st1 = null, st2 = null, starOk = false;
  const tries = [];
  for (let n = 0; n < 3 && !starOk; n++) {
    st1 = JSON.parse(await ev(`() => { var i=__t.tickSkill(6.05); var p=__t.state().p; var st=__t.state();
      return JSON.stringify({ meteor:i.meteor, last:i.last, c:p.c, r:p.r, hp:p.hp, shield:st.shield }); }`));
    await wait(1150);
    st2 = JSON.parse(await ev(`() => { var st0=__t.state(); var i=__t.tickSkill(0); var st1=__t.state();
      return JSON.stringify({ d: st0.p.hp - st1.p.hp, last:i.last, meteor:i.meteor, c0:st0.p.c, r0:st0.p.r,
        c:st1.p.c, r:st1.p.r, hp:st1.p.hp, shield0:st0.shield, shield1:st1.shield, go:st1.gameOver }); }`));
    starOk = st1.meteor === true && st1.last === "meteor:warn" && st2.last === "meteor:hit" && st2.d >= 30;
    tries.push({ n, warn: st1, hit: st2, ok: starOk });
  }
  out.push({ k, ok: starOk, tries });
}
console.log(JSON.stringify(out));
process.exit(0);
