// ego/_muzzle_probe.mjs —— 槍口錨點獨立探針（ground truth = PNG alpha 右緣，唔係同公式互比）
// 用法：node --import ./ego-shim.mjs _muzzle_probe.mjs <label>
//   輸出 ego/_muzzle_probe_<label>.json ＋ stdout 摘要
// 量度：
//   1) 玩家彈 spawn 後中心 X/Y vs PNG alpha 最右實心 column 對應嘅立繪座標（c0..c5）
//   2) spawn 後 3 幀 X（P0-1：必須逐幀遞增）
//   3) 玩家受傷數字 Y（只打一次、elapsed≈rAF+100ms、3 次中位數）
//   4) 玩家死亡爆炸核 .fxp-core Y（3 次中位數）
import fs from "node:fs";
import path from "node:path";

const LABEL = process.argv[2] || "run";
const task = await taskSpace("muzzle-probe-" + Date.now());
const page = task.page("p1");
const ev = (s) => page.evaluate("(" + s + ")()");
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

await page.goto("http://localhost:8000/");
await page.waitForLoadState("complete");
await ev("() => __t.startBattle()");
await sleep(200);

// ---- ground truth：PNG alpha 最右實心 column + 該 column 嘅垂直範圍 ----
const truth = await page.evaluate(`(async () => {
  var img = new Image(); img.src = "assets/poses/player_shoot.png";
  await img.decode();
  var W = img.naturalWidth, H = img.naturalHeight;
  var cv = document.createElement("canvas"); cv.width = W; cv.height = H;
  var ctx = cv.getContext("2d"); ctx.drawImage(img, 0, 0);
  var d = ctx.getImageData(0, 0, W, H).data;
  var lastCol = -1, ymin = -1, ymax = -1, colCount = 0;
  for (var x = W - 1; x >= 0 && lastCol < 0; x--) {
    var ys = [];
    for (var y = 0; y < H; y++) if (d[(y * W + x) * 4 + 3] > 8) ys.push(y);
    if (ys.length) { lastCol = x; ymin = ys[0]; ymax = ys[ys.length - 1]; colCount = ys.length; }
  }
  // 同一 column 嘅 alpha 加權垂直重心（另一個獨立 Y 參考）
  var sw = 0, sy = 0;
  for (var y2 = ymin; y2 <= ymax; y2++) { var a = d[(y2 * W + lastCol) * 4 + 3]; sw += a; sy += a * (y2 + 0.5); }
  return { W: W, H: H, lastCol: lastCol, ymin: ymin, ymax: ymax, colCount: colCount,
    nx: (lastCol + 1) / W, nyMid: ((ymin + ymax + 1) / 2) / H, nyW: (sy / sw) / H };
})()`);

const R = { label: LABEL, truth: truth, cols: [], flight: [], dmgY: [], deathY: [] };

