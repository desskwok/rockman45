// 批E ①②③④ 驗收：sh-row 括號截圖 + 5 鈕 computed + ④ 字體
import fs from "node:fs";
const dir = "C:/Users/kwoky/Temp/rockman45/shots";
fs.mkdirSync(dir, { recursive: true });
const task = await taskSpace("e4v-" + Date.now());
const page = task.page("p1");
const ev = (s) => page.evaluate("(" + s + ")()");
const wait = (ms) => page.waitForTimeout(ms);
await page.cdp("Emulation.setDeviceMetricsOverride", { width: 390, height: 780, deviceScaleFactor: 1, mobile: true });
await page.goto("http://localhost:8000/");
await page.waitForLoadState("domcontentloaded");
await wait(700);
await ev("() => { document.getElementById('hv-shop').click(); }");
await wait(600);
const rect = await ev(`() => { const e = document.querySelector('#shopview .sh-row'); if(!e) return null; const r = e.getBoundingClientRect(); return {x:r.x,y:r.y,w:r.width,h:r.height}; }`);
let shotPath = null;
if (rect) {
  const r = await page.cdp("Page.captureScreenshot", { format: "png" });
  shotPath = dir + "/style4_shrow.png";
  fs.writeFileSync(shotPath, Buffer.from(r.data, "base64"));
}
const css = await ev(`() => {
  const g = s => { const e = document.querySelector(s); if(!e) return null; const c = getComputedStyle(e);
    return { ff: c.fontFamily.slice(0,24), clip: c.clipPath.slice(0,16), b: c.borderTopColor, sh: c.boxShadow.slice(0,44), r: c.borderRadius, fs: c.fontSize, mh: c.minHeight }; };
  const first = document.querySelector('#shopview .sh-row');
  return { dv:g('#deckview .dv-btn'), ov:g('#oppview .ov-btn'), mp:g('#mapview .mp-btn'), sh:g('#shopview .sh-btn'),
           tv:(document.getElementById('hv-tourney').click(), null),
           shrow:{ clip:getComputedStyle(first).clipPath.slice(0,16), sh:getComputedStyle(first).boxShadow.slice(0,44), before:getComputedStyle(first,'::before').content },
           btnFF:getComputedStyle(first.querySelector('button')).fontFamily };
}`);
await ev("() => { document.getElementById('hv-tourney').click(); }");
await wait(500);
const tv = await ev(`() => { const e = document.querySelector('#tournamentview .hv-btn'); if(!e) return null; const c = getComputedStyle(e); return { ff:c.fontFamily.slice(0,24), clip:c.clipPath.slice(0,16), b:c.borderTopColor, bg:c.backgroundImage.slice(0,40), sh:c.boxShadow.slice(0,44), r:c.borderRadius, fs:c.fontSize, mh:c.minHeight, pad:c.padding }; }`);
console.log(JSON.stringify({ shot: shotPath, rect, css, tv }, null, 1));
process.exit(0);
