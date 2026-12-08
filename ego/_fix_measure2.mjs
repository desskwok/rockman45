// _fix_measure2.mjs — B-fix 驗收量度 v2（吞拍節拍 + 集氣炮對行 + 對行正例）
const task = await taskSpace("bfix-measure2-" + Date.now());
const page = task.page("m2");
const ev = (s) => page.evaluate("(" + s + ")()");
const wait = (ms) => page.waitForTimeout(ms);
const out = {};

async function boot() {
  await page.goto("http://localhost:8000/");
  await page.waitForLoadState("domcontentloaded");
  await wait(300);
  await ev("() => __t.startBattle()");
  await ev("() => __t.setOpp('met')");
  await wait(300);
}

// A：10 秒自動射擊（第 1 發起計 10s 窗口）
await boot();
await ev(`() => { __t.setAuto(false); __t.clearLog(); __t.setPos({c:0,r:1},{c:5,r:1}); __t.setAuto(true); }`);
await wait(11000);
out.auto = await ev(`() => {
  var B = __t.log().filter(function(x){return x.type==='buster';});
  __t.setAuto(false);
  if (!B.length) return { n: 0 };
  var t0 = B[0].t, win = B.filter(function(x){return x.t - t0 < 10000;});
  var gaps = []; for (var i=1;i<B.length;i++) gaps.push(B[i].t - B[i-1].t);
  return { total10s: win.length, firstToLastMs: B[B.length-1].t - t0,
    avgGapMs: Math.round(gaps.reduce(function(a,b){return a+b;},0)/gaps.length),
    maxGapMs: Math.max.apply(null, gaps), minGapMs: Math.min.apply(null, gaps),
    kinds: {charged: B.filter(function(x){return x.kind==='charged';}).length,
            normal: B.filter(function(x){return x.kind==='normal';}).length} };
}`);

// B：6 秒閒咒（初始唔對行）：charged 必須全部對行
await boot();
await ev(`() => { __t.setAuto(false); __t.clearLog(); __t.setPos({c:0,r:0},{c:5,r:2}); __t.setAuto(true); }`);
await wait(6000);
out.idle6s = await ev(`() => {
  var L = __t.log(), B = L.filter(function(x){return x.type==='buster';});
  __t.setAuto(false);
  var ch = B.filter(function(x){return x.kind==='charged';});
  return { shots: B.length, charged: ch.length,
    chargedMisaligned: ch.filter(function(x){return x.row!==x.eRow;}).length,
    normal: B.filter(function(x){return x.kind==='normal';}).length,
    skipChargedRowFlagged: B.filter(function(x){return x.skipChargedRow===1;}).length,
    hurtE: L.filter(function(x){return x.type==='hurtE';}).length,
    chargedDetail: ch.map(function(x){return {row:x.row,eRow:x.eRow,dmg:x.dmg};}) };
}`);

// C：對行正例——等儲滿、鎖同一行，開自動 1.2s 內應出 charged
await boot();
await ev("() => { __t.setAuto(false); __t.clearLog(); }");
for (let i = 0; i < 12; i++) {
  const ready = await ev("() => __t.state().chargeReady");
  if (ready) break;
  await wait(300);
}
out.aligned = await ev(`() => {
  var s = __t.state(); __t.setPos({c:0,r:s.e.r},{c:5,r:s.e.r});
  __t.setAuto(true);
  return { ready: __t.state().chargeReady, pRow: __t.state().p.r, eRow: __t.state().e.r };
}`);
await wait(1200);
out.aligned.log = await ev(`() => {
  var B = __t.log().filter(function(x){return x.type==='buster';});
  __t.setAuto(false);
  var ch = B.filter(function(x){return x.kind==='charged';});
  return { shots: B.length, charged: ch.length,
    misaligned: ch.filter(function(x){return x.row!==x.eRow;}).length,
    hurtE: __t.log().filter(function(x){return x.type==='hurtE';}).length };
}`);

console.log("MEASURE2 " + JSON.stringify(out));
process.exit(0);
