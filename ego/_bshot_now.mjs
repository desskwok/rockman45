// _bshot_now.mjs —— 睇對戰頁角色：playerPose vs 舊 .navi 精靈
import fs from "node:fs";
const task = await taskSpace("bnow-" + Date.now());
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
await wait(600);
const info = JSON.parse(await ev(`() => JSON.stringify({
  pose: (() => { const e = document.getElementById('playerPose'); if (!e) return null; const r = e.getBoundingClientRect(); const cs = getComputedStyle(e); return { src: e.currentSrc || e.src, w: r.width, h: r.height, x: r.x, y: r.y, z: cs.zIndex, disp: cs.display, vis: cs.visibility, op: cs.opacity, complete: e.complete, nw: e.naturalWidth }; })(),
  navis: [...document.querySelectorAll('#grid .navi')].map((n, i) => { const r = n.getBoundingClientRect(); const cs = getComputedStyle(n); return { i, cls: n.className, disp: cs.display, x: Math.round(r.x), y: Math.round(r.y), w: Math.round(r.width), h: Math.round(r.height) }; }).filter(n => n.disp !== 'none'),
  oppName: (document.getElementById('e-hp-label')||{}).textContent,
  cells: document.querySelectorAll('#grid .cell').length
})`));
const r = await page.cdp("Page.captureScreenshot", { format: "png" });
const out = "C:/Users/kwoky/Temp/rockman45/battle_now.png";
fs.writeFileSync(out, Buffer.from(r.data, "base64"));
console.log(JSON.stringify({ out, bytes: fs.statSync(out).size, info }, null, 1));
process.exit(0);
