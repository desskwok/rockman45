import fs from "fs";
const LOG = "C:/Users/kwoky/Temp/rockman45/ego/_shadow_accept.log";
fs.writeFileSync(LOG, "");
const log = (s) => { fs.appendFileSync(LOG, s + "\n"); console.log(s); };

const task = await taskSpace("shadow-acc-" + Date.now());
const page = task.page("p1");
const ev = (s) => page.evaluate("(" + s + ")()");
const eva = (s) => page.evaluate("(" + s + ")()");
const wait = (ms) => page.waitForTimeout(ms);
const R = [];
const ok = (n, c, x) => { R.push({ n, ok: !!c, x }); log((c ? "PASS " : "FAIL ") + n + "  " + JSON.stringify(x)); };

// ---- network capture (404 檢查) ----
const sess = globalThis.__egoSession;
await page.cdp("Network.enable", {});
const net = [];
sess.ws.addEventListener("message", (m) => {
  try {
    const j = JSON.parse(m.data);
    if (j.method === "Network.responseReceived") {
      net.push({ url: j.params.response.url, status: j.params.response.status });
    }
  } catch (e) {}
});

await page.cdp("Emulation.setDeviceMetricsOverride", { width: 390, height: 780, deviceScaleFactor: 1, mobile: true });
await page.goto("http://localhost:8000/");
await page.waitForLoadState("complete"); await wait(300);

// ---- 改存檔設 shadow（授權） ----
const saved = await ev("() => localStorage.getItem('rm45save')");
await ev(`() => {
  var s = JSON.parse(localStorage.getItem('rm45save') || 'null');
  if (!s || !s.progress || !s.progress.opponents) {
    // 若無存檔，初始化最小結構（loadGame 會補齊）
    s = s || {}; s.progress = s.progress || {}; s.progress.opponents = {};
  }
  s.progress.opponents.current = 'shadow';
  s.progress.opponents.cleared = ['met','guts','quick'];
  localStorage.setItem('rm45save', JSON.stringify(s));
}`);
await page.reload(); await page.waitForLoadState("complete"); await wait(400);
const st0 = await ev("() => __t.state()");
log("start state: " + JSON.stringify(st0));
await ev("() => __t.startBattle()"); await wait(400);
await ev("() => __t.clearTimers()"); // 凍結 enemyAI/enemyFire，量測確定
await wait(120);

const st = await ev("() => __t.state()");
ok("0 開戰對手＝shadow", st.e && st.e.defId === "shadow", st.e);

// ---- 1. idle ----
const idle = await ev(`() => {
  var navi = document.querySelector('.navi.enemy');
  var img = navi && navi.querySelector('img.spr-shadow');
  return { cls: navi ? navi.className : null,
    src: img ? (img.getAttribute('src')||'') : null,
    disp: img ? getComputedStyle(img).display : null };
}`);
ok("1 IDLE idel圖+has-sprite+顯示", idle.cls && /has-sprite/.test(idle.cls) && /shadow_idle\.png$/.test(idle.src) && idle.disp === "block", idle);

// ---- 2. attack 350ms ±100 ----
const atk = await eva(`() => new Promise(function(res){
  var img = document.querySelector('.navi.enemy img.spr-shadow');
  var t0 = performance.now(); var onset = null;
  __t.forceEnemyFire();
  function tick(){
    var s = img ? (img.getAttribute('src')||'') : '';
    var isAtk = s.indexOf('shadow_attack') >= 0;
    if (onset === null && isAtk) onset = performance.now();
    if (onset !== null && !isAtk) { res({ durMs: Math.round(performance.now()-onset), onsetMs: Math.round(onset-t0) }); return; }
    if (performance.now()-t0 > 1500) { res({ timeout:true, src:s }); return; }
    requestAnimationFrame(tick);
  }
  requestAnimationFrame(tick);
})`);
ok("2 ATTACK 350ms±100 窗＋回落", atk.durMs != null && Math.abs(atk.durMs - 350) <= 100, atk);

// ---- 3. player 格零影響 ----
const pz = await ev(`() => {
  var pn = document.querySelector('.navi.player');
  var pimg = pn && pn.querySelector('img.spr-shadow');
  var anyHs = document.querySelectorAll('.navi.has-sprite').length;
  return { pCls: pn ? pn.className : null,
    pImgDisp: pimg ? getComputedStyle(pimg).display : 'noimg',
    hasSpriteNonEnemy: document.querySelectorAll('.navi.has-sprite:not(.enemy)').length,
    hasSpriteTotal: anyHs, enemyCount: document.querySelectorAll('.navi.enemy').length };
}`);
ok("3 玩家格零影響（無 has-sprite／img 隱藏）", !/has-sprite/.test(pz.pCls) && pz.pImgDisp === "none" && pz.hasSpriteNonEnemy === 0 && pz.hasSpriteTotal === 1 && pz.enemyCount === 1, pz);

