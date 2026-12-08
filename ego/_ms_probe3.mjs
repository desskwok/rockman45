// probe v3：補齊驗收 5/6/7（全部針對「新版」，舊版數據已作廢）
//  5 = 玩家側零變化（只讀玩家移動拍子，唔郁任何生產檔）
//  6 = 三種走位性格實機差異（前壓速度 / 拍子 / 避彈）
//  7 = __t.roster() 回傳含 moveStyle
const task = await taskSpace("ms-probe3-" + Date.now());
const page = task.page("p1");

await page.goto("http://localhost:8000/");
await page.waitForLoadState("complete");
await page.waitForTimeout(300);
await page.evaluate("(() => __t.startBattle())()");
await page.evaluate("(() => __t.setAuto(false))()");

const R = {};

// ── 7. roster 白名單（直接 stringify，避免 undefined key 被省略） ──
R.rosterRaw = await page.evaluate("(() => JSON.stringify(__t.roster()))()");

// ── 通用：三個行為量測 ──
async function probe(id) {
  const expr = "(async () => {"
    + " var wait = function(ms){ return new Promise(function(r){ setTimeout(r, ms); }); };"
    + " __t.setOpp(" + JSON.stringify(id) + "); __t.setAuto(false);"
    + " await wait(2700);"
    // (A) 拍子 + 前壓（9 秒，每 50ms 樣本）
    + " var samples = [], t0 = performance.now();"
    + " while (performance.now() - t0 < 9000) {"
    + "   var e = __t.state().e;"
    + "   if (e) samples.push({ t: Math.round(performance.now() - t0), r: e.r, c: e.c });"
    + "   await wait(50);"
    + " }"
    + " var fwd = 0, back = 0, rowMoves = 0, ivs = [];"
    + " var pr = null, pc = null, prt = null;"
    + " var cMin = 99, cMax = -99;"
    + " for (var i = 0; i < samples.length; i++) {"
    + "   var s = samples[i];"
    + "   if (s.c < cMin) cMin = s.c; if (s.c > cMax) cMax = s.c;"
    + "   if (pr !== null) {"
    + "     if (s.c < pc) fwd++; else if (s.c > pc) back++;"
    + "     if (s.r !== pr) { rowMoves++; if (prt !== null) ivs.push(s.t - prt); prt = s.t; }"
    + "   }"
    + "   pr = s.r; pc = s.c;"
    + " }"
    + " var sum = 0, mn = 1e9, mx = -1e9;"
    + " for (var j = 0; j < ivs.length; j++) { sum += ivs[j]; if (ivs[j] < mn) mn = ivs[j]; if (ivs[j] > mx) mx = ivs[j]; }"
    + " var mean = ivs.length ? Math.round(sum / ivs.length) : null;"
    + " var spread = ivs.length ? (mx - mn) : null;"
    // (B) 前壓速度：setPos c=5 → 幾快到 c<=3
    + " var push = [];"
    + " for (var k = 0; k < 4; k++) {"
    + "   __t.setPos({c:5,r:1},{c:5,r:1});"
    + "   await wait(60);"
    + "   var q0 = performance.now(), hit = -1;"
    + "   for (var q = 0; q < 70; q++) {"
    + "     var e2 = __t.state().e;"
    + "     if (e2 && e2.c <= 3) { hit = Math.round(performance.now() - q0); break; }"
    + "     await wait(50);"
    + "   }"
    + "   push.push(hit);"
    + "   await wait(600);"
    + " }"
    // (C) 避彈：火試驗 vs 對照（玩家釘喺同一行，量 700ms 內有冇中）
    + " var fireHit = 0, fireN = 0, ctrlLeave = 0, ctrlN = 0, leaveWin = 700;"
    + " __t.setPlayerHp(99999);"
    + " for (var a = 0; a < 8; a++) {"
    + "   var er = 1;"
    + "   __t.setPos({c:0,r:er},{c:5,r:er});"
    + "   await wait(80);"
    + "   var b0 = __t.state().hp, before = 0;"
    + "   __t.fireBuster();"
    + "   var st = performance.now();"
    + "   var er0 = er;"
    + "   while (performance.now() - st < leaveWin) {"
    + "     var s3 = __t.state(); if (s3.e && s3.e.r !== er0) break;"
    + "     await wait(40);"
    + "   }"
    + "   var s4 = __t.state();"
    + "   fireN++; if (s4.hp < b0) fireHit++;"
    + "   await wait(900);"
    + " }"
    + " for (var b = 0; b < 8; b++) {"
    + "   var er2 = 1;"
    + "   __t.setPos({c:0,r:er2},{c:5,r:er2});"
    + "   await wait(80);"
    + "   var st2 = performance.now();"
    + "   while (performance.now() - st2 < leaveWin) {"
    + "     var s5 = __t.state(); if (s5.e && s5.e.r !== er2) break;"
    + "     await wait(40);"
    + "   }"
    + "   var s6 = __t.state();"
    + "   ctrlN++; if (s6.e && s6.e.r !== er2) ctrlLeave++;"
    + "   await wait(500);"
    + " }"
    + " return {"
    + "   n: samples.length, rowMoves: rowMoves,"
    + "   rowIvMeanMs: mean, rowIvMinMs: ivs.length ? mn : null, rowIvMaxMs: ivs.length ? mx : null,"
    + "   rowIvSpreadMs: spread, forward: fwd, backward: back,"
    + "   cMin: cMin === 99 ? null : cMin, cMax: cMax === -99 ? null : cMax,"
    + "   pushTrials: push, pushReached: push.filter(function(x){return x>=0;}).length,"
    + "   fireHit: fireHit, fireN: fireN, ctrlLeave: ctrlLeave, ctrlN: ctrlN"
    + " };"
    + "})()";
  return await page.evaluate(expr);
}

R.guts_rush = await probe("guts");
R.met_turtle = await probe("met");
R.quick_rhythm = await probe("quick");

// ── 5. 玩家側零變化：量玩家自己嘅移動拍子（改動前後應唔變） ──
R.player = await page.evaluate("(async () => {"
  + " var wait = function(ms){ return new Promise(function(r){ setTimeout(r, ms); }); };"
  + " await wait(600);"
  + " var ps = [], t0 = performance.now();"
  + " while (performance.now() - t0 < 4000) {"
  + "   var p = __t.state().p; if (p) ps.push({ t: Math.round(performance.now() - t0), r: p.r, c: p.c });"
  + "   await wait(50);"
  + " }"
  + " var ivs = [], pr = null, prt = null;"
  + " for (var i = 0; i < ps.length; i++) {"
  + "   if (pr !== null && ps[i].r !== pr) { if (prt !== null) ivs.push(ps[i].t - prt); prt = ps[i].t; }"
  + "   pr = ps[i].r;"
  + " }"
  + " var sum = 0, mn = 1e9, mx = -1e9;"
  + " for (var j = 0; j < ivs.length; j++) { sum += ivs[j]; if (ivs[j] < mn) mn = ivs[j]; if (ivs[j] > mx) mx = ivs[j]; }"
  + " return { n: ps.length, rowMoves: ivs.length,"
  + "   ivMeanMs: ivs.length ? Math.round(sum / ivs.length) : null,"
  + "   ivMinMs: ivs.length ? mn : null, ivMaxMs: ivs.length ? mx : null };"
  + "})()");

console.log("PROBE3 " + JSON.stringify(R));
try { await task.finish({ keep: ["p1"] }); } catch (e) {}
process.exit(0);
