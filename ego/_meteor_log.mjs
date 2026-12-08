// _meteor_log.mjs —— 隕石 impact 後讀 __t.log()，睇 hurtP 有冇出、shield 狀態
const task = await taskSpace("ml-" + Date.now());
const page = task.page("p1");
const ev = (s) => page.evaluate("(" + s + ")()");
const wait = (ms) => page.waitForTimeout(ms);
const boot = async (setup) => {
  await page.goto("http://localhost:8000/");
  await page.waitForLoadState("domcontentloaded");
  await ev("() => { localStorage.removeItem('rm45save'); localStorage.removeItem('rm45log'); }");
  await page.reload();
  await page.waitForLoadState("domcontentloaded");
  await wait(250);
  if (setup) await ev(setup);
};
const out = [];
for (let k = 0; k < 5; k++) {
  await boot("() => __t.startBattle()");
  await ev("() => { __t.clearLog(); __t.setOpp('star'); }");
  const a = JSON.parse(await ev("() => { var i=__t.tickSkill(6.05); return JSON.stringify({meteor:i.meteor,last:i.last}); }"));
  await wait(1150);
  const b = JSON.parse(await ev(`() => { var st=__t.state(); var i=__t.tickSkill(0);
    var lg=__t.log().slice(-12).map(function(e){ return e.k || e.t || JSON.stringify(e).slice(0,90); });
    var st2=__t.state();
    return JSON.stringify({ last:i.last, meteor:i.meteor, hp0:st.p.hp, hp1:st2.p.hp, shield0:st.shield, shield1:st2.shield, gameOver:st2.gameOver, log:lg }); }`));
  out.push({ k, warn: a, hit: b });
}
console.log(JSON.stringify(out, null, 1));
process.exit(0);
