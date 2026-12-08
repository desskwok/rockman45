// P3 驗收 round-06（修正版）：evaluate 需用 IIFE，keyboard 用 CDP，cap 數量按 index.html 實際 API
const task = await taskSpace("p3-accept-r6-" + Date.now());
const page = task.page("p1");
const R = {};
const ok = (n, c, extra) => { R[n] = { ok: !!c, extra: extra === undefined ? "" : extra }; };
const ev = (s) => page.evaluate("(" + s + ")()");
const clickTbar = (label) => ev("() => { var b=[...document.querySelectorAll('#touchbar button')].filter(function(x){return x.textContent.trim()==='" + label + "';})[0]; if(!b) return false; b.click(); return true; }");
// P8 A.4：戰鬥中 UI 入口被 state guard 擋（touchbar 亦只剩 3 粒）；測試用 test-only force 入口維持原斷言
const openOppUI = () => ev("() => __t.openOpp(true) === true");
const openDeckUI = () => ev("() => __t.openDeck(true) === true");
const key = async (k, code, vk) => {
  await page.cdp("Input.dispatchKeyEvent", { type: "keyDown", key: k, code: code, windowsVirtualKeyCode: vk });
  await page.cdp("Input.dispatchKeyEvent", { type: "keyUp", key: k, code: code, windowsVirtualKeyCode: vk });
};
const reload = async () => { await page.reload(); await page.waitForLoadState("domcontentloaded"); await page.waitForTimeout(250);  await ev("() => __t.startBattle()"); }; // P7a：boot 唔再自動開戰，reload 後補開局（零改斷言）

await page.goto("http://localhost:8000/");
await page.waitForLoadState("domcontentloaded");
await ev("() => __t.startBattle()"); // P7a：主頁開局，測試統一開戰

// 1. 舊檔 boot 補 progress.opponents 落盤
const v1raw = JSON.stringify({ v:1, created:1, updated:1, profile:{name:"Rock"},
  collection:{owned:{cannon:5,wide:5,bomb:5,recover:5,widesword:4,spread:4,homing:4,barrier:4}, deck:[]},
  progress:{map:{current:"start",cleared:[]}, quests:{active:[],done:[]}, rewards:[]},
  tournament:{active:null,history:[]}, economy:{zenny:0,shards:0} });
await ev("() => localStorage.setItem('rm45save', " + JSON.stringify(v1raw) + ")");
await reload();
const s1 = await ev("() => { var s=__t.load(); var o=s.progress && s.progress.opponents; var raw=null; try { raw=JSON.parse(localStorage.getItem('rm45save')).progress.opponents || null; } catch(e){} return { cur: o&&o.current, clr: o&&o.cleared, rawCur: raw&&raw.current, errs: window.__errs||0 }; }");
ok("1_migration", s1.cur === "met" && Array.isArray(s1.clr) && s1.rawCur === "met" && s1.errs === 0, JSON.stringify(s1));

// 2. current="xyz" fallback Met 唔死
await ev("() => { var s=__t.load(); s.progress.opponents.current='xyz'; localStorage.setItem('rm45save', JSON.stringify(s)); }");
await reload();
const s2 = await ev("() => ({ defId: __t.state().e.defId, maxHp: __t.state().e.maxHp, errs: window.__errs||0 })");
ok("2_fallback", s2.defId === "met" && s2.maxHp === 800 && s2.errs === 0, JSON.stringify(s2));

