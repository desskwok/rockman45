// _shot_bullets.mjs — 只讀截圖：用遊戲現有 CSS class 砌子彈樣本，肉眼驗形狀/顏色
import fs from "node:fs";
const task = await taskSpace("bshot-" + Date.now());
const page = task.page("p1");
const ev = (s) => page.evaluate("(" + s + ")()");
const wait = (ms) => page.waitForTimeout(ms);
await page.cdp("Emulation.setDeviceMetricsOverride", { width: 1000, height: 700, deviceScaleFactor: 1, mobile: false });
await page.goto("http://localhost:8000/");
await page.waitForLoadState("domcontentloaded");
await wait(500);
await ev(`() => {
  const old = document.getElementById('zzBulletShot'); if (old) old.remove();
  const box = document.createElement('div');
  box.id = 'zzBulletShot';
  box.style.cssText = 'position:fixed;inset:0;z-index:99999;background:#10131c;display:grid;grid-template-columns:repeat(4,1fr);gap:0;padding:40px 20px;';
  const items = [['buster',''],['enemy',''],['cannon',''],['wide',''],['bomb',''],['charged','buster'],['spread',''],['homing','']];
  for (const [cls, extra] of items) {
    const cell = document.createElement('div');
    cell.style.cssText = 'position:relative;height:140px;';
    const lbl = document.createElement('div');
    lbl.textContent = cls + (extra ? '+' + extra : '');
    lbl.style.cssText = 'position:absolute;left:16px;top:8px;color:#9fb3c8;font:12px monospace;';
    const p = document.createElement('div');
    p.className = 'proj ' + cls + (extra ? ' ' + extra : '');
    p.style.left = '55%'; p.style.top = '55%';
    cell.appendChild(lbl); cell.appendChild(p); box.appendChild(cell);
  }
  document.body.appendChild(box);
}`);
await wait(400);
const r = await page.cdp("Page.captureScreenshot", { format: "png" });
const out = "C:/Users/kwoky/Temp/rockman45/_shot_bullets.png";
fs.writeFileSync(out, Buffer.from(r.data, "base64"));
console.log(JSON.stringify({ out, bytes: fs.statSync(out).size }));
process.exit(0);