// ---- 4. hit 450ms ±100（打真彈） ----
const hit = await eva(`() => new Promise(function(res){
  var img = document.querySelector('.navi.enemy img.spr-shadow');
  var st = __t.state();
  __t.setPos({ c: Math.max(0, st.e.c - 2), r: st.e.r }, null);
  var t0 = performance.now(); var onset = null;
  __t.fireBuster();
  function tick(){
    var s = img ? (img.getAttribute('src')||'') : '';
    var isHit = s.indexOf('shadow_hit') >= 0;
    if (onset === null && isHit) onset = performance.now();
    if (onset !== null && !isHit) { res({ durMs: Math.round(performance.now()-onset), flightMs: Math.round(onset-t0) }); return; }
    if (performance.now()-t0 > 3000) { res({ timeout:true, src:s }); return; }
    requestAnimationFrame(tick);
  }
  requestAnimationFrame(tick);
})`);
ok("4 HIT 450ms±100 窗", hit.durMs != null && Math.abs(hit.durMs - 450) <= 100, hit);

// ---- 5. 尺寸對齊 baseline（320/390/414） ----
async function measure(w) {
  await page.cdp("Emulation.setDeviceMetricsOverride", { width: w, height: 780, deviceScaleFactor: 1, mobile: true });
  await wait(180);
  return await ev(`() => {
    var navi = document.querySelector('.navi.enemy');
    var img = navi && navi.querySelector('img.spr-shadow');
    var pn = document.querySelector('.navi.player');
    if (!img || !pn || !navi) return { err: 'missing' };
    var a = img.getBoundingClientRect(), b = pn.getBoundingClientRect();
    // 量 CSS 機甲腳底：has-sprite 會 display:none 咗 > i，暫時移除讀完即還原（唔影響最終狀態）
    var hadHs = /has-sprite/.test(navi.className);
    if (hadHs) navi.classList.remove('has-sprite');
    var legR = navi.querySelector('.sp-leg.r').getBoundingClientRect();
    if (hadHs) navi.classList.add('has-sprite');
    return { imgH: Math.round(a.height), pH: Math.round(b.height), legBottom: Math.round(legR.bottom * 100) / 100,
      ratio: Math.round(a.height / b.height * 1000) / 1000,
      bottomDiff: Math.round((a.bottom - legR.bottom) * 100) / 100 };
  }`);
}
for (const w of [320, 390, 414]) {
  const m = await measure(w);
  ok("5." + w + " 尺寸對齊（高比±0.1、腳底diff≤2px vs .sp-leg.r）", m && !m.err && Math.abs(m.ratio - 1) <= 0.1 && Math.abs(m.bottomDiff) <= 2, { w, ...m });
}
await page.cdp("Emulation.setDeviceMetricsOverride", { width: 390, height: 780, deviceScaleFactor: 1, mobile: true });
await wait(150);

// ---- 9. hit 窗內 forceEnemyFire 仍 shadow_hit（hit 優先於 attack） ----
const hitPri = await eva(`() => new Promise(function(res){
  var img = document.querySelector('.navi.enemy img.spr-shadow');
  var st = __t.state();
  __t.setPos({ c: Math.max(0, st.e.c - 2), r: st.e.r }, null);
  var t0 = performance.now(); var fired = false;
  __t.fireBuster();
  function tick(){
    var s = img ? (img.getAttribute('src')||'') : '';
    if (!fired && s.indexOf('shadow_hit') >= 0) {
      fired = true;
      __t.forceEnemyFire(); // 喺 hit 窗內開火，理應維持 hit
      setTimeout(function(){
        var s2 = img ? (img.getAttribute('src')||'') : '';
        res({ duringHit: s2, stillHit: s2.indexOf('shadow_hit') >= 0 });
      }, 60);
      return;
    }
    if (performance.now() - t0 > 2500) { res({ timeout: true, src: s }); return; }
    requestAnimationFrame(tick);
  }
  requestAnimationFrame(tick);
})`);
ok("9 hit 窗內 forceEnemyFire 仍 shadow_hit", hitPri.stillHit === true, hitPri);

// ---- 6. 死亡定格 hit ----
await ev("() => __t.killEnemy()");
await wait(700);
const death = await ev(`() => {
  var navi = document.querySelector('.navi.enemy');
  var img = navi && navi.querySelector('img.spr-shadow');
  return { src: img ? (img.getAttribute('src')||'') : null,
    disp: img ? getComputedStyle(img).display : null,
    over: document.getElementById('overlay').classList.contains('show') };
}`);
ok("6 死亡定格 hit 圖（render 停仍見 hit）", /shadow_hit\.png$/.test(death.src) && death.disp === "block", death);

// ---- 7. 無 404（shadow_*.png 全 200、localhost 無 >=400） ----
const shadowReqs = net.filter(r => /shadow_(idle|attack|hit)\.png/.test(r.url));
const badLocal = net.filter(r => r.status >= 400 && /localhost:8000/.test(r.url));
const uniqShadow = {};
shadowReqs.forEach(r => { uniqShadow[r.url.split('?')[0]] = r.status; });
ok("7 無404：三張影子圖全200", Object.keys(uniqShadow).length === 3 && Object.values(uniqShadow).every(s => s === 200), { shadow: uniqShadow, badLocal: badLocal.map(b=>b.url+"("+b.status+")") });

