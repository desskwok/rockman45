import fs from 'fs';
const OUT = 'C:/Users/kwoky/Temp/rockman45/prototype/';
const task = await taskSpace("slash-shot-" + Date.now());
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
await ev("() => { __t.setPos({c:1,r:1},{c:2,r:1}); __t.setHand(['widesword']); }");
await page.waitForTimeout(180);
console.log("state-before", JSON.stringify(await ev("() => __t.state()")));
await shot("_slash_00_before.png");
// select (1st click) then fire (2nd click)
await ev("() => { var h=document.getElementById('hand'); h.children[0].click(); }");
await page.waitForTimeout(50);
console.log("pv-cells-after-select", await ev("() => document.querySelectorAll('.cell.pv').length"));
await ev("() => { var h=document.getElementById('hand'); h.children[0].click(); }");
const frames = [];
for (let i = 0; i < 9; i++) {
  frames.push(await shot("_slash_" + (i + 1) + ".png"));
  const probe = await ev("() => { var s=document.querySelector('.slash'); if(!s) return 'none'; var b=s.getBoundingClientRect(); return {w:Math.round(b.width),h:Math.round(b.height),x:Math.round(b.left),op:getComputedStyle(s).opacity}; }");
  console.log("frame", i + 1, JSON.stringify(probe));
  await page.waitForTimeout(28);
}
console.log("frames", frames.join(","));
console.log("state-after", JSON.stringify(await ev("() => __t.state()")));
process.exit(0);
