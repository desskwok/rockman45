// ego/_crack_probe.mjs —— 挑刺用臨時探針（唯讀，唔改生產檔）
// 用法：node --import ./ego-shim.mjs _crack_probe.mjs
import fs from "node:fs";
import path from "node:path";

const task = await taskSpace("crack-" + Date.now());
const page = task.page("p1");
const ev = (s) => page.evaluate("(" + s + ")()");
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const OUT = {};

// ---------- A. 集氣炮：mflash/bolt 仍然用格中心錨點？ ----------
await page.goto("http://localhost:8000/");
await page.waitForLoadState("complete");
await ev("() => __t.startBattle()");
await ev("() => __t.setPos({c:1,r:1},{c:4,r:1})");
await sleep(300);
await ev("() => __t.fireBuster()");     // 第一撳 = 普通，開始充能
await sleep(1700);                       // > CHARGE_MS 1500
OUT.charged = await page.evaluate(`(async () => {
  var gw = document.getElementById("grid-wrap");
  var n0 = document.querySelectorAll(".proj").length;
  __t.fireBuster();
  await new Promise(function(r){ requestAnimationFrame(r); });
  var ps = [].slice.call(document.querySelectorAll(".proj"));
  var proj = ps[ps.length - 1];
  var fl = document.querySelector(".fxp-mflash"), bolt = document.querySelector(".fxp-bolt");
  function c(el){ if(!el) return null; var r = el.getBoundingClientRect(), g = gw.getBoundingClientRect();
    return { x: +(r.left-g.left+r.width/2).toFixed(2), y: +(r.top-g.top+r.height/2).toFixed(2) }; }
  return { newProj: ps.length - n0, projCls: proj && proj.className, proj: c(proj), mflash: c(fl), bolt: c(bolt) };
})()`);

// ---------- B. 普通彈：判定時視覺位置 vs 敵人格右緣 ----------
OUT.hitTiming = await page.evaluate(`(async () => {
  __t.setPos({c:0,r:1},{c:3,r:1});
  await new Promise(function(r){ requestAnimationFrame(r); });
  await new Promise(function(r){ setTimeout(r, 800); });   // 等 BUSTER_CD
  var cellEl = document.querySelectorAll("#grid .cell")[1*6+3];
  var gw = document.getElementById("grid-wrap");
  var cr = cellEl.getBoundingClientRect(), gr = gw.getBoundingClientRect();
  var enemyRight = cr.left - gr.left + cr.width;   // 敵人格右緣（gw 相對）
  var hp0 = __t.state().e.hp;
  __t.fireBuster();
  var res = { hp0: hp0, enemyRight: +enemyRight.toFixed(2), hit: null };
  var t0 = performance.now();
  await new Promise(function(done){
    (function loop(){
      var st = __t.state();
      var ps = document.querySelectorAll(".proj");
      var el = ps[ps.length - 1];
      if (st.e.hp !== hp0 && el) {
        var pr = el.getBoundingClientRect();
        res.hit = { cx: +(pr.left - gr.left + pr.width/2).toFixed(2),
                    cy: +(pr.top - gr.top + pr.height/2).toFixed(2),
                    overshoot: +(pr.left - gr.left + pr.width/2 - enemyRight).toFixed(2),
                    t: Math.round(performance.now()-t0) };
        return done();
      }
      if (performance.now() - t0 > 4000) { res.hit = "timeout"; return done(); }
      requestAnimationFrame(loop);
    })();
  });
  return res;
})()`);

// ---------- C. resize 後（poseRectCache 重算路徑）玩家彈對 PNG 右緣 ----------
OUT.resize = await page.evaluate(`(async () => {
  var gw = document.getElementById("grid-wrap"), im = document.getElementById("playerPose");
  async function shot(){
    var n0 = document.querySelectorAll(".proj").length;
    __t.fireBuster();
    await new Promise(function(r){ requestAnimationFrame(r); });
    var ps = [].slice.call(document.querySelectorAll(".proj"));
    if (ps.length <= n0) return { err: "no proj" };
    var el = ps[ps.length-1];
    var gr = gw.getBoundingClientRect(), pr = el.getBoundingClientRect(), ir = im.getBoundingClientRect();
    var ex = ir.left - gr.left + ir.width * 0.9989;
    return { cell: +(gr.width/6).toFixed(2), projX: +(pr.left-gr.left+pr.width/2).toFixed(2), expectX: +ex.toFixed(2),
             dx: +(pr.left-gr.left+pr.width/2 - ex).toFixed(2), projY: +(pr.top-gr.top+pr.height/2).toFixed(2) };
  }
  __t.setPos({c:2,r:1},{c:5,r:1});
  await new Promise(function(r){ requestAnimationFrame(r); }); await new Promise(function(r){ requestAnimationFrame(r); });
  var a = await shot();
  return { before: a };
})()`);