// ---- 8. 非 shadow 對手：enemy 照 CSS sprite（無 has-sprite、img 隱藏） ----
await ev(`() => {
  var s = JSON.parse(localStorage.getItem('rm45save') || '{}');
  s.progress = s.progress || {}; s.progress.opponents = s.progress.opponents || {};
  s.progress.opponents.current = 'met'; s.progress.opponents.cleared = [];
  localStorage.setItem('rm45save', JSON.stringify(s));
}`);
await page.reload(); await page.waitForLoadState("complete"); await wait(400);
await ev("() => __t.startBattle()"); await wait(350);
const nonShadow = await ev(`() => {
  var navi = document.querySelector('.navi.enemy');
  var img = navi && navi.querySelector('img.spr-shadow');
  return { defId: __t.state().e.defId, cls: navi ? navi.className : null,
    imgDisp: img ? getComputedStyle(img).display : 'noimg',
    hasSpriteTotal: document.querySelectorAll('.navi.has-sprite').length };
}`);
ok("8 非shadow：無has-sprite、img隱藏、照CSS sprite", nonShadow.defId === "met" && !/has-sprite/.test(nonShadow.cls) && nonShadow.imgDisp === "none" && nonShadow.hasSpriteTotal === 0, nonShadow);

// ---- 10. 唔 reload：setOpp met→shadow 驗 has-sprite 無殘留 ----
await ev("() => __t.setOpp('shadow')"); await wait(350);
const backShadow = await ev(`() => {
  var navi = document.querySelector('.navi.enemy');
  var img = navi && navi.querySelector('img.spr-shadow');
  return { defId: __t.state().e.defId, cls: navi ? navi.className : null,
    src: img ? (img.getAttribute('src')||'') : null,
    hs: document.querySelectorAll('.navi.has-sprite').length,
    disp: img ? getComputedStyle(img).display : null };
}`);
await ev("() => __t.setOpp('met')"); await wait(350);
const backMet = await ev(`() => {
  var navi = document.querySelector('.navi.enemy');
  var img = navi && navi.querySelector('img.spr-shadow');
  return { defId: __t.state().e.defId, cls: navi ? navi.className : null,
    imgDisp: img ? getComputedStyle(img).display : null,
    hs: document.querySelectorAll('.navi.has-sprite').length };
}`);
ok("10 唔reload setOpp met→shadow 無殘留",
  backShadow.defId === 'shadow' && /has-sprite/.test(backShadow.cls) && /shadow_idle\.png$/.test(backShadow.src) && backShadow.hs === 1 && backShadow.disp === 'block' &&
  backMet.defId === 'met' && !/has-sprite/.test(backMet.cls) && backMet.hs === 0 && backMet.imgDisp === 'none',
  { backShadow, backMet });

// ---- 11. 慢網：載入前唔空白（未 load 唔加 has-sprite 斬機甲） ----
await ev(`() => { var s = JSON.parse(localStorage.getItem('rm45save') || '{}'); s.progress = s.progress || {}; s.progress.opponents = s.progress.opponents || {}; s.progress.opponents.current = 'shadow'; localStorage.setItem('rm45save', JSON.stringify(s)); }`);
await page.cdp("Network.setCacheDisabled", { cacheDisabled: true });
await page.cdp("Network.emulateNetworkConditions", { offline: false, latency: 1200, downloadThroughput: 10 * 1024 * 1024, uploadThroughput: 10 * 1024 * 1024 });
await page.reload(); await page.waitForLoadState("complete"); await wait(200);
const slow = await ev(`() => {
  __t.startBattle();
  var navi = document.querySelector('.navi.enemy');
  var img = navi && navi.querySelector('img.spr-shadow');
  var loaded = !!(img && img.complete && img.naturalWidth > 0);
  var hs = !!(navi && /has-sprite/.test(navi.className));
  var disp = navi ? getComputedStyle(navi).display : null;
  return { loaded: loaded, hasSprite: hs, naviDisp: disp,
    blank: hs && !loaded,               // 斬機甲但圖未 load ＝ 空白
    cellBlank: disp === 'none' && !hs }; // 連機甲都隱形 ＝ 空白
}`);
ok("11 慢網載入前唔空白（has-sprite 只在圖載好先加）", slow.blank === false && slow.cellBlank === false, slow);
await page.cdp("Network.emulateNetworkConditions", { offline: false, latency: 0, downloadThroughput: -1, uploadThroughput: -1 });
await page.cdp("Network.setCacheDisabled", { cacheDisabled: false });

// 還原存檔
await ev(`() => { var o = ${JSON.stringify(saved)}; if (o === null) localStorage.removeItem('rm45save'); else localStorage.setItem('rm45save', o); }`);

const pass = R.filter(x => x.ok).length;
log("");
log("SUMMARY pass=" + pass + "/" + R.length);
log("fails=" + JSON.stringify(R.filter(x => !x.ok)));
fs.writeFileSync("C:/Users/kwoky/Temp/rockman45/ego/_shadow_accept_result.json", JSON.stringify({ pass, total: R.length, R }, null, 1));
task.finish();
