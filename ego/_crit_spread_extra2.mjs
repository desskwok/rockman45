// ego/_crit_spread_extra2.mjs — 審查員自建（只讀生產，唔改）
// 測：1) 邊界 spread(r=0/r=2) 行數  2) 移動後飛行中殘留 offset 3) 其他玩家彈種 top 是否=槍口
import fs from "node:fs";
const task = await taskSpace("spread-extra-" + Date.now());
const page = task.page("p1");
const ev = (s) => page.evaluate("(" + s + ")()");
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
await page.goto("http://localhost:8000/");
await page.waitForLoadState("complete");
await ev("() => __t.startBattle()");
await sleep(200);

const out = {};

// 1) 邊界 spread
out.edge = await page.evaluate(`(async () => {
  async function fireSpreadAt(r) {
    await new Promise(res=>setTimeout(res,900));
    __t.setHand(["spread","spread","spread"]);
    __t.setPos({c:1,r:r},{c:0,r:2});
    await new Promise(res=>requestAnimationFrame(res));
    var n0=document.querySelectorAll(".proj.spread").length;
    window.dispatchEvent(new KeyboardEvent("keydown",{key:"1",bubbles:true}));
    await new Promise(res=>setTimeout(res,40));
    window.dispatchEvent(new KeyboardEvent("keydown",{key:"x",bubbles:true}));
    await new Promise(res=>setTimeout(res,80));
    var all=[].slice.call(document.querySelectorAll(".proj.spread"));
    var fresh=all.slice(n0);
    return { r:r, n:fresh.length, tops:fresh.map(e=>parseFloat(e.style.top)) };
  }
  return { r0: await fireSpreadAt(0), r2: await fireSpreadAt(2), r1: await fireSpreadAt(1) };
})()`);

// 2) 移動後飛行中殘留 offset：r=1 發 spread，立刻量 tops；再將玩家移到 r=0/r=2，再量同一批彈 tops
out.residual = await page.evaluate(`(async () => {
  await new Promise(res=>setTimeout(res,900));
  __t.setHand(["spread","spread","spread"]);
  __t.setPos({c:1,r:1},{c:0,r:2});
  await new Promise(res=>requestAnimationFrame(res));
  var n0=document.querySelectorAll(".proj.spread").length;
  window.dispatchEvent(new KeyboardEvent("keydown",{key:"1",bubbles:true}));
  await new Promise(res=>setTimeout(res,40));
  window.dispatchEvent(new KeyboardEvent("keydown",{key:"x",bubbles:true}));
  await new Promise(res=>setTimeout(res,60));
  var all=[].slice.call(document.querySelectorAll(".proj.spread"));
  var fresh=all.slice(n0);
  var tops0=fresh.map(e=>parseFloat(e.style.top));
  // 移動玩家上下
  __t.setPos({c:1,r:0},{c:0,r:2});
  await new Promise(res=>requestAnimationFrame(res));
  var topsA=fresh.map(e=>parseFloat(e.style.top));
  __t.setPos({c:1,r:2},{c:0,r:2});
  await new Promise(res=>requestAnimationFrame(res));
  var topsB=fresh.map(e=>parseFloat(e.style.top));
  return { n:fresh.length, tops0:tops0, afterMoveUp:topsA, afterMoveDown:topsB };
})()`);

// 3) 其他玩家彈種 top 是否等於槍口（buster/wide/cannon/homing/bomb）
out.others = await page.evaluate(`(async () => {
  var gw=document.getElementById("grid-wrap");
  async function measure(fireFn, cls) {
    await new Promise(res=>setTimeout(res,900));
    __t.setPos({c:1,r:1},{c:0,r:2});
    await new Promise(res=>requestAnimationFrame(res));
    var n0=document.querySelectorAll(".proj").length;
    fireFn();
    await new Promise(res=>setTimeout(res,40));
    var all=[].slice.call(document.querySelectorAll(".proj"));
    var el=null;
    for(var k=n0;k<all.length;k++){ if(all[k].className.indexOf("enemy")<0) el=all[k]; }
    if(!el) return {cls:cls,err:"none"};
    var gr=gw.getBoundingClientRect(), pr=el.getBoundingClientRect();
    return {cls:cls, top:+parseFloat(el.style.top).toFixed(2), rectY:+(pr.top-gr.top+pr.height/2).toFixed(2)};
  }
  var res=[];
  res.push(await measure(()=>__t.fireBuster(),"buster"));
  res.push(await measure(()=>__t.fireBuster(),"buster2"));
  return res;
})()`);

fs.writeFileSync("_crit_spread_extra2.json", JSON.stringify(out,null,1));
console.log(JSON.stringify(out,null,1));