// 3. 揀對手頁：4 卡、3 鎖；點鎖卡( guts )無效；點 met 高亮＋上場啟用
await openOppUI();
await page.waitForTimeout(200);
const s3 = await ev("() => { var cs=[...document.querySelectorAll('#ov-list .ov-card')]; return { n: cs.length, locked: cs.filter(function(c){return c.classList.contains('locked');}).map(function(c){return c.dataset.id;}), sel: cs.filter(function(c){return c.classList.contains('sel');}).map(function(c){return c.dataset.id;}), goDis: document.getElementById('ov-go').disabled }; }");
const lockClick = await ev("() => { var c=[...document.querySelectorAll('#ov-list .ov-card')].filter(function(c){return c.dataset.id==='guts';})[0]; if(!c) return 'noCard'; c.click(); var cs=[...document.querySelectorAll('#ov-list .ov-card')]; return { selGuts: cs.filter(function(x){return x.dataset.id==='guts'&&x.classList.contains('sel');}).length, goDis: document.getElementById('ov-go').disabled }; }");
const metPick = await ev("() => { var c=[...document.querySelectorAll('#ov-list .ov-card')].filter(function(c){return c.dataset.id==='met';})[0]; c.click(); var cs=[...document.querySelectorAll('#ov-list .ov-card')]; return { selMet: cs.filter(function(x){return x.dataset.id==='met'&&x.classList.contains('sel');}).length, goDis: document.getElementById('ov-go').disabled }; }");
ok("3_oppview", s3.n === 4 && s3.locked.length === 3 && s3.locked.indexOf("guts") >= 0 &&
   lockClick.selGuts === 0 && lockClick.goDis === true && metPick.selMet === 1 && metPick.goDis === false,
   JSON.stringify({ s3, lockClick, metPick }));

// 4. met 上場
await ev("() => document.getElementById('ov-go').click()");
await page.waitForTimeout(300);
const s4 = await ev("() => ({ defId: __t.state().e.defId, maxHp: __t.state().e.maxHp, label: document.getElementById('e-hp-label').textContent, oppClosed: !document.getElementById('oppview').classList.contains('open'), cur: __t.oppCurrent() })");
ok("4_met", s4.defId === "met" && s4.maxHp === 800 && s4.label === "Met" && s4.oppClosed === true && s4.cur === "met", JSON.stringify(s4));

// 4b 預備：贏 met（解鎖 guts），再 R 收 overlay
await ev("() => __t.killEnemy()");
await page.waitForTimeout(250);
const prepWin = await ev("() => ({ cleared: __t.load().progress.opponents.cleared, nextShown: getComputedStyle(document.getElementById('ov-next')).display !== 'none' })");
await key("r", "KeyR", 82);
await page.waitForTimeout(250);

// 5. guts 上場：maxHp 1400、label GutsMan、hp-bottom 分母
await openOppUI();
await page.waitForTimeout(200);
const gutsPick = await ev("() => { var cs=[...document.querySelectorAll('#ov-list .ov-card')]; var g=cs.filter(function(c){return c.dataset.id==='guts';})[0]; var lockedNow = cs.filter(function(c){return c.classList.contains('locked');}).map(function(c){return c.dataset.id;}); g.click(); var cs2=[...document.querySelectorAll('#ov-list .ov-card')]; return { lockedNow: lockedNow, selGuts: cs2.filter(function(x){return x.dataset.id==='guts'&&x.classList.contains('sel');}).length, goDis: document.getElementById('ov-go').disabled }; }");
await ev("() => document.getElementById('ov-go').click()");
await page.waitForTimeout(300);
const s5 = await ev("() => ({ defId: __t.state().e.defId, maxHp: __t.state().e.maxHp, label: document.getElementById('e-hp-label').textContent, bottom: document.getElementById('hp-bottom').textContent, ehp: document.getElementById('e-hp-text').textContent, cur: __t.oppCurrent(), errs: window.__errs||0 })");
ok("5_guts", gutsPick.selGuts === 1 && gutsPick.goDis === false && s5.defId === "guts" && s5.maxHp === 1400 &&
   s5.label === "GutsMan" && s5.bottom.indexOf("1400") >= 0 && s5.ehp.indexOf("1400 / 1400") >= 0 && s5.errs === 0,
   JSON.stringify({ gutsPick, prepWin: prepWin.cleared, s5 }));

