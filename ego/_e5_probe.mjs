// probe battle computed styles (batch E ⑤)
import fs from "node:fs";
const task = await taskSpace("probe-" + Date.now());
const page = task.page("p1");
const ev = (s) => page.evaluate("(" + s + ")()");
const wait = (ms) => page.waitForTimeout(ms);
await page.cdp("Emulation.setDeviceMetricsOverride", { width: 390, height: 780, deviceScaleFactor: 1, mobile: true });
await page.goto("http://localhost:8000/");
await page.waitForLoadState("domcontentloaded");
await ev("() => { localStorage.removeItem('rm45save'); }");
await page.reload();
await page.waitForLoadState("domcontentloaded");
await wait(700);
await ev("() => { __t.setOpp('forte'); }");
await wait(120);
await ev("() => { __t.startBattle(); }");
await wait(900);
const data = await ev(`() => {
  const pick = (e) => { if(!e) return null; const c=getComputedStyle(e);
    return { tag:e.tagName, bT:c.borderTopColor, bW:c.borderTopWidth, bg:c.backgroundColor,
      img:c.backgroundImage.slice(0,70), sh:c.boxShadow.slice(0,70), clip:c.clipPath.slice(0,16),
      ff:c.fontFamily.split(',')[0], color:c.color, br:c.borderRadius }; };
  const sels = ['#appbar','#hud-shards','#hud-zenny','.hp-row','.hp-block','.hp-bar','#p-hp-fill','#e-hp-fill','#hp-bottom','#hand','.chip','.gauge','#gauge-fill','.grid','.cell','#wave-tag','.status','#touchbar','#touchbar button','#ov-home'];
  const r={};
  for (const s of sels) r[s]=pick(document.querySelector(s));
  return r;
}`);
console.log(JSON.stringify(data, null, 1));
const r = await page.cdp("Page.captureScreenshot", { format: "png" });
fs.writeFileSync("C:/Users/kwoky/Temp/rockman45/shots/probe_battle.png", Buffer.from(r.data, "base64"));
process.exit(0);
