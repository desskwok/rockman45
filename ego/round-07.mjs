// P3 驗收 round-07：三項對戰修復（兩級傷害／充能提示／護盾視覺／射程格5／help／零error）
// 慣例照 round-06：taskSpace/task.page/ev=arrow+"("+s+")()"、CDP keyboard、task.finish({keep:[]})
const task = await taskSpace("p3-accept-r7-" + Date.now());
const page = task.page("p1");
const R = {};
const ok = (n, c, extra) => { R[n] = { ok: !!c, extra: extra === undefined ? "" : extra }; };
const ev = (s) => page.evaluate("(" + s + ")()");
const key = async (k, code, vk) => {
  await page.cdp("Input.dispatchKeyEvent", { type: "keyDown", key: k, code: code, windowsVirtualKeyCode: vk });
  await page.cdp("Input.dispatchKeyEvent", { type: "keyUp", key: k, code: code, windowsVirtualKeyCode: vk });
};
const reload = async () => { await page.reload(); await page.waitForLoadState("domcontentloaded"); await page.waitForTimeout(300);  await ev("() => __t.startBattle()"); await ev("() => __t.setAuto(false)"); }; // P7a：boot 唔再自動開戰，reload 後補開局（零改斷言）；B-fix2：reload 後重新隔離自動攻擊
const hurtECount = () => ev("() => __t.log().filter(function(x){return x.type==='hurtE';}).length");
const lastOf = (type) => ev("() => { var L=__t.log().filter(function(x){return x.type==='" + type + "';}); return L.length?L[L.length-1]:null; }");

await page.goto("http://localhost:8000/");
await page.waitForLoadState("domcontentloaded");
await page.waitForTimeout(300);
await ev("() => __t.startBattle()"); // P7a：主頁開局，測試統一開戰
await ev("() => __t.setAuto(false)"); // B-fix2：隔離自動攻擊（每 ~0.7s poseShoot 會擾亂立繪／節拍斷言）

// 統一由 met 開局（restart 會 chargeStart=now）
await ev("() => __t.setOpp('met')");
await page.waitForTimeout(350);
const setup = await ev("() => ({ defId: __t.state().e.defId, eC: __t.state().e.c, ready: __t.state().chargeReady })");

// 1. 兩級傷害：唔信 buster event 嘅 dmg，改驗敵 HP 差（10／40）＋hurtE 真命中
const ehp = () => ev("() => __t.state().e.hp");
const aimAtEnemy = "() => { var s=__t.state(); __t.setPos({c:4,r:s.e.r},{c:5,r:s.e.r}); }";
const hpAfterShot = null; // (已棄用：時序搬入頁內，見 shootNormal/shootCharged)
// FLAKY-FIX（加壓防護）：射擊→量度成個時序搬入頁面內一次 evaluate，用頁面自己嘅 setTimeout/Date.now()
// 控制充能 gap，完全避開 CDP RTT（加壓下最壞 850ms/次）干擾 1500ms 門檻；等命中亦改頁內輪詢。
// 斷言值 10/40、last.dmg 完全不變。
const waitMs = (ms) => page.waitForTimeout(ms);
const pollHit = "var last = null;"
  + " for (var j = 0; j < 300; j++) { var L = __t.log();"
  + " for (var m = L.length - 1; m >= n1; m--) { if (L[m] && L[m].type === 'hurtE') { last = L[m]; break; } }"
  + " if (last) break; await wait(10); }";
// 10 傷：射一發重設充能 → 頁內等 760ms（齡 760 < 1500，必 10 傷）→ 量度發
const shootNormal = () => ev("async () => {"
  + " var wait = function(ms){ return new Promise(function(r){ setTimeout(r, ms); }); };"
  + " var fired = false;"
  + " for (var i = 0; i < 300 && !fired; i++) { var n0 = __t.log().length; __t.fireBuster(); if (__t.log().length > n0) fired = true; else await wait(10); }" // game.js:3570 wrapper 冇返值 → 用 log 增量判斷有冇射出
  + " if (!fired) return { err: 'reset-blocked' };"
  + " await wait(760);" // 頁內等待（零 RTT）：充能僅 760ms
  + " var h = __t.state().e.hp, same = 0;" // 等重設發落地（hp 穩定）先量，免佢計入 d1
  + " for (var k = 0; k < 100 && same < 3; k++) { var h2 = __t.state().e.hp; if (h2 === h) same++; else { same = 0; h = h2; } await wait(30); }"
  + " var s = __t.state(); __t.setPos({c:4,r:s.e.r},{c:5,r:s.e.r});"
  + " var before = __t.state().e.hp, n1 = __t.log().length;"
  + " __t.fireBuster(); if (__t.log().length <= n1) return { err: 'shot-blocked' };" // 同上：用 log 增量驗證真係射出
  + pollHit
  + " return { before: before, after: __t.state().e.hp, last: last }; }");
