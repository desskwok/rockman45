// _bg_check.mjs — 主頁動態背景實測（切換／開關／persist／15fps／開戰停／截圖）
import fs from "fs";
const OUT = "C:/Users/kwoky/Temp/rockman45/shots";
if (!fs.existsSync(OUT)) fs.mkdirSync(OUT, { recursive: true });
const task = await taskSpace("bg-" + Date.now());
const page = task.page("p1");
const ev = async (s) => page.evaluate("(" + s + ")()");
const wait = (ms) => page.waitForTimeout(ms);
const R = {};
const ok = (n, c, x) => { R[n] = { ok: !!c, extra: x === undefined ? null : x }; };
const shot = async (file) => {
  const r = await page.cdp("Page.captureScreenshot", { format: "png" });
  fs.writeFileSync(OUT + "/" + file, Buffer.from(r.data, "base64"));
  return fs.statSync(OUT + "/" + file).size;
};

await page.cdp("Emulation.setDeviceMetricsOverride", { width: 390, height: 780, deviceScaleFactor: 1, mobile: true });
await page.goto("http://localhost:8000/");
await page.waitForLoadState("domcontentloaded");
await ev("() => { localStorage.removeItem('rm45bg'); localStorage.removeItem('rm45save'); }");
await page.reload();
await page.waitForLoadState("domcontentloaded");
await wait(700);

// 1. 預設 A 態＋canvas 有尺寸
const s0 = await ev("() => { var c=document.getElementById('hv-bgc'); var b=document.getElementById('hv-bgb'); var cs=getComputedStyle(c.parentNode); var sc=document.querySelector('#homeview .hv-scene'); return { cfg: window.__rmBg.cfg(), w:c.width, h:c.height, disp:getComputedStyle(c).display, fxz:cs.zIndex, pe:getComputedStyle(c.parentNode).pointerEvents, sceneBg: getComputedStyle(sc).backgroundImage.slice(0,160), sceneCls: sc.className, bDisp:getComputedStyle(b).display, bInScene: sc.contains(b), bw:b.width, bh:b.height }; }");
// A 態：硬圖 navi_bg.png 仍在（後）＋ 場景 canvas#hv-bgb 顯示（前）＋ 全頁 canvas 顯示
ok("1_default_A_canvas", s0.cfg.mode === "A" && s0.cfg.p && s0.cfg.r && s0.w > 100 && s0.h > 100 && s0.disp === "block" && s0.fxz === "0" && s0.pe === "none" && s0.sceneBg.indexOf("navi_bg.png") >= 0 && s0.bDisp === "block" && s0.bInScene && s0.bw > 50 && s0.bh > 50, s0);

// 2. 15fps 封頂：1 秒 paint 次數 ≤16（且 ≥6 證明真係郁）
const f1 = await ev("() => window.__rmBg.frames()");
await wait(1000);
const f2 = await ev("() => window.__rmBg.frames()");
ok("2_fps_cap", (f2 - f1) <= 16 && (f2 - f1) >= 6, { delta: f2 - f1 });

// 3. 切 B 態：立繪 canvas 出、A canvas 收、scene 底圖移除
const sB = await ev(`() => {
  document.querySelector('#hv-bgctl [data-bgm="B"]').click();
  var b=document.getElementById('hv-bgb'), a=document.getElementById('hv-bgc');
  var sc=document.querySelector('#homeview .hv-scene');
  return { cfg: window.__rmBg.cfg(), bDisp:getComputedStyle(b).display, bw:b.width, bh:b.height,
    aDisp:getComputedStyle(a).display, sceneBg:getComputedStyle(sc).backgroundImage, hasB: sc.classList.contains('bg-b'),
    bInScene: sc.contains(b), onBtn: document.querySelector('#hv-bgctl [data-bgm="B"]').classList.contains('on') };
}`);
ok("3_mode_B", sB.cfg.mode === "B" && sB.bDisp === "block" && sB.bw > 100 && sB.bh > 100 && sB.aDisp === "none" && sB.hasB && sB.bInScene && sB.sceneBg === "none" && sB.onBtn, sB);
const fB1 = await ev("() => window.__rmBg.frames()"); await wait(600); const fB2 = await ev("() => window.__rmBg.frames()");
ok("3b_B_frames", (fB2 - fB1) > 2, { delta: fB2 - fB1 });

// 4. 特效獨立開關：熄粒（仍跑）、熄雨（全關即停）
const sP = await ev("() => { document.querySelector('#hv-bgctl [data-bgfx=\"p\"]').click(); return { cfg: window.__rmBg.cfg(), pressed: document.querySelector('#hv-bgctl [data-bgfx=\"p\"]').getAttribute('aria-pressed'), raf: window.__rmBg.rafActive() }; }");
const fP1 = await ev("() => window.__rmBg.frames()"); await wait(600); const fP2 = await ev("() => window.__rmBg.frames()");
ok("4_particle_off", sP.cfg.p === false && sP.cfg.r === true && sP.pressed === "false" && sP.raf === true && (fP2 - fP1) > 2, { sP, delta: fP2 - fP1 });
const sR = await ev("() => { document.querySelector('#hv-bgctl [data-bgfx=\"r\"]').click(); return { cfg: window.__rmBg.cfg(), raf: window.__rmBg.rafActive() }; }");
await wait(300);
const r1 = await ev("() => window.__rmBg.frames()"); await wait(500); const r2 = await ev("() => window.__rmBg.frames()");
ok("4b_all_fx_off_stops", sR.cfg.p === false && sR.cfg.r === false && sR.raf === false && (r2 - r1) === 0, { sR, delta: r2 - r1 });

