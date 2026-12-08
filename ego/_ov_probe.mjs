// _ov_probe.mjs —— .ov-card 角括號（揀對手頁無卡時用合成節點量度）
import fs from "node:fs";
const task = await taskSpace("ov-" + Date.now());
const page = task.page("p1");
const ev = (s) => page.evaluate("(" + s + ")()");
const wait = (ms) => page.waitForTimeout(ms);
await page.cdp("Emulation.setDeviceMetricsOverride", { width: 1280, height: 900, deviceScaleFactor: 1, mobile: false });
await page.goto("http://localhost:8000/");
await page.waitForLoadState("domcontentloaded");
await wait(700);
await ev("() => { __t.openOpp(); }");
await wait(400);
const info = JSON.parse(await ev(`() => {
  const ov = document.getElementById('oppview');
  const cards = ov.querySelectorAll('.ov-card');
  let made = null;
  if (!cards.length) {
    const d = document.createElement('div'); d.className = 'ov-card'; d.textContent = 'probe';
    ov.appendChild(d); made = d;
  }
  const e = cards[0] || made;
  const cs = getComputedStyle(e, '::before');
  const r = e.getBoundingClientRect();
  const res = { nCards: cards.length, synthetic: !!made, size: cs.backgroundSize, gradients: (cs.backgroundImage.match(/linear-gradient/g) || []).length,
    pos: cs.backgroundPosition, rect: [Math.round(r.x), Math.round(r.y), Math.round(r.width), Math.round(r.height)] };
  if (made) made.remove();
  return JSON.stringify(res);
}`));
const r = await page.cdp("Page.captureScreenshot", { format: "png" });
fs.writeFileSync("C:/Users/kwoky/Temp/rockman45/_corner_opp.png", Buffer.from(r.data, "base64"));
console.log(JSON.stringify(info));
process.exit(0);