// ---- 每欄玩家彈 spawn 位置 vs PNG 右緣（fireBuster 同步 spawn，即拍即量，唔等 rAF）----
for (let c = 0; c <= 5; c++) {
  for (let attempt = 0; attempt < 3; attempt++) {
    const r = await page.evaluate(`(async () => {
      var gw = document.getElementById("grid-wrap");
      var im = document.getElementById("playerPose");
      __t.setPos({ c: ${c}, r: 1 }, { c: 0, r: 2 });
      await new Promise(function (res) { requestAnimationFrame(function () { requestAnimationFrame(res); }); });
      var gr0 = gw.getBoundingClientRect(), ir0 = im.getBoundingClientRect();
      var n0 = document.querySelectorAll(".proj").length;
      __t.fireBuster();
      var nodes = [].slice.call(document.querySelectorAll(".proj"));
      if (nodes.length <= n0) return { err: "no new proj" };
      var el = nodes[nodes.length - 1];
      var gr = gw.getBoundingClientRect(), pr = el.getBoundingClientRect(), ir = im.getBoundingClientRect();
      if (!ir.width) ir = ir0;
      var cellEl = document.querySelectorAll("#grid .cell")[1 * 6 + ${c}];
      var cr = cellEl ? cellEl.getBoundingClientRect() : null;
      return {
        projX: pr.left - gr.left + pr.width / 2,
        projY: pr.top - gr.top + pr.height / 2,
        projCls: el.className,
        pose: { left: ir.left - (gr.left + (gr.width - gr0.width) / 2), top: ir.top - (gr.top + (gr.height - gr0.height) / 2), w: ir.width, h: ir.height },
        cellCx: cr ? cr.left - gr.left + cr.width / 2 : null,
        cellCy: cr ? cr.top - gr.top + cr.height / 2 : null,
        gwW: gr.width, gwH: gr.height
      };
    })()`);
    if (!r.err) { R.cols.push(Object.assign({ c: c }, r)); break; }
    R.cols.push(Object.assign({ c: c }, r));
    await page.goto("http://localhost:8000/");
    await ev("() => __t.startBattle()");
    await sleep(150);
  }
  await sleep(750); // BUSTER_CD
}

// ---- P0-1：spawn 後連續 3 幀 X（玩家彈必須飛，唔可以釘死槍口）----
R.flight = await page.evaluate(`(async () => {
  var gw = document.getElementById("grid-wrap");
  var out = { frames: [], classes: [] };
  async function once(c, r) {
    __t.setPos({ c: c, r: r }, { c: 0, r: 2 });
    await new Promise(function (res) { requestAnimationFrame(res); });
    window.__seen = new WeakSet();
    document.querySelectorAll(".proj").forEach(function (n) { window.__seen.add(n); });
    await new Promise(function (res) { setTimeout(res, 1500); }); // 實驗：確保遠超 BUSTER_CD=700（排除 CD 時序）
    var n0 = document.querySelectorAll(".proj").length;
    var fired = __t.fireBuster();
    await new Promise(function (res) { setTimeout(res, 30); }); // 等 spawn 同步 append 完
    var all = document.querySelectorAll(".proj"), el = null;
    for (var k = 0; k < all.length; k++) { var nd = all[k]; if (!window.__seen.has(nd) && nd.className.indexOf("enemy") < 0) el = nd; } // 只捉玩家彈（敵人自動射嘅彈唔係驗證對象）
    if (!el) return { err: "no proj", fired: fired, n0: n0, nAfter: all.length,
      st: (function () { try { return JSON.stringify(__t.state()).slice(0, 500); } catch (e) { return String(e); } })(),
      sk: (function () { try { var s = __t.skillInfo(); return JSON.stringify({ stunned: s.stunned, slow: s.slow, invis: s.invis, projs: s.projs }); } catch (e) { return String(e); } })() };
    var xs = [];
    for (var i = 0; i < 3; i++) {
      await new Promise(function (res) { requestAnimationFrame(res); });
      var gr = gw.getBoundingClientRect(), pr = el.getBoundingClientRect();
      xs.push(+(pr.left - gr.left + pr.width / 2).toFixed(2));
    }
    return { c: c, xs: xs, cls: el.className };
  }
  async function one(c, r) { var last = null; for (var t = 0; t < 3; t++) { last = await once(c, r); if (!last.err) return last; await new Promise(function (res) { setTimeout(res, 800); }); } return { err: "no proj after 3 tries", c: c }; }
  await new Promise(function (res) { setTimeout(res, 800); }); // >BUSTER_CD=700：cols 段連發完先冷卻好，唔係 one() 攞唔到新彈
  out.frames.push(await one(1, 1));
  await new Promise(function (res) { setTimeout(res, 1000); });
  out.frames.push(await one(3, 0));
  await new Promise(function (res) { setTimeout(res, 1000); });
  return out;
})()`);