// 縮到 400px 寬，等兩幀，再射
await page.cdp("Emulation.setDeviceMetricsOverride", { width: 400, height: 760, deviceScaleFactor: 1, mobile: false });
await sleep(200);
OUT.resize["after"] = await page.evaluate(`(async () => {
  var gw = document.getElementById("grid-wrap"), im = document.getElementById("playerPose");
  await new Promise(function(r){ requestAnimationFrame(function(){ requestAnimationFrame(r); }); });
  await new Promise(function(r){ setTimeout(r, 800); });
  var n0 = document.querySelectorAll(".proj").length;
  __t.fireBuster();
  await new Promise(function(r){ requestAnimationFrame(r); });
  var ps = [].slice.call(document.querySelectorAll(".proj"));
  if (ps.length <= n0) return { err: "no proj" };
  var el = ps[ps.length-1];
  var gr = gw.getBoundingClientRect(), pr = el.getBoundingClientRect(), ir = im.getBoundingClientRect();
  var ex = ir.left - gr.left + ir.width * 0.9989;
  return { cell: +(gr.width/6).toFixed(2), projX: +(pr.left-gr.left+pr.width/2).toFixed(2), expectX: +ex.toFixed(2),
           dx: +(pr.left-gr.left+pr.width/2 - ex).toFixed(2), projY: +(pr.top-gr.top+pr.height/2).toFixed(2) };
})()`);
await page.cdp("Emulation.clearDeviceMetricsOverride", {});

// ---------- D. 標定工具：下拉 / 自動載圖 / ＋新角色 ----------
const cal = task.page("p2");
await cal.goto("http://localhost:8000/tools/muzzle_calibrator.html");
await cal.waitForLoadState("complete");
await sleep(900);
OUT.calibrator = await cal.evaluate(`(() => {
  var sel = document.getElementById("chSel"), nw = document.getElementById("chNew");
  var cross = document.getElementById("cross");
  var base = { options: [].slice.call(sel.options).map(function(o){ return o.value + "|" + o.textContent; }),
    selected: sel.value, name: window.__cal.getName(), muzzle: window.__cal.getMuzzle(),
    nw: window.__cal.state.nw, crossShown: getComputedStyle(cross).display };
  // 揀「＋新角色」
  sel.value = "__new__"; sel.dispatchEvent(new Event("change"));
  var afterNew = { name: window.__cal.getName(), muzzle: window.__cal.getMuzzle(),
    imgName: window.__cal.state.imgName, crossShown: getComputedStyle(cross).display,
    inputShown: nw.style.display !== "none" };
  // 打新名
  nw.value = "enemy_sniper"; nw.dispatchEvent(new Event("input"));
  var afterType = { name: window.__cal.getName(), entry: window.__cal.getEntry() };
  return { base: base, afterNew: afterNew, afterType: afterType };
})()`);

// ---------- E. 立繪圖 404：muzzle 靜默失效？ ----------
const p3 = task.page("p3");
await p3.cdp("Network.enable", {});
await p3.cdp("Network.setCacheDisabled", { cacheDisabled: true });
await p3.cdp("Network.setBlockedURLs", { urls: ["*player_shoot.png*", "*player_idle.png*"] });
await p3.goto("http://localhost:8000/");
await p3.waitForLoadState("complete");
OUT.pose404 = await p3.evaluate(`(async () => {
  var warn = [];
  var ow = console.warn; console.warn = function(){ warn.push([].slice.call(arguments).join(" ")); ow.apply(console, arguments); };
  __t.startBattle();
  await new Promise(function(r){ requestAnimationFrame(function(){ requestAnimationFrame(r); }); });
  __t.setPos({c:1,r:1},{c:4,r:1});
  await new Promise(function(r){ requestAnimationFrame(r); });
  var gw = document.getElementById("grid-wrap");
  var n0 = document.querySelectorAll(".proj").length;
  __t.fireBuster();
  await new Promise(function(r){ requestAnimationFrame(r); });
  var ps = [].slice.call(document.querySelectorAll(".proj"));
  var el = ps[ps.length-1];
  var gr = gw.getBoundingClientRect(), pr = el.getBoundingClientRect();
  var cellEl = document.querySelectorAll("#grid .cell")[1*6+1];
  var cr = cellEl.getBoundingClientRect();
  var im = document.getElementById("playerPose");
  return { projDxFromCellCenter: +((pr.left-gr.left+pr.width/2) - (cr.left-gr.left+cr.width/2)).toFixed(2),
           projDyFromCellCenter: +((pr.top-gr.top+pr.height/2) - (cr.top-gr.top+cr.height/2)).toFixed(2),
           poseW: im.getBoundingClientRect().width, warns: warn };
})()`);

const P = path.join(path.dirname(new URL(import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, "$1")), "_crack_probe.json");
fs.writeFileSync(P, JSON.stringify(OUT, null, 1));
console.log(JSON.stringify(OUT, null, 1));
process.exit(0);
