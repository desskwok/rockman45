// _fx_verify.mjs —— 5 個挑刺修復實測（wide viewport 1200 由 shim 設定）
const task = await taskSpace("fx-verify-" + Date.now());
const page = task.page("p1");
const R = {};
const ok = (n, c, extra) => { R[n] = { ok: !!c, extra: extra === undefined ? "" : String(extra) }; };
const ev = (s) => page.evaluate("(" + s + ")()");
const wait = (ms) => page.waitForTimeout(ms);

await page.goto("http://localhost:8000/_fxprobe.html");
await page.waitForLoadState("domcontentloaded");
await ev("() => { localStorage.removeItem('rm45save'); }");
await page.reload();
await page.waitForLoadState("domcontentloaded");
await wait(250);
await ev("() => __t.startBattle()");
await wait(200);

// 0) 環境：確認係寬視窗誤差場景（grid 同 grid-wrap 有寬差）
const env = await ev("() => { var g=document.getElementById('grid'), w=document.getElementById('grid-wrap'); return { gw: g.getBoundingClientRect().width, ww: w.getBoundingClientRect().width, cell: g.clientWidth/6 }; }");
ok("0_wide_delta", env.ww - env.gw > 20, JSON.stringify(env));

// 1) 白閃：相對座標（cell rect - wrap rect），不是 cellSize*col
const f1 = await ev(`() => {
  __t.setPos(null, { c: 5, r: 2 });
  __probe.enemyWhiteFlash();
  var f = document.querySelector('.hit-flash');
  var cell = document.querySelectorAll('#grid .cell')[2*6+5];
  var cr = cell.getBoundingClientRect(), wr = document.getElementById('grid-wrap').getBoundingClientRect();
  var w = parseFloat(f.style.width), h = parseFloat(f.style.height);
  return {
    left: parseFloat(f.style.left), top: parseFloat(f.style.top), w: w, h: h,
    wantL: cr.left - wr.left + cr.width/2 - w/2, wantT: cr.top - wr.top + cr.height/2 - h/2,
    cellW: cr.width, cellH: cr.height,
    oldFormulaL: 5*(document.getElementById('grid').clientWidth/6) + (document.getElementById('grid').clientWidth/6)/2 - w/2
  };
}`);
ok("1_flash_rel", Math.abs(f1.left - f1.wantL) < 0.6 && Math.abs(f1.top - f1.wantT) < 0.6,
  JSON.stringify(f1) + " deltaL=" + (f1.left - f1.wantL).toFixed(2) + " deltaT=" + (f1.top - f1.wantT).toFixed(2));
ok("1b_flash_differs_from_old", Math.abs(f1.left - f1.oldFormulaL) > 10, "old=" + f1.oldFormulaL.toFixed(1) + " new=" + f1.left.toFixed(1));