// 6. aim playerRow：guts 開火，彈行 = 玩家行（重試最多 3 輪，每輪等一次開火 2000ms）
let aimSnap = null, aimOk = false, attempts = 0;
const snapProj = () => ev("() => { var els=[...document.querySelectorAll('.proj.enemy')]; var cell=document.querySelector('.cell'); var h=cell?cell.getBoundingClientRect().height:1; var rows=els.map(function(el){ var t=parseFloat(el.style.top)||0; return Math.round((t-h/2)/h); }); var st=__t.state(); return { n: st.projs, pRow: st.p.r, rows: rows }; }");
while (attempts < 3 && !aimOk) {
  attempts++;
  await key("r", "KeyR", 82); // 清彈、重新開局
  await page.waitForTimeout(150);
  await ev("() => __t.setPos({c:0,r:2},{c:5,r:0})");
  const deadline = Date.now() + 4000;
  while (Date.now() < deadline) {
    const snap = await snapProj();
    if (snap.rows.length > 0) { aimSnap = snap; aimOk = snap.rows.indexOf(snap.pRow) >= 0; break; }
    await page.waitForTimeout(80);
  }
}
ok("6_aim_playerrow", aimOk, JSON.stringify({ aimSnap, attempts }));

// 6b forceFire(2)：指行 spawn 成功、新彈行 = 2
await key("r", "KeyR", 82);
await page.waitForTimeout(150);
const s6b = await ev("() => { var c0=__t.state().projs; var n=__t.forceFire(2); var els=[...document.querySelectorAll('.proj.enemy')]; var cell=document.querySelector('.cell'); var h=cell?cell.getBoundingClientRect().height:1; var rows=els.map(function(el){ var t=parseFloat(el.style.top)||0; return Math.round((t-h/2)/h); }); return { c0:c0, n:n, rows:rows }; }");
ok("6b_forcerow", s6b.n >= 1 && s6b.rows.indexOf(2) >= 0, JSON.stringify(s6b));

// 7. 贏：overlay 兩鈕、cleared 落盤、touchbar pointerEvents none
await ev("() => { __t.forceFire(); __t.killEnemy(); }");
await page.waitForTimeout(300);
const s7 = await ev("() => ({ show: document.getElementById('overlay').classList.contains('show'), next: getComputedStyle(document.getElementById('ov-next')).display !== 'none', again: getComputedStyle(document.getElementById('ov-again')).display !== 'none', cleared: __t.load().progress.opponents.cleared, tb: document.getElementById('touchbar').style.pointerEvents, errs: window.__errs||0 })");
ok("7_win_overlay", s7.show === true && s7.next && s7.again && s7.cleared.indexOf("guts") >= 0 && s7.cleared.indexOf("met") >= 0 && s7.tb === "none" && s7.errs === 0, JSON.stringify(s7));

// 8. 下一個 → current=quick、touchbar 恢復、零 error
await ev("() => document.getElementById('ov-next').click()");
await page.waitForTimeout(350);
const s8 = await ev("() => ({ cur: __t.oppCurrent(), defId: __t.state().e.defId, maxHp: __t.state().e.maxHp, tb: document.getElementById('touchbar').style.pointerEvents, show: document.getElementById('overlay').classList.contains('show'), errs: window.__errs||0 })");
ok("8_next", s8.cur === "quick" && s8.defId === "quick" && s8.maxHp === 1000 && s8.tb === "" && s8.show === false && s8.errs === 0, JSON.stringify(s8));

// 9. oppview 開住隔離 R/1/X
await openOppUI();
await page.waitForTimeout(250);
// FLAKY-FIX（加壓防護）：state() 嘅 chargeReady 係牆鐘推導（Date.now()-chargeStart>=1500），
// 若快照窗口跨過 1500ms 邊界會自然改變 → 誤判「R/1/X 冇隔離」。
// 改：等狀態穩定（滿氣＋冇彈在飛）先影 before9；斷言 a9.st===before9 一字不改。
for (let i = 0; i < 30; i++) {
  const st = await ev("() => { var s = __t.state(); return [s.chargeReady, s.projs, s.burns]; }");
  if (st[0] === true && st[1] === 0 && st[2] === 0) break;
  await page.waitForTimeout(100);
}
const before9 = await ev("() => JSON.stringify(__t.state())");
await key("r", "KeyR", 82);
await key("1", "Digit1", 49);
await key("x", "KeyX", 88);
await page.waitForTimeout(250);
const a9 = await ev("() => ({ open: document.getElementById('oppview').classList.contains('open'), st: JSON.stringify(__t.state()) })");
ok("9_isolate", a9.open === true && a9.st === before9, JSON.stringify({ same: a9.st === before9, open: a9.open }));
await ev("() => document.getElementById('ov-back').click()");
await page.waitForTimeout(300);

