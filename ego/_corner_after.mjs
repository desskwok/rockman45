// _corner_after.mjs —— 截 shopview .sh-row 左上/右上角，驗 14×14 角括號（存 corner_after.png）
import fs from "node:fs";
const task = await taskSpace("ca-" + Date.now());
const page = task.page("p1");
const ev = (s) => page.evaluate("(" + s + ")()");
const wait = (ms) => page.waitForTimeout(ms);
await page.cdp("Emulation.setDeviceMetricsOverride", { width: 1280, height: 900, deviceScaleFactor: 2, mobile: false });
await page.goto("http://localhost:8000/");
await page.waitForLoadState("domcontentloaded");
await wait(900);
await ev("() => { __t.openShop(true); }");
await wait(700);
const r = JSON.parse(await ev(`() => { const e = document.querySelectorAll('#shopview .sh-row')[0];
  const b = e.getBoundingClientRect(); return JSON.stringify({ x: b.x, y: b.y, w: b.width, h: b.height }); }`));
const shot = await page.cdp("Page.captureScreenshot", { format: "png", clip: { x: r.x, y: r.y, width: Math.min(r.w, 320), height: r.h, scale: 2 } });
fs.writeFileSync("C:/Users/kwoky/Temp/rockman45/corner_after.png", Buffer.from(shot.data, "base64"));
console.log(JSON.stringify({ row: r, png: "corner_after.png" }));
process.exit(0);
