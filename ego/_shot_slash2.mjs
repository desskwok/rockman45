import fs from 'fs';
const OUT = 'C:/Users/kwoky/Temp/rockman45/prototype/';
const task = await taskSpace("slash-shot2-" + Date.now());
const page = task.page("p1");
const ev = (s) => page.evaluate("(" + s + ")()");
const shot = async (name) => {
  const r = await page.cdp("Page.captureScreenshot", { format: "png" });
  fs.writeFileSync(OUT + name, Buffer.from(r.data, "base64"));
  return name;
};
await page.goto("http://localhost:8000/");
await page.waitForLoadState("domcontentloaded");
await ev("() => __t.startBattle()");
await page.waitForTimeout(350);
await ev("() => __t.setHand(['widesword'])");
await page.waitForTimeout(120);
// test-only time-slow instrument (source untouched): scale setTimeout + slash animate duration 25x
await ev(`() => {
  window.__oST = window.setTimeout;
  window.setTimeout = function(fn, ms){ return window.__oST(fn, (ms||0)*25); };
  window.__oAnim = Element.prototype.animate;
  Element.prototype.animate = function(kf, opt){
    if (this.classList && this.classList.contains('slash') && opt) { opt = Object.assign({}, opt); opt.duration = (opt.duration || 300) * 25; }
    return window.__oAnim.call(this, kf, opt);
  };
  return 'instrumented';
}`);
await page.waitForTimeout(60);
await shot("_slash_00_before.png");
// atomic: setPos + select + fire in one turn (no rAF drift between)
const fired = await ev(`() => {
  __t.setPos({c:1,r:1},{c:2,r:1});
  var h=document.getElementById('hand');
  h.children[0].click(); h.children[0].click();
  var sl=document.querySelector('.slash'); var b=sl?sl.getBoundingClientRect():null;
  return { slashCount: document.querySelectorAll('.slash').length,
           bbox: b?{w:Math.round(b.width),h:Math.round(b.height),x:Math.round(b.left),y:Math.round(b.top)}:null,
           enemyHp: __t.state().e.hp, gameOver: __t.state().gameOver };
}`);
console.log("fired", JSON.stringify(fired));
let best = null;
for (let i = 0; i < 7; i++) {
  await page.waitForTimeout(i === 0 ? 120 : 520);
  const probe = await ev("() => { var s=document.querySelector('.slash'); if(!s) return 'none'; var b=s.getBoundingClientRect(); return {w:Math.round(b.width),h:Math.round(b.height),op:(+getComputedStyle(s).opacity).toFixed(2)}; }");
  const fn = await shot("_slash_shot_" + (i + 1) + ".png");
  console.log("frame", i + 1, fn, JSON.stringify(probe));
  if (probe !== "none" && probe.op > 0.2 && !best) best = fn;
}
console.log("BEST", best);
process.exit(0);