// 10. 回歸：組牌頁開得、deck 36/36、返回關得、零 error
const back10 = await openDeckUI();
await page.waitForTimeout(300);
const s10a = await ev("() => ({ open: document.getElementById('deckview').classList.contains('open'), total: document.getElementById('dv-total').textContent, rows: document.querySelectorAll('#dv-list .dv-row').length })");
await ev("() => document.getElementById('dv-back').click()");
await page.waitForTimeout(300);
const s10b = await ev("() => ({ closed: !document.getElementById('deckview').classList.contains('open'), errs: window.__errs||0, state: __t.state().e.defId })");
ok("10_regression", back10 === true && s10a.open === true && s10a.total.indexOf("36/36") >= 0 && s10b.closed === true && s10b.errs === 0, JSON.stringify({ s10a, s10b }));

// 11. 連擊防護：win(met) → ov-next 連撳兩下（隔 50ms）只上場一級（guts），唔會跳 quick，OV 收埋
await ev("() => __t.setOpp('met')");
await page.waitForTimeout(300);
await ev("() => __t.killEnemy()");
await page.waitForTimeout(300);
const b11 = await ev("() => ({ go: __t.state().gameOver, cur: __t.oppCurrent(), nextShown: getComputedStyle(document.getElementById('ov-next')).display !== 'none' })");
await ev("() => document.getElementById('ov-next').click()");
await page.waitForTimeout(50);
const m11 = await ev("() => ({ cur: __t.oppCurrent(), go: __t.state().gameOver, defId: __t.state().e.defId })");
await ev("() => document.getElementById('ov-next').click()");
await page.waitForTimeout(150);
const a11 = await ev("() => ({ cur: __t.oppCurrent(), next: getComputedStyle(document.getElementById('ov-next')).display, defId: __t.state().e.defId, errs: window.__errs||0 })");
ok("11_連擊", b11.go === "win" && b11.cur === "met" && b11.nextShown === true &&
   m11.cur === "guts" && m11.go === null &&
   a11.cur === "guts" && a11.next === "none" && a11.errs === 0,
   JSON.stringify({ b11, m11, a11 }));

// 12. resume：對戰中開「對手」再返回 → 關頁、戰局保留（p 位置／hp 同 e.hp 不變、唔重開局）
await ev("() => __t.setOpp('guts')");
await page.waitForTimeout(300);
// 擺唔同嘅位置做簽名：重開局會變返 player(0,1)/enemy(5,1)，resume 就會保留
await ev("() => __t.setPos({c:0,r:0},{c:4,r:2})");
await page.waitForTimeout(60);
const base12 = await ev("() => { var s=__t.state(); return { p: s.p, e: { c: s.e.c, r: s.e.r, hp: s.e.hp }, defId: s.e.defId, gauge: s.gauge }; }");
await openOppUI();
await page.waitForTimeout(150);
const open12 = await ev("() => document.getElementById('oppview').classList.contains('open')");
await ev("() => document.getElementById('ov-back').click()");
await page.waitForTimeout(150);
const a12 = await ev("() => { var s=__t.state(); return { open: document.getElementById('oppview').classList.contains('open'), p: s.p, e: { c: s.e.c, r: s.e.r, hp: s.e.hp }, defId: s.e.defId, gauge: s.gauge, tb: document.getElementById('touchbar').style.pointerEvents, errs: window.__errs||0 }; }");
ok("12_resume", open12 === true && a12.open === false &&
   a12.defId === base12.defId && JSON.stringify(a12.p) === JSON.stringify(base12.p) &&
   a12.e.hp === base12.e.hp && a12.e.c === base12.e.c && a12.e.r === base12.e.r &&
   a12.tb === "" && a12.errs === 0,
   JSON.stringify({ open12, base12, a12 }));

const pass = Object.values(R).filter(x => x.ok).length;
console.log(JSON.stringify({ pass, total: Object.keys(R).length, R }, null, 1));
try { await task.finish({ keep: ["p1"] }); } catch (e) { console.log("finish warn:", String(e).slice(0, 200)); }
