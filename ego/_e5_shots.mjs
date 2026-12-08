// 批 E 截圖：主頁 / 戰鬥 / 組牌 / 商店 / 對手 / 比賽 —— 統一 viewport
import fs from "node:fs";
const out = process.argv[2] || "shots";
const dir = "C:/Users/kwoky/Temp/rockman45/shots";
fs.mkdirSync(dir, { recursive: true });
const task = await taskSpace("e5-" + out + "-" + Date.now());
const page = task.page("p1");
const ev = (s) => page.evaluate("(" + s + ")()");
const wait = (ms) => page.waitForTimeout(ms);
await page.cdp("Emulation.setDeviceMetricsOverride", { width: 390, height: 780, deviceScaleFactor: 1, mobile: true });
const boot = async () => {
  for (let i = 0; i < 3; i++) {
    await page.goto("http://localhost:8000/");
    await page.waitForLoadState("domcontentloaded");
    await wait(600);
    const vw = await page.evaluate("() => innerWidth");
    if (vw === 390) return;
    await page.cdp("Emulation.setDeviceMetricsOverride", { width: 390, height: 780, deviceScaleFactor: 1, mobile: true });
  }
};
await page.goto("http://localhost:8000/");
await page.waitForLoadState("domcontentloaded");
await ev("() => { localStorage.removeItem('rm45save'); }");
await page.reload();
await page.waitForLoadState("domcontentloaded");
await wait(700);
const shot = async (name) => {
  const r = await page.cdp("Page.captureScreenshot", { format: "png" });
  const p = dir + "/" + out + "_" + name + ".png";
  fs.writeFileSync(p, Buffer.from(r.data, "base64"));
  return p + " " + fs.statSync(p).size;
};
const log = {};
log.home = await shot("home");
// 戰鬥
await ev("() => { __t.setOpp('forte'); }");
await wait(120);
await ev("() => { __t.startBattle(); }");
await wait(900);
log.battle = await shot("battle");
const hud = await ev(`() => {
  const cs = s => { const e = document.querySelector(s); return e ? getComputedStyle(e) : null; };
  const g = s => { const c = cs(s); return c ? { b: c.borderTopColor, bg: c.backgroundColor, img: c.backgroundImage.slice(0, 60), ff: c.fontFamily, sh: c.boxShadow.slice(0, 60), clip: c.clipPath.slice(0, 12) } : null; };
  return { hp: g('.hp-block'), chip: g('.chip'), status: g('.status'), gauge: g('.gauge'), wave: g('.wave-tag'), tb: g('#touchbar'), tbBtn: g('#touchbar button'), ovHome: g('#ov-home'), grid: g('.grid') };
}`);
// 回主頁
await boot();
await ev("() => { document.getElementById('hv-deck').click(); }");
await wait(500);
log.deck = await shot("deck");
const bracket = await ev(`() => {
  const r = {};
  for (const [k,s] of [['dvRow','#deckview .dv-row'],['shRow','#shopview .sh-row'],['ovCard','#oppview .ov-card'],['mpNode','#mapview .mp-node']]) {
    const e = document.querySelector(s);
    if (!e) { r[k] = null; continue; }
    const c = getComputedStyle(e);
    r[k] = { clip: c.clipPath.slice(0,40), sh: c.boxShadow.slice(0,60), before: getComputedStyle(e,'::before').backgroundImage.slice(0,30) };
  }
  return r;
}`);
const btn = await ev(`() => { const c = getComputedStyle(document.querySelector('#deckview .dv-btn')); return { b: c.borderTopColor, bg: c.backgroundColor, img: c.backgroundImage.slice(0,50), sh: c.boxShadow.slice(0,50), ff: c.fontFamily.slice(0,20), r: c.borderRadius, h: c.minHeight }; }`);
await boot();
await ev("() => { document.getElementById('hv-shop').click(); }");
await wait(500);
log.shop = await shot("shop");
await boot();
await ev("() => { __t.openOpp(true); }");
await wait(500);
log.opp = await shot("opp");
await boot();
await ev("() => { document.getElementById('hv-tourney').click(); }");
await wait(500);
log.tv = await shot("tournament");
const tvBtn = await ev(`() => { const c = getComputedStyle(document.querySelector('#tournamentview .hv-btn')); return { b: c.borderTopColor, sh: c.boxShadow.slice(0,50), r: c.borderRadius, h: c.minHeight, clip: c.clipPath.slice(0,14) }; }`);
console.log(JSON.stringify({ out, log, bracket, btn, tvBtn, hud }, null, 1));
process.exit(0);
