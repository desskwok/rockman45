// 一次性 probe：驗三種走位性格差異（rush/turtle/rhythm）—— 驗收 6
// 只讀 __t 現有掛勾（state/log/setOpp/setPos/fireBuster/setAuto/setPlayerHp/roster），唔改任何生產/測試檔
const task = await taskSpace("ms-probe-" + Date.now());
const page = task.page("p1");
const R = {};

await page.goto("http://localhost:8000/");
await page.waitForLoadState("complete");
await page.waitForTimeout(300);
await page.evaluate("(() => __t.startBattle())()");
await page.evaluate("(() => __t.setAuto(false))()");

const roster = await page.evaluate("(() => __t.roster().map(x=>({id:x.id,moveStyle:x.moveStyle,moveMs:x.moveMs})))()");

// A. 走位統計（冷靜期 2500ms 之後先量 9s）
async function probeMove(id) {
  const expr = "async () => {"
    + " var wait = function(ms){ return new Promise(function(r){ setTimeout(r, ms); }); };"
    + " __t.setOpp(" + JSON.stringify(id) + "); __t.setAuto(false);"
    + " await wait(2700);"
    + " var samples = [], t0 = performance.now();"
    + " while (performance.now() - t0 < 9000) { var e = __t.state().e; samples.push({ t: Math.round(performance.now() - t0), c: e.c, r: e.r }); await wait(50); }"
    + " var fwd = 0, back = 0, rowMoves = 0, rowTs = [], alt = 0, prevDir = 0;"
    + " for (var i = 1; i < samples.length; i++) {"
    + "   var dc = samples[i].c - samples[i-1].c, dr = samples[i].r - samples[i-1].r;"
    + "   if (dc < 0) fwd++; else if (dc > 0) back++;"
    + "   if (dr !== 0) { rowMoves++; rowTs.push(samples[i].t); var d = dr > 0 ? 1 : -1; if (prevDir !== 0 && d !== prevDir) alt++; prevDir = d; }"
    + " }"
    + " var ivs = []; for (var j = 1; j < rowTs.length; j++) ivs.push(rowTs[j] - rowTs[j-1]);"
    + " var iMean = 0, iMin = 1e9, iMax = 0; for (var k = 0; k < ivs.length; k++) { iMean += ivs[k]; if (ivs[k] < iMin) iMin = ivs[k]; if (ivs[k] > iMax) iMax = ivs[k]; } if (ivs.length) iMean = Math.round(iMean / ivs.length);"
    + " var cMin = 99; for (var z = 0; z < samples.length; z++) if (samples[z].c < cMin) cMin = samples[z].c;"
    + " return { samples: samples.length, forward: fwd, backward: back, rowMoves: rowMoves,"
    + "   rowIvMeanMs: iMean, rowIvMinMs: iMin, rowIvMaxMs: iMax, rowIvSpreadMs: (ivs.length ? iMax - iMin : null),"
    + "   rowChanges: alt, cStart: samples[0].c, cMin: cMin, cEnd: samples[samples.length-1].c };"
    + "}";
  return await page.evaluate("(" + expr + ")()");
}

// B. 威脅試驗（fire）＋對照組（no-fire）：玩家 c=0、敵 c=5 同行，玩家彈 ETA ≈ (4.53-0.3)/8.25 ≈ 0.51s
//    rush 門檻 0.4s → 0.51 唔避（照中）；turtle 門檻 1.2s → 避（唔中）；rhythm 唔避（照中）
//    對照組排除「自然行郁導致離開行」嘅污染 → dodge = fire離開率 − 對照離開率
async function probeThreat(id) {
  const expr = "async () => {"
    + " var wait = function(ms){ return new Promise(function(r){ setTimeout(r, ms); }); };"
    + " __t.setOpp(" + JSON.stringify(id) + "); __t.setAuto(false);"
    + " await wait(2700);"
    + " var out = { fire: [], ctrl: [] };"
    + " for (var tr = 0; tr < 10; tr++) {"
    + "   __t.setPlayerHp(99999);"
    + "   var er = __t.state().e.r;"
    + "   __t.setPos({c:0,r:er},{c:5,r:er});"
    + "   var base = __t.log().filter(function(x){return x.type==='hurtE';}).length;"
    + "   __t.fireBuster();"
    + "   var left = false;"
    + "   for (var q = 0; q < 14; q++) { await wait(50); var e2 = __t.state().e; if (!e2) break; if (e2.r !== er) left = true; }"
    + "   var after = __t.log().filter(function(x){return x.type==='hurtE';}).length;"
    + "   out.fire.push({ hit: after > base, leftRow: left });"
    + "   await wait(900);"
    + " }"
    + " for (var tc = 0; tc < 10; tc++) {"
    + "   __t.setPlayerHp(99999);"
    + "   var er2 = __t.state().e.r;"
    + "   __t.setPos({c:0,r:er2},{c:5,r:er2});"
    + "   var left2 = false;"
    + "   for (var q2 = 0; q2 < 14; q2++) { await wait(50); var e3 = __t.state().e; if (!e3) break; if (e3.r !== er2) left2 = true; }"
    + "   out.ctrl.push({ leftRow: left2 });"
    + "   await wait(400);"
    + " }"
    + " var fHit = 0, fLeft = 0, cLeft = 0;"
    + " for (var a = 0; a < out.fire.length; a++) { if (out.fire[a].hit) fHit++; if (out.fire[a].leftRow) fLeft++; }"
    + " for (var b = 0; b < out.ctrl.length; b++) if (out.ctrl[b].leftRow) cLeft++;"
    + " return { fireTrials: out.fire.length, fireHit: fHit, fireLeftRow: fLeft,"
    + "   ctrlTrials: out.ctrl.length, ctrlLeftRow: cLeft,"
    + "   dodgeRate: fLeft, ctrlNaturalRate: cLeft, fireDetail: out.fire, ctrlDetail: out.ctrl };"
    + "}";
  return await page.evaluate("(" + expr + ")()");
}

R.guts_rush_move = await probeMove("guts");
R.met_turtle_move = await probeMove("met");
R.quick_rhythm_move = await probeMove("quick");
R.guts_rush_threat = await probeThreat("guts");
R.met_turtle_threat = await probeThreat("met");
R.quick_rhythm_threat = await probeThreat("quick");
R.roster = roster;

console.log("PROBE_RESULT " + JSON.stringify(R));
try { await task.finish({ keep: ["p1"] }); } catch (e) {}
process.exit(0);
