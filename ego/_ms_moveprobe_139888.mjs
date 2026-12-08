// 一次性 probe：驗三種走位性格差異（rush/turtle/rhythm）
// 只讀 __t 現有掛勾（state/log/setOpp/setPos/fireBuster/setAuto/setPlayerHp/roster），唔改任何生產/測試檔
const task = await taskSpace("ms-probe-" + Date.now());
const page = task.page("p1");
const R = {};

await page.goto("http://localhost:8000/");
await page.waitForLoadState("complete");
await page.waitForTimeout(300);
await page.evaluate("() => __t.startBattle()");
await page.evaluate("() => __t.setAuto(false)");

// roster style 對照
const roster = await page.evaluate("() => __t.roster().map(x=>({id:x.id,moveStyle:x.moveStyle,moveMs:x.moveMs}))");

async function probeStyle(id) {
  const expr = "async () => {"
    + " var wait = function(ms){ return new Promise(function(r){ setTimeout(r, ms); }); };"
    + " __t.setOpp(" + JSON.stringify(id) + "); __t.setAuto(false);"
    + " await wait(1750);" // 過冷靜期
    + " var samples = [], t0 = performance.now();"
    + " while (performance.now() - t0 < 9000) { var e = __t.state().e; samples.push({ t: Math.round(performance.now() - t0), c: e.c, r: e.r }); await wait(50); }"
    // 統計
    + " var fwd = 0, back = 0, rowMoves = 0, cStay = 0, rowTs = [], alt = 0, prevDir = 0;"
    + " for (var i = 1; i < samples.length; i++) {"
    + "   var dc = samples[i].c - samples[i-1].c, dr = samples[i].r - samples[i-1].r;"
    + "   if (dc < 0) fwd++; else if (dc > 0) back++;"
    + "   if (dr !== 0) { rowMoves++; rowTs.push(samples[i].t); var d = dr > 0 ? 1 : -1; if (prevDir !== 0 && d !== prevDir) alt++; prevDir = d; }"
    + " }"
    + " var ivs = []; for (var j = 1; j < rowTs.length; j++) ivs.push(rowTs[j] - rowTs[j-1]);"
    + " var iMean = 0, iMin = 1e9, iMax = 0; for (var k = 0; k < ivs.length; k++) { iMean += ivs[k]; if (ivs[k] < iMin) iMin = ivs[k]; if (ivs[k] > iMax) iMax = ivs[k]; } if (ivs.length) iMean = Math.round(iMean / ivs.length);"
    // 威脅測試：玩家 c=0 同敵 c=5 同一行，射一發（ETA ~0.6s），睇會唔會離開行／中彈
    + " var trials = [];"
    + " for (var tr = 0; tr < 8; tr++) {"
    + "   __t.setPlayerHp(99999);"
    + "   var s = __t.state(); var er = s.e.r;"
    + "   __t.setPos({c:0,r:er},{c:5,r:er});"
    + "   var base = __t.log().filter(function(x){return x.type==='hurtE';}).length;"
    + "   __t.fireBuster();"
    + "   var left = false, minR = null;"
    + "   for (var q = 0; q < 26; q++) { await wait(50); var e2 = __t.state().e; if (e2 && e2.r !== er) left = true; }"
    + "   var after = __t.log().filter(function(x){return x.type==='hurtE';}).length;"
    + "   trials.push({ hit: after > base, leftRow: left });"
    + "   await wait(800);"
    + " }"
    + " var hits = 0, lefts = 0; for (var u = 0; u < trials.length; u++) { if (trials[u].hit) hits++; if (trials[u].leftRow) lefts++; }"
    + " return { forward: fwd, backward: back, rowMoves: rowMoves, rowChangeAvgMs: iMean, rowChangeMinMs: iMin, rowChangeMaxMs: iMax, alternations: alt, intervals: ivs, threatHits: hits, threatLeftRow: lefts, trials: trials.length, sample0: samples[0], sampleLast: samples[samples.length-1] };"
    + "}";
  return await page.evaluate(expr);
}

R.guts_rush = await probeStyle("guts");
R.met_turtle = await probeStyle("met");
R.quick_rhythm = await probeStyle("quick");
R.roster = roster;

console.log("PROBE_RESULT " + JSON.stringify(R));
try { await task.finish({ keep: ["p1"] }); } catch (e) {}
process.exit(0);
