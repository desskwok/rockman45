// ego/_crack_v4.mjs —— 獨立挑刺探針（只讀，唔改生產檔）
// 用法：node --import ./ego-shim.mjs _crack_v4.mjs
import fs from "node:fs";

const task = await taskSpace("crack-" + Date.now());
const page = task.page("p1");
const ev = (s) => page.evaluate("(" + s + ")()");
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const R = {};

const GEOM = `(() => {
  var p = __t.state().p; if (!p) return null;
  var gw = document.getElementById("grid-wrap").getBoundingClientRect();
  var cs = getComputedStyle(document.getElementById("grid-wrap"));
  var cell = parseFloat(cs.getPropertyValue("--cell"));
  var gr = document.getElementById("grid").getBoundingClientRect();
  var c0 = gr.left - gw.left, c0y = gr.top - gw.top;
  var q0x = c0 + (0 + 0.5) * cell, q0y = c0y + (p.r + 0.5) * cell;
  var q1x = c0 + (p.c + 0.5) * cell;
  var qx = q0x + (q1x - q0x) * 0.3;
  var im = document.getElementById("playerPose").getBoundingClientRect();
  var pr = { x: im.left - gw.left, y: im.top - gw.top, w: im.width, h: im.height };
  var muzzle = { x: pr.x + pr.w * 0.9989, y: pr.y + pr.h * 0.2908 };
  var oldBolt = { x: q0x + pr.w * 0.34, y: q0y - pr.h * 0.06 };
  return { cell: cell, p: p, pr: pr, muzzle: muzzle, oldBolt: oldBolt,
    boltGapX: oldBolt.x - muzzle.x, boltGapY: oldBolt.y - muzzle.y,
    poseW: pr.w, cellW: cell };
})()`;

// ---------- T1：集氣彈提示(fxp-mflash) vs 實際集氣彈 spawn 點幾遠 ----------
await page.goto("http://localhost:8000/");
await page.waitForLoadState("complete");
await ev("() => __t.startBattle()");
await sleep(300);
R.T1 = await ev(GEOM);

// ---------- T2：cold start —— startBattle 同一 tick 內即刻開槍 ----------
{
  const shot = await page.evaluate(`(async () => {
    await __t.startBattle();
    __t.fireBuster();
    await new Promise(r => setTimeout(r, 60));
    var im = document.getElementById("playerPose").getBoundingClientRect();
    var gw = document.getElementById("grid-wrap").getBoundingClientRect();
    var el = document.querySelector(".proj");
    var p = __t.state().p;
    return { p: p, poseX: im.left - gw.left, poseW: im.width,
      projX: el ? el.getBoundingClientRect().left - gw.left + el.offsetWidth / 2 : null,
      projCount: document.querySelectorAll(".proj").length };
  })()`);
  R.T2 = shot;
}

// ---------- T3：resize 後即刻開槍（poseRectCache 失效路徑） ----------
{
  await page.cdp("Emulation.setDeviceMetricsOverride",
    { width: 420, height: 800, deviceScaleFactor: 1, mobile: true });
  await sleep(250);
  await ev("() => window.dispatchEvent(new Event('resize'))");
  const after = await page.evaluate(`(async () => {
    var gw0 = document.getElementById("grid-wrap").getBoundingClientRect();
    __t.fireBuster();
    await new Promise(r => setTimeout(r, 60));
    var im = document.getElementById("playerPose").getBoundingClientRect();
    var gw = document.getElementById("grid-wrap").getBoundingClientRect();
    var el = document.querySelector(".proj");
    var cs = getComputedStyle(document.getElementById("grid-wrap"));
    return { cell: parseFloat(cs.getPropertyValue("--cell")),
      projX: el ? el.getBoundingClientRect().left - gw.left + el.offsetWidth / 2 : null,
      muzzleX: (im.left - gw.left) + im.width * 0.9989,
      poseW: im.width };
  })()`);
  R.T3 = after;
  R.T3.gap = after.projX === null ? null : +(after.projX - after.muzzleX).toFixed(2);
}

// ---------- T4：標定工具下拉 ----------
await page.goto("http://localhost:8000/tools/muzzle_calibrator.html");
await page.waitForLoadState("complete");
await sleep(600);
R.T4 = {
  opts: await ev(`() => Array.from(document.getElementById("chSel").options).map(o => [o.value, o.textContent])`),
  loaded: await ev(`() => { var c = window.__cal.getEntry(); return c; }`),
  cross: await ev(`() => { var e = document.getElementById("cross"); return { display: e.style.display, left: e.style.left, top: e.style.top }; }`),
  imgLoaded: await ev(`() => { var i = document.getElementById("roleImg"); return { src: i.getAttribute("src"), w: i.width, h: i.height }; }`)
};

// 選「＋新角色」→ 睇現有 muzzle 十字 / 入面狀態係咪仲留舊角色數據
R.T4b = await ev(`(() => {
  var s = document.getElementById("chSel");
  var t = Array.from(s.options).find(o => o.value === "__new__");
  if (!t) return { err: "no __new__ option" };
  t.selected = true; s.dispatchEvent(new Event("change"));
  return { nameInputShown: document.getElementById("chNew").style.display !== "none",
    nameInputValue: document.getElementById("chNew").value,
    entry: window.__cal.getEntry(),
    crossDisplay: document.getElementById("cross").style.display,
    crossLeft: document.getElementById("cross").style.left };
})()`);

console.log(JSON.stringify(R, null, 1));
fs.writeFileSync("C:/Users/kwoky/Temp/rockman45/ego/_crack_v4.json", JSON.stringify(R, null, 1));
