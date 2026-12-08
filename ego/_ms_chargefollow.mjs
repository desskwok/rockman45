// v4：followFn 行為驗證（粒子 class = fxp-orb，避免 rgb 轉換令 #7ef9ff match 唔到）
const task = await taskSpace("charge-follow-v4-" + Date.now());
const page = task.page("p1");

await page.goto("http://localhost:8000/");
await page.waitForLoadState("complete");
await page.waitForTimeout(300);

const GRAB = `(() => {
  var g = document.getElementById("grid-wrap");
  if (!g) return { err: "no grid-wrap" };
  var ps = Array.from(g.querySelectorAll(".fxp-orb"));
  var pl = document.querySelector("#grid-wrap [class*='player']");
  var one = ps.length ? (ps[0].style.transform || "").match(/translate3d\\((-?[\\d.]+)px,\\s*(-?[\\d.]+)px/) : null;
  return {
    n: ps.length,
    x: one ? +one[1] : null,
    y: one ? +one[2] : null,
    plX: pl ? Math.round(pl.getBoundingClientRect().left) : null,
    plY: pl ? Math.round(pl.getBoundingClientRect().top) : null
  };
})()`;

// 觀察點：粒子 x / 角色 cell中心 x（用 cell side-p 元素，佢同角色同步）
const CELLX = `(() => {
  var c = document.querySelector("#grid-wrap .navi.player");
  if (!c) return null;
  var r = c.getBoundingClientRect();
  return Math.round(r.left + r.width / 2);
})()`;

const results = [];
for (let k = 0; k < 3; k++) {
  await page.evaluate("(() => { if (window.__t) { __t.setAuto(false); __t.startBattle('met'); __t.fireBuster(); } })()");
  await page.waitForTimeout(350);
  const b = await page.evaluate(GRAB);
  const cell0 = await page.evaluate(CELLX);
  // 角色向右郁 2 格
  const mv = await page.evaluate(`(() => {
    var st = __t.state(); var to = Math.min(5, st.p.c + 2);
    var e = st.e ? { c: st.e.c, r: st.e.r } : { c: 5, r: 1 };
    __t.setPos({ c: to, r: st.p.r }, e);
    return { from: st.p.c, to: to, afterP: __t.state().p.c };
  })()`);
  await page.waitForTimeout(300);
  const a = await page.evaluate(GRAB);
  const cell1 = await page.evaluate(CELLX);
  const dx = (b.x != null && a.x != null) ? +(a.x - b.x).toFixed(1) : null;
  const cellDx = (cell0 != null && cell1 != null) ? (cell1 - cell0) : null;
  results.push({ k, n0: b.n, n1: a.n, particleDx: dx, cellDx: cellDx,
                 playerDx: (b.plX != null && a.plX != null) ? (a.plX - b.plX) : null,
                 mv,
                 verdict: (dx == null) ? "NO_PARTS" : (dx > 15 ? "FOLLOWING" : (dx < -5 ? "WRONG_DIR" : "NOT_FOLLOWING")) });
}
console.log("FOLLOW_TEST " + JSON.stringify(results));
console.log("PROBE3_DONE");
process.exit(0);