// 2) 粒子：spawn 座標 = cell rect - wrap rect（取一次，飛行期間 q.x/q.y 只受速度影響）
const f2 = await ev(`() => {
  var gw = document.getElementById('grid-wrap'), cell = document.querySelectorAll('#grid .cell')[2*6+5];
  var cr = cell.getBoundingClientRect(), wr = gw.getBoundingClientRect();
  var wantX = cr.left - wr.left + cr.width/2, wantY = cr.top - wr.top + cr.height/2;
  window.__brk = [];
  var before = document.querySelectorAll('.brk').length;
  __probe.spawnBreak(5, 2);
  var els = document.querySelectorAll('.brk');
  var t0 = [];
  for (var i = 0; i < els.length; i++) t0.push(els[i].style.transform);
  return { wantX: wantX, wantY: wantY, n: els.length, before: before, t0: t0.slice(0, 3), box: JSON.stringify(els[0].getBoundingClientRect()) };
}`);
console.log("F2_RAW", JSON.stringify(f2));
const _m = (f2.t0[0]||"").match(/translate3d\(([-\d.]+)px,\s*([-\d.]+)px/);
const p0 = _m ? _m.slice(1).map(Number) : [NaN, NaN];
ok("2_spawn_rel", Math.abs(p0[0] - f2.wantX) < 0.6 && Math.abs(p0[1] - f2.wantY) < 0.6,
  "spawnX=" + p0[0].toFixed(1) + " wantX=" + f2.wantX.toFixed(1) + " spawnY=" + p0[1].toFixed(1) + " wantY=" + f2.wantY.toFixed(1) + " particles=" + f2.n);

// 3) _fxStack 800ms 窗口 + 上限 3
const f3 = await ev(`() => {
  var cell = document.querySelectorAll('#grid .cell')[0];
  var tops = [];
  for (var i = 0; i < 4; i++) { __probe.fx("-9", 3, 1, "#fff"); var els = document.querySelectorAll('#grid-wrap .fx'); tops.push(parseFloat(els[els.length-1].style.top)); }
  return { tops: tops };
}`);
const dy = (a) => [f3.tops[1] - f3.tops[0], f3.tops[2] - f3.tops[1], f3.tops[3] - f3.tops[2]];
ok("3_stack_cap3", Math.abs(dy(f3)[0] + 18) < 0.6 && Math.abs(dy(f3)[1] + 18) < 0.6 && Math.abs(dy(f3)[2]) < 0.6,
  "tops=" + JSON.stringify(f3.tops) + " deltas=" + JSON.stringify(dy(f3)));

// 3b) >800ms 後重置 n=1（回到基礎 top）
const base = f3.tops[0];
await wait(900);
const f3b = await ev(`() => { __probe.fx("-9", 3, 1, "#fff"); var els = document.querySelectorAll('#grid-wrap .fx'); return parseFloat(els[els.length-1].style.top); }`);
ok("3b_window_reset", Math.abs(f3b - base) < 0.6, "after900ms=" + f3b + " base=" + base);

// 4) 狀態字零偏移（BARRIER!/SLOW!/麻痺!），即使同格剛有傷害數字
await wait(900);
const f4 = await ev(`() => {
  var o = {};
  var seq = ["BARRIER!", "SLOW!", "麻痺!"];
  for (var i = 0; i < seq.length; i++) { __probe.fx(seq[i], 2, 0, "#6ec1ff"); }
  var els = document.querySelectorAll('#grid-wrap .fx');
  var got = [];
  for (var j = els.length - 3; j < els.length; j++) got.push({ t: els[j].textContent, top: parseFloat(els[j].style.top) });
  __probe.fx("-12", 2, 0, "#fff");
  __probe.fx("-12", 2, 0, "#fff");
  __probe.fx("BARRIER!", 2, 0, "#6ec1ff");
  var e2 = document.querySelectorAll('#grid-wrap .fx');
  var d1 = parseFloat(e2[e2.length-3].style.top), d2 = parseFloat(e2[e2.length-2].style.top), st = parseFloat(e2[e2.length-1].style.top);
  return { got: got, dmgTop1: d1, dmgTop2: d2, stateTopAfterDmg: st };
}`);
ok("4_state_zero_off", f4.got.every((x) => Math.abs(x.top - f4.got[0].top) < 0.01) && Math.abs(f4.stateTopAfterDmg - f4.got[0].top) < 0.01,
  JSON.stringify(f4));
ok("4b_dmg_still_offsets", Math.abs(f4.dmgTop2 - f4.dmgTop1) > 5 && Math.abs(f4.stateTopAfterDmg - f4.dmgTop1) < 0.01,
  "dmg1=" + f4.dmgTop1 + " dmg2=" + f4.dmgTop2 + " state=" + f4.stateTopAfterDmg);

// 5) restart 清殘粒
const f5 = await ev(`() => {
  __probe.brkState();
  __probe.spawnBreak(1, 1); __probe.spawnBreak(4, 2);
  var before = document.querySelectorAll('.brk').length;
  __t.startBattle();
  var after = document.querySelectorAll('.brk').length;
  var inDom = 0;
  var all = document.querySelectorAll('#grid-wrap .brk');
  for (var i = 0; i < all.length; i++) if (all[i].parentNode) inDom++;
  return { before: before, after: after, inDom: inDom };
}`);
ok("5_restart_clean", f5.before > 0 && f5.after === 0, JSON.stringify(f5));

// 6) 開新一場後再 spawn 仍正常（pool 重用無壞）
const f6 = await ev(`() => { __probe.spawnBreak(2, 1); var els = document.querySelectorAll('.brk'); var t = els[0] ? els[0].style.transform : ''; var op = els[0] ? els[0].style.opacity : ''; return { n: els.length, t: t, op: op }; }`);
ok("6_spawn_after_restart", f6.n > 0 && /translate3d/.test(f6.t) && f6.op === "1", JSON.stringify(f6));

const fails = Object.keys(R).filter((k) => !R[k].ok);
console.log(JSON.stringify({ pass: Object.keys(R).length - fails.length, total: Object.keys(R).length, fails: fails, R: R }, null, 1));