// ---- 玩家受傷數字 Y（打一次、rAF+100ms、3 次中位數）----
const dmgRuns = [];
for (let i = 0; i < 3; i++) {
  const r = await page.evaluate(`(async () => {
    var gw = document.getElementById("grid-wrap");
    __t.setPos({ c: 1, r: 1 }, { c: 0, r: 2 });
    await new Promise(function (res) { requestAnimationFrame(res); });
    __t.hurtPlayer(7);
    var box = await new Promise(function (res) {
      requestAnimationFrame(function () { setTimeout(function () { res(1); }, 100); });
    });
    var els = [].slice.call(document.querySelectorAll(".fx"));
    var el = els[els.length - 1];
    if (!el) return { err: "no fx" };
    var gr = gw.getBoundingClientRect(), fr = el.getBoundingClientRect();
    var im = document.getElementById("playerPose"), ir = im.getBoundingClientRect();
    return { styleTop: parseFloat(el.style.top), styleLeft: parseFloat(el.style.left), text: el.textContent,
      rectCy: fr.top - gr.top + fr.height / 2,
      poseCy: ir.top - gr.top + ir.height / 2,
      cellCy: (function(){ var cellEl = document.querySelectorAll("#grid .cell")[1*6+1]; var cr = cellEl.getBoundingClientRect(); return cr.top - gr.top + cr.height/2; })() };
  })()`);
  dmgRuns.push(r);
  await sleep(1000); // >800ms _fxStack 窗口 → 每次 n=1
}
R.dmgY = dmgRuns;

// ---- 玩家死亡爆炸核 Y（3 次中位數）----
const deathRuns = [];
for (let i = 0; i < 3; i++) {
  const r = await page.evaluate(`(async () => {
    var gw = document.getElementById("grid-wrap");
    __t.setPos({ c: 2, r: 1 }, { c: 0, r: 2 });
    await new Promise(function (res) { requestAnimationFrame(res); });
    __t.killPlayer();
    await new Promise(function (res) { requestAnimationFrame(function () { setTimeout(res, 100); }); });
    var core = document.querySelector(".fxp-core");
    if (!core) return { err: "no core" };
    var gr = gw.getBoundingClientRect(), cr = core.getBoundingClientRect();
    var im = document.getElementById("playerPose"), ir = im.getBoundingClientRect();
    return { styleTop: parseFloat(core.style.top), rectCy: cr.top - gr.top + cr.height / 2,
      poseCy: ir.top - gr.top + ir.height / 2 };
  })()`);
  deathRuns.push(r);
  await page.goto("http://localhost:8000/");
  await ev("() => __t.startBattle()");
  await sleep(150);
}
R.deathY = deathRuns;

// ---- P1-1：spread 多行唔可以塌成一條線（3 粒 .proj.spread 嘅 style.top 必須互不相同）----
if (process.env.POSE_BREAK) await ev("() => { var q = document.getElementById('playerPose'); if (q) q.remove(); }");  // 反向測試：證 GATE 唔係假綠
R.spread = await page.evaluate(`(async () => {
  await new Promise(function (res) { setTimeout(res, 900); });
  __t.setHand(["spread", "spread", "spread"]);
  __t.setPos({ c: 1, r: 1 }, { c: 0, r: 2 });
  await new Promise(function (res) { requestAnimationFrame(res); });
  var n0 = document.querySelectorAll(".proj.spread").length;
  window.dispatchEvent(new KeyboardEvent("keydown", { key: "1", bubbles: true }));
  await new Promise(function (res) { setTimeout(res, 50); });
  window.dispatchEvent(new KeyboardEvent("keydown", { key: "x", bubbles: true }));
  await new Promise(function (res) { setTimeout(res, 80); });
  var all = [].slice.call(document.querySelectorAll(".proj.spread"));
  var fresh = all.slice(n0);
  var tops = fresh.map(function (e) { return parseFloat(e.style.top); });
  var uniq = {}; tops.forEach(function (t) { uniq[+t.toFixed(2)] = 1; });
  var _pose = document.getElementById("playerPose");
  var _pr = _pose ? _pose.getBoundingClientRect() : { width: 0, height: 0 };
  return { n: fresh.length, tops: tops, uniq: Object.keys(uniq).length,
    poseW: _pr.width, poseH: _pr.height, poseTop: _pose ? _pose.style.top : "",
    st: (function () { try { return JSON.stringify(__t.state().p); } catch (e) { return ""; } })() };
})()`);

