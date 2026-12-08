
const task = await taskSpace("probe-" + Date.now());
const page = task.page("p1");
const ev = (s) => page.evaluate("(" + s + ")()");
await page.goto("http://localhost:8000/");
await page.waitForLoadState("domcontentloaded");
await ev("() => { localStorage.removeItem('rm45save'); }");
await page.reload();
await page.waitForLoadState("domcontentloaded");
await page.waitForTimeout(250);
await ev("() => { window.__raf=0; var o=requestAnimationFrame; window.requestAnimationFrame=function(cb){window.__raf++; return o(cb);}; __t.startBattle(); }");
await ev("() => __t.setOpp('star')");
await ev("() => __t.setPlayerHp(9000)");
const a = await ev("() => { var i=__t.tickSkill(6.05); return {i:i, hp:__t.state().p.hp, raf:window.__raf, row:__t.state().p.r, col:__t.state().p.c}; }");
await page.waitForTimeout(1150);
const b = await ev("() => ({i:__t.skillInfo(), hp:__t.state().p.hp, raf:window.__raf, row:__t.state().p.r, col:__t.state().p.c})");
const c = await ev("() => { var p=__t.state().p; var i=__t.tickSkill(0); return {i:i, hp:__t.state().p.hp, row:__t.state().p.r, col:__t.state().p.c}; }");
console.log(JSON.stringify({a:a,b:b,c:c}));