// 40 傷：頁內等到滿氣先射
const shootCharged = () => ev("async () => {"
  + " var wait = function(ms){ return new Promise(function(r){ setTimeout(r, ms); }); };"
  + " for (var i = 0; i < 400 && !__t.state().chargeReady; i++) await wait(10);" // 等滿氣（含過 CD），最多 4s
  + " if (!__t.state().chargeReady) return { err: 'not-ready' };"
  + " var s = __t.state(); __t.setPos({c:4,r:s.e.r},{c:5,r:s.e.r});"
  + " var before = __t.state().e.hp, n1 = __t.log().length;"
  + " __t.fireBuster(); if (__t.log().length <= n1) return { err: 'shot-blocked' };" // game.js:3570 wrapper 冇返值 → 用 log 增量
  + pollHit
  + " return { before: before, after: __t.state().e.hp, last: last }; }");
// 先射一發重置充能計時（任何傷害），等 0.75s（>CD 0.7s）再射 → 充能只有 0.75s → 必為 10 傷
await ev(aimAtEnemy);
await ev("() => __t.fireBuster()");
let d1 = 0, r1 = null;
for (let a = 0; a < 6 && d1 !== 10; a++) {
  r1 = await shootNormal(); // 頁內受控：重設→等760ms→量度發，CDP 延遲影響唔到充能 gap
  if (r1 && r1.before !== undefined) d1 = r1.before - r1.after; // err 時 d1 保持 0 → 重試
}
let d2 = 0, r2 = null;
for (let a = 0; a < 6 && d2 !== 40; a++) {
  r2 = await shootCharged(); // 頁內等 chargeReady===true 先射，唔靠固定 1650ms
  if (r2 && r2.before !== undefined) d2 = r2.before - r2.after;
}
ok("1_兩級傷害", d1 === 10 && d2 === 40 &&
  r1 && r1.last && r1.last.dmg === 10 && r2 && r2.last && r2.last.dmg === 40,
  JSON.stringify({ setup, r1, r2, d1, d2 }));


// 2. 充能提示：射後 tip「充能中」＋玩家格 .charge；1.5s 後 tip「集氣完成」、格 charge 消失
await reload();
await page.waitForTimeout(150);
await ev("() => __t.setAuto(false)"); // B 自動攻擊：本項驗手動充能節奏，先閂自動
await ev("() => __t.fireBuster()");
await page.waitForTimeout(150);
const tipA = await ev("() => ({ tip: document.getElementById('charge-tip').textContent, chargeCells: document.querySelectorAll('.cell.charge').length, ready: __t.state().chargeReady })");
await page.waitForTimeout(1650);
const tipB = await ev("() => ({ tip: document.getElementById('charge-tip').textContent, chargeCells: document.querySelectorAll('.cell.charge').length, ready: __t.state().chargeReady })");
ok("2_充能提示", tipA.tip.indexOf("充能中") >= 0 && tipA.chargeCells >= 1 && tipA.ready === false &&
  tipB.tip.indexOf("集氣完成") >= 0 && tipB.chargeCells === 0 && tipB.ready === true,
  JSON.stringify({ tipA, tipB }));
await ev("() => __t.setAuto(true)"); // B 自動攻擊：還原

