// _fix_measure.mjs — B-fix 驗收量度（吞拍節拍 + 集氣炮對行）
const task = await taskSpace("bfix-measure-" + Date.now());
const page = task.page("m1");
const ev = (s) => page.evaluate("(" + s + ")()");
const wait = (ms) => page.waitForTimeout(ms);
const out = {};

async function boot() {
  await page.goto("http://localhost:8000/");
  await page.waitForLoadState("domcontentloaded");
  await wait(300);
  await ev("() => __t.startBattle()");
  await ev("() => __t.setOpp('met')");
  await wait(200);
}

// ---- A：10 秒自動射擊發數（修1 吞拍）----
await boot();
const logA = await ev(`() => {
  __t.setAuto(false); __t.clearLog();
  __t.setPos({c:0,r:1},{c:5,r:1});
  __t.setAuto(true);
  return true;
}`);
await wait(10000);
const r = await ev(`() => {
  var L = __t.log().filter(function(x){return x.type==='buster';});
  __t.setAuto(false);
  var gaps = [], prev = null;
  L.forEach(function(x){ if (prev !== null) gaps.push(x.t - prev); prev = x.t; });
  gaps.sort(function(a,b){return a-b;});
  return { n: L.length, first: L.length?L[0].t:null, last: L.length?L[L.length-1].t:null,
    maxGap: gaps.length?gaps[gaps.length-1]:null, charged: L.filter(function(x){return x.kind==='charged';}).length,
    normal: L.filter(function(x){return x.kind==='normal';}).length };
}`).catch(async () => await ev(`() => {
  var L = __t.log().filter(function(x){return x.type==='buster';});
  __t.setAuto(false);
  return { n: L.length, charged: L.filter(function(x){return x.kind==='charged';}).length,
    normal: L.filter(function(x){return x.kind==='normal';}).length };
}`));
out.auto10s = r;

// ---- B：6 秒閒咒（唔刻意對行）：charged 必須全部 row===eRow ----
await boot();
await ev(`() => { __t.setAuto(false); __t.clearLog(); __t.setPos({c:0,r:0},{c:5,r:2}); __t.setAuto(true); }`);
await wait(6000);
out.idle6s = await ev(`() => {
  var L = __t.log(), B = L.filter(function(x){return x.type==='buster';});
  __t.setAuto(false);
  var ch = B.filter(function(x){return x.kind==='charged';});
  var bad = ch.filter(function(x){return x.row !== x.eRow;});
  return { shots: B.length, charged: ch.length, chargedMisaligned: bad.length,
    normal: B.filter(function(x){return x.kind==='normal';}).length,
    skipFlagged: B.filter(function(x){return x.skipChargedRow===1;}).length,
    hurtE: L.filter(function(x){return x.type==='hurtE';}).length,
    chargedRows: ch.map(function(x){return [x.row, x.eRow, x.dmg];}) };
}`);

// ---- C：對行時 charged 正常出 ----
await ev(`() => { __t.clearLog(); var s=__t.state(); __t.setPos({c:0,r:s.e.r},{c:5,r:s.e.r}); __t.setAuto(false); }`);
await wait(400);
await ev(`() => { var s=__t.state(); __t.setPos({c:0,r:s.e.r},{c:5,r:s.e.r}); __t.setAuto(true); }`);
await wait(4000);
out.aligned4s = await ev(`() => {
  var L = __t.log().filter(function(x){return x.type==='buster';});
  __t.setAuto(false);
  var ch = L.filter(function(x){return x.kind==='charged';});
  return { charged: ch.length, misaligned: ch.filter(function(x){return x.row!==x.eRow;}).length,
    hurtE: __t.log().filter(function(x){return x.type==='hurtE';}).length };
}`);

console.log("MEASURE " + JSON.stringify(out));
await task.finish({ keep: [] });