// 5. persist：reload 記住 B + p/r 全關
await page.reload(); await page.waitForLoadState("domcontentloaded"); await wait(700);
const sPersist = await ev("() => ({ cfg: window.__rmBg.cfg(), raw: localStorage.getItem('rm45bg'), save: localStorage.getItem('rm45save') !== null })");
ok("5_persist", sPersist.cfg.mode === "B" && sPersist.cfg.p === false && sPersist.cfg.r === false && /"mode":"B"/.test(sPersist.raw || ""), sPersist);

// 6. 返 A 全開，開戰即停 rAF（frames frozen）
await ev("() => { var a=document.querySelector('#hv-bgctl [data-bgm=\"A\"]'); a.click(); window.__rmBg.setFx(true,true); }");
await wait(400);
const before = await ev("() => ({ f: window.__rmBg.frames(), raf: window.__rmBg.rafActive(), vis: window.__rmBg.visible() })");
await ev("() => __t.startBattle()");
await wait(500);
const b1 = await ev("() => window.__rmBg.frames()"); await wait(700); const b2 = await ev("() => window.__rmBg.frames()");
const battle = await ev("() => ({ raf: window.__rmBg.rafActive(), vis: window.__rmBg.visible(), battle: __t.state().battle, homeopen: __t.homeOpen() })");
ok("6_battle_stops", before.raf === true && before.vis === true && battle.battle === true && battle.homeopen === false && battle.raf === false && battle.vis === false && b2 === b1, { before, battle, frozenDelta: b2 - b1 });

// 7. 返主頁（reload）自動 resume
await page.reload(); await page.waitForLoadState("domcontentloaded"); await wait(800);
const home = await ev("() => ({ raf: window.__rmBg.rafActive(), vis: window.__rmBg.visible(), mode: window.__rmBg.cfg().mode })");
const h1 = await ev("() => window.__rmBg.frames()"); await wait(700); const h2 = await ev("() => window.__rmBg.frames()");
ok("7_home_resume", home.raf === true && home.vis === true && home.mode === "A" && (h2 - h1) > 2, { home, delta: h2 - h1 });

// 8. 靜態模式：canvas 全隱、rAF 停（等同舊極簡）
const sS = await ev("() => { document.querySelector('#hv-bgctl [data-bgm=\"S\"]').click(); var a=document.getElementById('hv-bgc'), b=document.getElementById('hv-bgb'); var sc=document.querySelector('#homeview .hv-scene'); return { cfg: window.__rmBg.cfg(), raf: window.__rmBg.rafActive(), aDisp:getComputedStyle(a).display, bDisp:getComputedStyle(b).display, hasB: sc.classList.contains('bg-b'), hasA: sc.classList.contains('bg-a'), sceneBg: getComputedStyle(sc).backgroundImage.slice(0,80), homeBg: getComputedStyle(document.getElementById('homeview')).backgroundImage.slice(0,30) }; }");
ok("8_mode_static", sS.cfg.mode === "S" && sS.raf === false && sS.aDisp === "none" && sS.bDisp === "none" && !sS.hasB && !sS.hasA && sS.sceneBg.indexOf("navi_bg.png") >= 0, sS);

// 9. 控件唔擋 click／唔走位：主頁按鈕仍可按；控件位置兩態一致
const ctl = await ev(`() => {
  var c=document.getElementById('hv-bgctl').getBoundingClientRect();
  var r1={x:Math.round(c.x),y:Math.round(c.y),w:Math.round(c.width),h:Math.round(c.height)};
  document.querySelector('#hv-bgctl [data-bgm="A"]').click();
  var c2=document.getElementById('hv-bgctl').getBoundingClientRect();
  var r2={x:Math.round(c2.x),y:Math.round(c2.y),w:Math.round(c2.width),h:Math.round(c2.height)};
  var hit=document.elementFromPoint(r1.x+3, r1.y+3);
  return { r1,r2, hitCtl: !!hit && !!hit.closest && !!hit.closest('#hv-bgctl'), pe:getComputedStyle(document.getElementById('hv-bgctl')).pointerEvents };
}`);
ok("9_ctl_stable", ctl.r1.x === ctl.r2.x && ctl.r1.y === ctl.r2.y && ctl.r1.w === ctl.r2.w && ctl.hitCtl && ctl.r1.w < 200 && ctl.r1.h < 40, ctl);

// 10. 鍵盤／點擊主頁鈕不受影響：hv-map 可撳開地圖，再 reload 返主頁
const nav = await ev("() => { document.getElementById('hv-map').click(); return { map: !!document.querySelector('#mapview.open'), home: __t.homeOpen() }; }");
ok("10_home_btn_ok", nav.map === true && nav.home === false, nav);

// 11. 截圖：before＝靜態態（隱藏控件模擬舊貌）；after＝A 態
await page.reload(); await page.waitForLoadState("domcontentloaded"); await wait(800);
await ev("() => { window.__rmBg.setMode('S'); }");
await wait(300);
await ev("() => { document.getElementById('hv-bgctl').style.visibility='hidden'; }");
const szB = await shot("bg_before.png");
await ev("() => { document.getElementById('hv-bgctl').style.visibility=''; window.__rmBg.setMode('A'); window.__rmBg.setFx(true,true); }");
await wait(1200);
const szA = await shot("bg_after.png");
ok("11_shots", szB > 10000 && szA > 10000, { before: szB, after: szA });

// 收尾：清 rm45bg，令合約測試回預設 A 態
await ev("() => localStorage.removeItem('rm45bg')");
const fails = Object.keys(R).filter((k) => !R[k].ok);
console.log(JSON.stringify({ pass: Object.keys(R).length - fails.length, total: Object.keys(R).length, fails, R }, null, 1));
process.exit(fails.length ? 1 : 0);
