const task = await taskSpace("dmg-" + Date.now());
const page = task.page("p1");
const ev = (s) => page.evaluate("(" + s + ")()");
await page.goto("http://localhost:8000/");
await page.waitForLoadState("complete");
await page.waitForTimeout(300);
await ev("() => __t.startBattle()");
await ev("() => __t.setAuto(false)");
const r = await ev(`() => new Promise(function(res){
  var wait = function(ms){ return new Promise(function(r){ setTimeout(r, ms); }); };
  (async function(){
    for (var i=0;i<400 && !__t.state().chargeReady;i++) await wait(10);
    var s = __t.state(); __t.setPos({c:4,r:s.e.r},{c:5,r:s.e.r});
    var before = __t.state().e.hp;
    __t.fireBuster();
    for (var k=0;k<60 && __t.state().e.hp === before;k++) await wait(25);
    var mid = __t.state().e.hp;
    var hurts = __t.log().filter(function(x){return x.type==='hurtE';}).slice(-1)[0];
    var b = __t.log().filter(function(x){return x.type==='buster';}).slice(-1)[0];
    res({ before: before, after: mid, dropped: before - mid, hurtE: hurts ? hurts.dmg : null, buster: b ? b.dmg : null, kind: b ? b.kind : null });
  })();
})`);
console.log(JSON.stringify(r));
await task.finish({ keep: [] });
process.exit(0);
