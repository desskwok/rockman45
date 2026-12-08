// _corner_probe.mjs —— 檢查 .hv-topbar/.sh-row/.ov-card ::before 角括號 computed style + 截圖
import fs from "node:fs";
const task = await taskSpace("corner-" + Date.now());
const page = task.page("p1");
const ev = (s) => page.evaluate("(" + s + ")()");
const wait = (ms) => page.waitForTimeout(ms);
await page.cdp("Emulation.setDeviceMetricsOverride", { width: 1280, height: 900, deviceScaleFactor: 1, mobile: false });
await page.goto("http://localhost:8000/");
await page.waitForLoadState("domcontentloaded");
await wait(900);

const out = {};
const probe = async (sel) => JSON.parse(await ev(`() => {
  const e = document.querySelector(${JSON.stringify(sel)});
  if (!e) return JSON.stringify({ missing: true });
  const cs = getComputedStyle(e, "::before");
  const r = e.getBoundingClientRect();
  return JSON.stringify({ cls: e.className, size: cs.backgroundSize, imageCount: (cs.backgroundImage.match(/linear-gradient/g) || []).length,
    pos: cs.backgroundPosition, content: cs.content, posPanel: getComputedStyle(e).position,
    rect: [Math.round(r.x), Math.round(r.y), Math.round(r.width), Math.round(r.height)] });
}`));

out.topbar = await probe("#homeview .hv-topbar");
let r = await page.cdp("Page.captureScreenshot", { format: "png" });
fs.writeFileSync("C:/Users/kwoky/Temp/rockman45/_corner_home.png", Buffer.from(r.data, "base64"));

await ev("() => { __t.openShop(true); }");
await wait(600);
out.shRow = await probe("#shopview .sh-row");
r = await page.cdp("Page.captureScreenshot", { format: "png" });
fs.writeFileSync("C:/Users/kwoky/Temp/rockman45/_corner_shop.png", Buffer.from(r.data, "base64"));
out.shRowCount = await ev("() => document.querySelectorAll('#shopview .sh-row').length");

await ev("() => { __t.openOpp(); }");
await wait(600);
out.ovCard = await probe("#oppview .ov-card");
r = await page.cdp("Page.captureScreenshot", { format: "png" });
fs.writeFileSync("C:/Users/kwoky/Temp/rockman45/_corner_opp.png", Buffer.from(r.data, "base64"));

// 亦檢查 #grain 有無異常覆蓋
out.grain = JSON.parse(await ev(`() => { const g = document.getElementById('grain'); if (!g) return JSON.stringify(null);
  const cs = getComputedStyle(g); return JSON.stringify({ z: cs.zIndex, op: cs.opacity, pe: cs.pointerEvents, bs: cs.backgroundSize }); }`));
console.log(JSON.stringify(out, null, 1));
process.exit(0);
