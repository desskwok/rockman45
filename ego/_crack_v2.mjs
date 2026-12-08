// ego/_crack_v2.mjs —— 挑刺探針 v2（集氣炮 / 命中時序）
import fs from "node:fs";
const task = await taskSpace("crack2-" + Date.now());
const page = task.page("p1");
const OUT = {};

await page.goto("http://localhost:8000/");
await page.waitForLoadState("complete");
OUT.stateKeys = await page.evaluate(`(() => { __t.startBattle(); return Object.assign({keys:Object.keys(__t.state())}, __t.state()); })()`);
await new Promise(r => setTimeout(r, 100));

// --- 集氣炮：開局即刻計時，等 1600ms 唔射，再射 → 應該 charged ---
await page.evaluate("() => __t.setPos({c:1,r:1},{c:5,r:1})");
await new Promise(r => setTimeout(r, 1600));
OUT.charged = await page.evaluate(`(async () => {
  var gw = document.getElementById("grid-wrap");
  var ok = __t.fireBuster();
  await new Promise(function(r){ requestAnimationFrame(r); });
  var ps = [].slice.call(document.querySelectorAll(".proj"));
  function c(el){ if(!el) return null; var r = el.getBoundingClientRect(), g = gw.getBoundingClientRect();
    return { x:+(r.left-g.left+r.width/2).toFixed(2), y:+(r.top-g.top+r.height/2).toFixed(2), w:+r.width.toFixed(1) }; }
  var own = ps.filter(function(e){ return !/\\benemy\\b/.test(e.className); });
  var fl = document.querySelector(".fxp-mflash"), bolt = document.querySelector(".fxp-bolt");
  var im = document.getElementById("playerPose"), ir = im.getBoundingClientRect();
  return { fired: ok, projs: ps.map(function(e){ return e.className; }), own: own.map(function(e){ return {cls:e.className, ...c(e)}; }),
    mflash: c(fl), bolt: c(bolt), poseMuzzle: { x:+(ir.left-gw.getBoundingClientRect().left+ir.width*0.9989).toFixed(2),
      y:+(ir.top-gw.getBoundingClientRect().top+ir.height*0.2908).toFixed(2) } };
})()`);

// --- 普通彈命中時序：記錄每幀玩家彈中心，hp 一變就報上一幀位置 ---
OUT.hitTiming = await page.evaluate(`(async () => {
  __t.setPos({c:0,r:1},{c:3,r:1});
  await new Promise(function(r){ setTimeout(r, 900); });
  var gw = document.getElementById("grid-wrap"), gr = gw.getBoundingClientRect();
  var cellEl = document.querySelectorAll("#grid .cell")[1*6+3], cr = cellEl.getBoundingClientRect();
  var enemyLeft = cr.left-gr.left, enemyRight = enemyLeft + cr.width, enemyCx = enemyLeft + cr.width/2;
  var hp0 = __t.state().e.hp;
  var fired = __t.fireBuster();
  var samples = [], last = null, hit = null, t0 = performance.now();
  await new Promise(function(done){
    (function loop(){
      var ps = [].slice.call(document.querySelectorAll(".proj")).filter(function(e){ return /buster/.test(e.className); });
      if (ps.length) { var r = ps[ps.length-1].getBoundingClientRect();
        last = { cx: +(r.left-gr.left+r.width/2).toFixed(2), cy: +(r.top-gr.top+r.height/2).toFixed(2), t: Math.round(performance.now()-t0) };
        samples.push(last); }
      if (__t.state().e.hp !== hp0) { hit = last; return done(); }
      if (performance.now()-t0 > 4000) return done();
      requestAnimationFrame(loop);
    })();
  });
  var enemyHitRect = document.querySelector(".navi, .enemy, .boss");
  return { fired: fired, hp0: hp0, enemyCx: +enemyCx.toFixed(2), enemyLeft: +enemyLeft.toFixed(2), enemyRight: +enemyRight.toFixed(2),
    cell: +cr.width.toFixed(2), hitVisual: hit, overshootRight: hit ? +(hit.cx - enemyRight).toFixed(2) : null,
    samples: samples.slice(-4) };
})()`);

fs.writeFileSync("C:/Users/kwoky/Temp/rockman45/ego/_crack_v2.json", JSON.stringify(OUT, null, 1));
process.exit(0);
