// _crit_spread_extra.mjs — 挑刺用只讀探針（唔改生產檔）
const task = await taskSpace("crit-spread-" + Date.now());
const page = task.page("p1");
const ev = (s) => page.evaluate("(" + s + ")()");
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function boot() {
  await page.goto("http://localhost:8000/");
  await page.waitForLoadState("complete");
  await ev("() => __t.startBattle()");
  await sleep(300);
}
await boot();

const grid = await page.evaluate(`(() => {
  var gw = document.getElementById("grid-wrap"), g = gw.getBoundingClientRect();
  var cells = document.querySelectorAll("#grid .cell");
  return { w: +g.width.toFixed(2), h: +g.height.toFixed(2),
    overflow: getComputedStyle(gw).overflow, cellH: +(g.height/3).toFixed(2),
    cellCy: [0,1,2].map(function(r){ var c=cells[r*6+1].getBoundingClientRect(); return +(c.top-g.top+c.height/2).toFixed(2); }) };
})()`);

const rows = [];
for (const pr of [0, 1, 2]) {
  const r = await page.evaluate(`(async () => {
    var gw = document.getElementById("grid-wrap");
    function wait(ms){ return new Promise(function(r){setTimeout(r,ms);}); }
    function raf(){ return new Promise(function(r){requestAnimationFrame(function(){requestAnimationFrame(r);});}); }
    await wait(300);
    __t.setHand(["spread","spread","spread"]);
    __t.setPos({c:1,r:${pr}},{c:0,r:2});
    await raf();
    var n0 = document.querySelectorAll(".proj.spread").length;
    window.dispatchEvent(new KeyboardEvent("keydown",{key:"1",bubbles:true}));
    await wait(40);
    window.dispatchEvent(new KeyboardEvent("keydown",{key:"x",bubbles:true}));
    await wait(90);
    var all = [].slice.call(document.querySelectorAll(".proj.spread")).slice(n0);
    var g = gw.getBoundingClientRect();
    return { playerRow: ${pr}, n: all.length,
      styleTop: all.map(function(e){ return +parseFloat(e.style.top).toFixed(2); }),
      rectCy: all.map(function(e){ var q=e.getBoundingClientRect(); return +(q.top-g.top+q.height/2).toFixed(2); }),
      aboveGrid: all.map(function(e){ return e.getBoundingClientRect().top < g.top; }),
      cls: all.map(function(e){ return e.className; }) };
  })()`);
  rows.push(r);
  await boot();
}

// buster top at each row + after-move residue test
const buster = [];
for (const pr of [0, 1, 2]) {
  const r = await page.evaluate(`(async () => {
    var gw = document.getElementById("grid-wrap"), g = gw.getBoundingClientRect();
    function wait(ms){ return new Promise(function(r){setTimeout(r,ms);}); }
    function raf(){ return new Promise(function(r){requestAnimationFrame(function(){requestAnimationFrame(r);});}); }
    __t.setPos({c:1,r:${pr}},{c:0,r:2});
    await raf();
    var n0 = document.querySelectorAll(".proj.buster").length;
    __t.fireBuster();
    await wait(40);
    var el = [].slice.call(document.querySelectorAll(".proj.buster")).slice(n0).pop();
    if (!el) return { playerRow: ${pr}, err: "no buster" };
    var a = +parseFloat(el.style.top).toFixed(2);
    // move player after spawn, top should stay put
    __t.setPos({c:1,r:${(pr+1)%3}},{c:0,r:2});
    await raf(); await wait(60);
    var b = +parseFloat(el.style.top).toFixed(2);
    return { playerRow: ${pr}, topAtSpawn: a, topAfterMove: b, moved: ${(pr+1)%3}, rectCy: +(el.getBoundingClientRect().top-g.top+el.getBoundingClientRect().height/2).toFixed(2) };
  })()`);
  buster.push(r);
  await boot();
}

const res = { grid, spread: rows, buster };
console.log(JSON.stringify(res, null, 1));
process.exit(0);