// 3. 護盾視覺：出 barrier → .navi.player.shielded ＋ .cell.shielded；擋完／清掉 → 兩者即時冇
await key("r", "KeyR", 82);
await page.waitForTimeout(300);
await ev("() => __t.setHand(['barrier'])");
await page.waitForTimeout(80);
await key("1", "Digit1", 49);
await key("x", "KeyX", 88);
await page.waitForTimeout(250);
const shOn = await ev("() => ({ navi: document.querySelector('.navi.player').classList.contains('shielded'), cellShielded: document.querySelectorAll('.cell.shielded').length, st: __t.state().shield })");
let consumed = false, shOff = null, blockedLog = null;
// 只認 shieldOn 之後第一個 hurtP：護盾一定擋「下一擊」，唔認全 log 最後一條
// （1800ms 自動開火可能喺 1200ms 等待窗再中一發真傷，會蓋住 block log → 固有 race）
const blockAfterShieldOn = () => ev("() => { var L=__t.log(), i=-1, k, j; for (k=L.length-1;k>=0;k--) { if (L[k].type==='shieldOn') { i=k; break; } } if (i<0) return null; for (j=i+1;j<L.length;j++) { if (L[j].type==='hurtP') return L[j]; } return null; }");
for (let a = 0; a < 7 && !consumed; a++) {
  await ev("() => { var s=__t.state(); var er=(s.p.r+1)%3; __t.setPos({c:4,r:s.p.r},{c:5,r:er}); __t.forceFire(s.p.r); }");
  await page.waitForTimeout(1200);
  consumed = !(await ev("() => __t.state().shield"));
}
if (consumed) {
  await page.waitForTimeout(80);
  shOff = await ev("() => ({ navi: document.querySelector('.navi.player').classList.contains('shielded'), cellShielded: document.querySelectorAll('.cell.shielded').length })");
  blockedLog = await blockAfterShieldOn();
}
ok("3_護盾視覺", shOn.navi === true && shOn.cellShielded >= 1 && shOn.st === true &&
  consumed === true && shOff && shOff.navi === false && shOff.cellShielded === 0 &&
  blockedLog && blockedLog.blocked === true,
  JSON.stringify({ shOn, consumed, shOff, blockedLog }));

// 4. 射程格5：同行（敵 c=5）→ 有 hurtE；異行 → 冇 hurtE、有 shotMissRow
await key("r", "KeyR", 82);
await page.waitForTimeout(300);
let rangeHit = null;
for (let a = 0; a < 6 && !rangeHit; a++) {
  const before = await hurtECount();
  await ev("() => { var s=__t.state(); __t.setPos({c:4,r:s.e.r},{c:5,r:s.e.r}); __t.fireBuster(); }");
  await page.waitForTimeout(400);
  const after = await hurtECount();
  if (after > before) rangeHit = await lastOf("hurtE");
  else await page.waitForTimeout(450);
}
let missSeen = null;
for (let a = 0; a < 6 && !missSeen; a++) {
  const before = await hurtECount();
  await ev("() => { __t.clearLog(); var s=__t.state(); __t.setPos({c:4,r:s.p.r},{c:5,r:(s.p.r+1)%3}); __t.fireBuster(); }");
  await page.waitForTimeout(450);
  const after = await hurtECount();
  if (after === before) {
    const sm = await lastOf("shotMissRow");
    const tl = await lastOf("tail");
    if (sm || tl) missSeen = { sm, tl };
  } else {
    await page.waitForTimeout(350);
  }
}
ok("4_射程格5", rangeHit && rangeHit.dmg >= 10 && rangeHit.eC === 5 &&
  missSeen && missSeen.sm && missSeen.sm.eRow !== missSeen.sm.row,
  JSON.stringify({ rangeHit, missSeen }));

// 5. help 文案：含「0.7」同「1.5 秒」
const helpTxt = await ev("() => document.querySelector('.help').textContent");
ok("5_help文案", helpTxt.indexOf("0.7") >= 0 && helpTxt.indexOf("1.5 秒") >= 0,
  JSON.stringify({ snippet: helpTxt.replace(/\s+/g, " ").slice(0, 160) }));

// 6. 零 console error
const errs = await ev("() => window.__errs || 0");
ok("6_零error", errs === 0, JSON.stringify({ errs }));

const pass = Object.values(R).filter(x => x.ok).length;
console.log(JSON.stringify({ pass, total: Object.keys(R).length, R }, null, 1));
try { await task.finish({ keep: ["p1"] }); } catch (e) { console.log("finish warn:", String(e).slice(0, 200)); }
