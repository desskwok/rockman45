import fs from "node:fs";
const task = await taskSpace("hide-" + Date.now());
const page = task.page("p1");
const ev = (s) => page.evaluate("(" + s + ")()");
const wait = (ms) => page.waitForTimeout(ms);
await page.cdp("Emulation.setDeviceMetricsOverride", { width: 1280, height: 900, deviceScaleFactor: 1, mobile: false });
await page.goto("http://localhost:8000/");
await page.waitForLoadState("domcontentloaded");
await ev("() => { localStorage.removeItem('rm45save'); }");
await page.reload();
await page.waitForLoadState("domcontentloaded");
await wait(500);
await ev("() => { __t.setOpp('forte'); }");
await wait(150);
await ev("() => { __t.startBattle(); }");
await wait(600);
const r = await ev(`() => {
  var pl = document.querySelector('.navi.player');
  var kids = Array.from(pl.children).map(function(e){ return {cls:e.className, disp:getComputedStyle(e).display}; });
  var en = document.querySelector('.navi.enemy');
  var ekids = Array.from(en.children).map(function(e){ return {cls:e.className, disp:getComputedStyle(e).display}; });
  var im = document.getElementById('playerPose');
  var cell = pl.parentElement.getBoundingClientRect();
  var ir = im.getBoundingClientRect();
  return { playerKids: kids, enemyKids: ekids,
    cell: {x:cell.x,y:cell.y,w:cell.width,h:cell.height},
    pose: {x:ir.x,y:ir.y,w:ir.width,h:ir.height,bottom:ir.bottom,cx:ir.x+ir.width/2},
    cellCx: cell.x+cell.width/2, cellBottom: cell.bottom,
    alignX: Math.round((ir.x+ir.width/2)-(cell.x+cell.width/2)),
    alignBottom: Math.round(ir.bottom-cell.bottom) };
}`);
fs.writeFileSync("C:/Users/kwoky/Temp/rockman45/ego/_hide_probe.json", JSON.stringify(r, null, 1));
console.log(JSON.stringify(r, null, 1));
process.exit(0);