// ---- 匯總 ----
const med = (a) => { const b = a.filter((x) => typeof x === "number" && !isNaN(x)).sort((x, y) => x - y); return b.length ? +b[Math.floor(b.length / 2)].toFixed(2) : null; };
const out = {
  label: LABEL,
  truth: { W: truth.W, H: truth.H, lastCol: truth.lastCol, nx: +truth.nx.toFixed(4), ymin: truth.ymin, ymax: truth.ymax, colCount: truth.colCount },
  cols: R.cols.map((c) => {
    if (c.err) return { c: c.c, err: c.err };
    const tx = c.pose.left + (truth.lastCol + 1) / truth.W * c.pose.w;
    const tyMid = c.pose.top + ((truth.ymin + truth.ymax + 1) / 2) / truth.H * c.pose.h;
    return { c: c.c, projX: +c.projX.toFixed(2), projY: +c.projY.toFixed(2), tx: +tx.toFixed(2), tyMid: +tyMid.toFixed(2),
      dx: +(c.projX - tx).toFixed(2), dyMid: +(c.projY - tyMid).toFixed(2),
      cellCx: c.cellCx === null ? null : +c.cellCx.toFixed(2), cellCy: +c.cellCy.toFixed(2),
      poseW: +c.pose.w.toFixed(2), poseH: +c.pose.h.toFixed(2), cls: c.projCls };
  }),
  flight: R.flight.frames,
  dmg: { styleTop: med(R.dmgY.map((x) => x.styleTop)), rectCy: med(R.dmgY.map((x) => x.rectCy)),
    poseCy: med(R.dmgY.map((x) => x.poseCy)), cellCy: med(R.dmgY.map((x) => x.cellCy)), runs: R.dmgY },
  death: { styleTop: med(R.deathY.map((x) => x.styleTop)), rectCy: med(R.deathY.map((x) => x.rectCy)),
    poseCy: med(R.deathY.map((x) => x.poseCy)), runs: R.deathY },
  spread: R.spread
};
const P = path.join(path.dirname(new URL(import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, "$1")), "_muzzle_probe_" + LABEL + ".json");
fs.writeFileSync(P, JSON.stringify(out, null, 1));
console.log(JSON.stringify(out, null, 1));
// ---- P0-2 守門：證據樣本空＝fail，唔准靜靜綠燈 ----
const flightOK = R.flight.frames.some((f) => !f.err && f.xs && f.xs.length === 3 && f.xs[2] > f.xs[0]);
// P1-1 修：muzzleReady 前置斷言——立繪已擺位（style.top 已寫）且 rect 已 decode（width>0）
// 兩者缺一 → o.ay 根本唔會設 → top 退化做格頂（3 個格心都互不相同，uniq 照 3 綠燈＝假綠，連未修復 build 都過）
const poseOK = !!(R.spread && R.spread.poseW > 0 && R.spread.poseH > 0 && R.spread.poseTop !== "");
const spreadOK = !!(R.spread && R.spread.n >= 3 && R.spread.uniq === 3) && poseOK;
if (!flightOK || !spreadOK) { console.error("GATE FAIL flight=" + flightOK + " spread=" + spreadOK + " pose=" + poseOK + " poseW=" + (R.spread && R.spread.poseW) + " poseTop=" + (R.spread && JSON.stringify(R.spread.poseTop))); process.exit(1); }
process.exit(0);
