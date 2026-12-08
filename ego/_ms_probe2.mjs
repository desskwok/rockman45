// probe v2：補驗收 6 兩個位（①rush 前壓速度 ②roster 有冇露 moveStyle）
// 只讀 __t 掛勾，唔改任何生產/測試檔
const task = await taskSpace("ms-probe2-" + Date.now());
const page = task.page("p1");

await page.goto("http://localhost:8000/");
await page.waitForLoadState("complete");
await page.waitForTimeout(300);
await page.evaluate("(() => __t.startBattle())()");
await page.evaluate("(() => __t.setAuto(false))()");

// ① roster 全列（直接 stringify，避免 undefined key 被省略）
const roster = await page.evaluate("(() => JSON.stringify(__t.roster()))()");

// ② 前壓速度：setPos 釘 c=5，量幾快推到 c<=3（rush 應快過 turtle）
//    c>3 先推得，所以只有一格空間（5→4→3）；重複 6 次取平均 ms
async function pushSpeed(id) {
  const expr = "(async () => {"
    + " var wait = function(ms){ return new Promise(function(r){ setTimeout(r, ms); }); };"
    + " __t.setOpp(" + JSON.stringify(id) + "); __t.setAuto(false);"
    + " await wait(2700);"
    + " var trials = [];"
    + " for (var k = 0; k < 6; k++) {"
    + "   __t.setPos({c:5,r:1},{c:5,r:1});"
    + "   await wait(60);"
    + "   var t0 = performance.now(), hit = -1;"
    + "   for (var q = 0; q < 80; q++) {"
    + "     var e = __t.state().e;"
    + "     if (e && e.c <= 3) { hit = Math.round(performance.now() - t0); break; }"
    + "     await wait(50);"
    + "   }"
    + "   trials.push(hit);"
    + "   await wait(700);"
    + " }"
    + " var okv = trials.filter(function(x){ return x >= 0; });"
    + " var sum = 0; for (var i = 0; i < okv.length; i++) sum += okv[i];"
    + " return { trials: trials, reached: okv.length, avgMs: okv.length ? Math.round(sum / okv.length) : null };"
    + "})()";
  return await page.evaluate(expr);
}

const guts = await pushSpeed("guts");   // rush
const met = await pushSpeed("met");     // turtle
const quick = await pushSpeed("quick"); // rhythm（唔郁 c，預期 reached=0）

console.log("PROBE2 " + JSON.stringify({ roster: roster, guts_rush_push: guts, met_turtle_push: met, quick_rhythm_push: quick }));
try { await task.finish({ keep: ["p1"] }); } catch (e) {}
process.exit(0);
