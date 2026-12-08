// _geo.mjs —— 量 grid / cell / pose 幾何
import fs from "node:fs";
const task = await taskSpace("geo-" + Date.now());
const page = task.page("p1");
const ev = (s) => page.evaluate("(" + s + ")()");
const wait = (ms) => page.waitForTimeout(ms);
await page.cdp("Emulation.setDeviceMetricsOverride", { width: 1280, height: 900, deviceScaleFactor: 1, mobile: false });
await page.goto("http://localhost:8000/");
await page.waitForLoadState("domcontentloaded");
await ev("() => { localStorage.removeItem('rm45save'); }");
await page.reload();
await page.waitForLoadState("domcontentloaded");
await wait(400);
await ev("() => { __t.setOpp('forte'); }");
await wait(150);
await ev("() => { __t.startBattle(); }");
await wait(500);
const g = JSON.parse(await ev(`() => {
  const R = e => { const r = e.getBoundingClientRect(); return { x: Math.round(r.x), y: Math.round(r.y), w: Math.round(r.width), h: Math.round(r.height) }; };
  const gw = document.getElementById('grid-wrap'), gr = document.getElementById('grid');
  const st = __t.state();
  const cell = document.querySelector('#grid .cell');
  const navP = document.querySelector('#grid .navi.player');
  const pose = document.getElementById('playerPose');
  return JSON.stringify({
    gridWrap: R(gw), grid: R(gr), cell0: R(cell),
    cellW: gr.clientWidth / 6, cellH: gr.clientHeight / 3,
    player: st.p, enemy: st.e,
    pose: R(pose),
    navP: navP ? R(navP) : null,
    gwCS: getComputedStyle(gw).position,
    poseCS: (() => { const c = getComputedStyle(pose); return { left: c.left, top: c.top, bottom: c.bottom, height: c.height, width: c.width, z: c.zIndex }; })()
  });
}`));
console.log(JSON.stringify(g, null, 1));
process.exit(0);
