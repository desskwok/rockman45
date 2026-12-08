import fs from "fs";
const task = await taskSpace("rt-" + Date.now());
const page = task.page("p1");
const ev = (s) => page.evaluate("(" + s + ")()");
const wait = (ms) => page.waitForTimeout(ms);
const R = [];
const ok = (n, c, x) => R.push({ n, p: !!c, x });
const saveRaw = () => ev("() => localStorage.getItem('rm45save')");

await page.cdp("Emulation.setDeviceMetricsOverride", { width: 390, height: 780, deviceScaleFactor: 1, mobile: true });
await page.goto("http://localhost:8000/");
await page.waitForLoadState("domcontentloaded"); await wait(300);
await ev("() => localStorage.removeItem('rm45save')");
await page.reload(); await wait(500);
await ev(`() => { window.__w = []; var o = Storage.prototype.setItem; Storage.prototype.setItem = function (k, v) { if (k === 'rm45save') window.__w.push(new Error().stack || ''); return o.call(this, k, v); } }`);

// A: 未開仗
const a = await ev(`() => {
  var b=document.getElementById('tb-retreat');
  return { vis: __t.retreatVisible(), tb: __t.touchbarCount(), txt: b?b.textContent:'', modal: !!document.querySelector('#rt-modal.show') };
}`);
ok("A1 未開仗按鈕隱藏", a.vis === false, a);
console.log("TRACE line 22 #1", Date.now()%100000);
ok("A2 touchbar 4 粒（含撤退）", a.tb === 4, a.tb);
console.log("TRACE line 23 #2", Date.now()%100000);
ok("A3 按鈕文字＝撤退", a.txt === "撤退", a.txt);
console.log("TRACE line 24 #3", Date.now()%100000);
ok("A4 未開仗無確認框", a.modal === false, a.modal);
console.log("TRACE line 25 #4", Date.now()%100000);

// B: 開仗
await ev("() => __t.startBattle()"); await wait(500);
const b = await ev(`() => {
  var b=document.getElementById('tb-retreat'), r=b.getBoundingClientRect();
  return { vis: __t.retreatVisible(), w: Math.round(r.width), h: Math.round(r.height),
    cx: Math.round(r.left+r.width/2), cy: Math.round(r.top+r.height/2), vw: innerWidth, vh: innerHeight,
    dis: getComputedStyle(b).display };
}`);
ok("B1 開仗見到撤退掣", b.vis === true, b);
console.log("TRACE line 35 #5", Date.now()%100000);
ok("B2 掣細粒（<=80x<=70）", b.w <= 80 && b.h <= 70, [b.w, b.h]);
console.log("TRACE line 36 #6", Date.now()%100000);
ok("B3 掣喺右下角", b.cx > b.vw * 0.6 && b.cy > b.vh * 0.75, [b.cx, b.cy, b.vw, b.vh]);
console.log("TRACE line 37 #7", Date.now()%100000);

// C: 撳 → 確認框 + 暫停
const pre = await ev("() => __t.state()");
await ev("() => document.getElementById('tb-retreat').click()"); await wait(200);
const c = await ev(`() => {
  var m=document.getElementById('rt-modal');
  return { open: __t.retreatOpen(), show: m.classList.contains('show'), aria: m.getAttribute('aria-hidden'),
    msg: (m.querySelector('.rt-msg')||{}).textContent, ok: (m.querySelector('#rt-ok')||{}).textContent,
    cancel: (m.querySelector('#rt-cancel')||{}).textContent,
    pe: getComputedStyle(document.getElementById('touchbar')).pointerEvents };
}`);
ok("C1 撳掣彈確認框", c.open && c.show, c);
console.log("TRACE line 49 #8", Date.now()%100000);
ok("C2 文案＝撤退即結束呢場？唔計勝", c.msg === "撤退即結束呢場？唔計勝", c.msg);
console.log("TRACE line 50 #9", Date.now()%100000);
ok("C3 確認框擋住 touchbar", c.pe === "none", c.pe);
console.log("TRACE line 51 #10", Date.now()%100000);
await wait(1600);
const post = await ev("() => ({ s: __t.state(), pn: __t.projsInfo().length })");
ok("C4 開框期間戰鬥凍結（HP 不變）", post.s.pHp === pre.pHp && post.s.eHp === pre.eHp, [pre.pHp, pre.eHp, post.s.pHp, post.s.eHp]);
console.log("TRACE line 54 #11", Date.now()%100000);
ok("C5 開框期間無新彈", post.pn === 0, post.pn);
console.log("TRACE line 55 #12", Date.now()%100000);

// D: 取消
await ev("() => document.getElementById('rt-cancel').click()"); await wait(150);
const d = await ev("() => ({ o: __t.retreatOpen(), b: __t.state().battle, m: !!document.querySelector('#rt-modal.show'), pe: getComputedStyle(document.getElementById('touchbar')).pointerEvents })");
ok("D1 取消→框收、戰鬥繼續", !d.o && d.b && !d.m && d.pe !== "none", d); // computed 默認 pointer-events 值為 "auto"，不是空字串

// E: Esc 取消
await ev("() => document.getElementById('tb-retreat').click()"); await wait(120);
// E1 輸入偶爾被 drop（CDP dispatch 偶發失效）→ 重試 3 次，再唔得先用 synthetic keydown 兜底
for (var ei = 0; ei < 3; ei++) {
  await page.cdp("Input.dispatchKeyEvent", { type: "keyDown", key: "Escape", code: "Escape", windowsVirtualKeyCode: 27, nativeVirtualKeyCode: 27 });
  await page.cdp("Input.dispatchKeyEvent", { type: "keyUp", key: "Escape", code: "Escape", windowsVirtualKeyCode: 27, nativeVirtualKeyCode: 27 });
  await wait(200);
  if (!(await ev("() => __t.retreatOpen()"))) break;
}
if (await ev("() => __t.retreatOpen()")) {
  console.log("E1 CDP input dropped, synthetic fallback");
  await ev("() => window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }))");
  await wait(200);
}
const e = await ev("() => ({ o: __t.retreatOpen(), b: __t.state().battle })");
ok("E1 Esc＝取消", !e.o && e.b, e);
console.log("TRACE line 77 #13", Date.now()%100000);

// F: 確定撤退
await ev("() => window.__w && (window.__w.length = 0)");
const s0 = await saveRaw();
await ev("() => document.getElementById('tb-retreat').click()"); await wait(120);
await ev("() => document.getElementById('rt-ok').click()"); await wait(600);
const f = await ev(`() => ({ b: __t.state().battle, home: __t.homeOpen(), vis: __t.retreatVisible(),
  m: !!document.querySelector('#rt-modal.show'), ov: document.querySelector('#overlay').classList.contains('show'),
  pn: __t.projsInfo().length, residue: document.querySelectorAll('#app .proj,#app .brk,#app .boom').length,
  tbar: getComputedStyle(document.getElementById('touchbar')).display, open: __t.retreatOpen() })`);
ok("F1 確定→離開戰鬥", f.b === false, f);
console.log("TRACE line 88 #14", Date.now()%100000);
ok("F2 確定→返主頁", f.home === true, f);
console.log("TRACE line 89 #15", Date.now()%100000);
ok("F3 主頁見唔到撤退掣", f.vis === false, f);
console.log("TRACE line 90 #16", Date.now()%100000);
ok("F4 無殘留確認框／結算框", !f.m && !f.ov, f);
console.log("TRACE line 91 #17", Date.now()%100000);
ok("F5 無殘留彈／粒子", f.pn === 0 && f.residue === 0, [f.pn, f.residue]);
console.log("TRACE line 92 #18", Date.now()%100000);
ok("F6 touchbar 收埋", f.tbar === "none" && !f.open, f.tbar);
console.log("TRACE line 93 #19", Date.now()%100000);
const s1 = await saveRaw();
ok("F7 撤退零存檔寫入（唔獎唔罰）", s0 === s1, [String(s0).length, String(s1).length]);
console.log("TRACE line 95 #20", Date.now()%100000);
console.log("WRITES " + JSON.stringify(await ev("() => (window.__w||[]).map(function(x){return x.split(String.fromCharCode(10)).slice(0,7).join(String.fromCharCode(124));})")));

// G: 撤退唔計勝
const w0 = await ev("() => __t.counts().wins");
await ev("() => __t.startBattle()"); await wait(200);
await ev("() => document.getElementById('tb-retreat').click()"); await wait(100);
await ev("() => document.getElementById('rt-ok').click()"); await wait(400);
const w1 = await ev("() => __t.counts().wins");
ok("G1 撤退唔加勝場", w0 === w1, [w0, w1]);
console.log("TRACE line 104 #21", Date.now()%100000);

// H: 勝利路徑無回歸
await ev("() => __t.startBattle()"); await wait(300);
await ev("() => __t.killEnemy()"); await wait(500);
const h = await ev(`() => ({ ov: document.querySelector('#overlay').classList.contains('show'),
  cls: document.getElementById('overlay-text').className, wins: __t.counts().wins,
  next: getComputedStyle(document.getElementById('ov-next')).display,
  vis: __t.retreatVisible() })`);
ok("H1 勝利照出結算", h.ov && /win/.test(h.cls), [h.ov, h.cls]);
console.log("TRACE line 113 #22", Date.now()%100000);
ok("H2 勝利計勝場 +1", h.wins === w1 + 1, [w1, h.wins]);
console.log("TRACE line 114 #23", Date.now()%100000);
ok("H3 勝利有下一個對手", h.next !== "none", h.next);
console.log("TRACE line 115 #24", Date.now()%100000);
ok("H4 結算時撤退掣隱藏", h.vis === false, h.vis);
console.log("TRACE line 116 #25", Date.now()%100000);
await ev("() => document.getElementById('ov-home').click()"); await wait(400);

// I: 比賽仗撤退
const it = await ev(`() => { var j=__t.joinTournament('bronze'); var l=__t.launchTournament();
  return { j:j, l:l, b:__t.state().battle, act: !!__t.activeMatch(), ta: __t.tourneyActive() }; }`);
ok("I1 比賽開到仗", it.j && it.l && it.b && it.act, it);
console.log("TRACE line 122 #26", Date.now()%100000);
const winsBefore = await ev("() => __t.counts().wins");
await ev("() => document.getElementById('tb-retreat').click()"); await wait(100);
await ev("() => document.getElementById('rt-ok').click()"); await wait(500);
const i2 = await ev(`() => ({ b:__t.state().battle, home:__t.homeOpen(), act: !!__t.activeMatch(),
  ta: __t.tourneyActive(), vis: __t.retreatVisible(), wins: __t.counts().wins })`);
ok("I2 比賽撤退→返主頁", !i2.b && i2.home, i2);
console.log("TRACE line 128 #27", Date.now()%100000);
ok("I3 比賽撤退無 runtime dangling（tourneyMatch 清）", i2.act === false, i2.act);
console.log("TRACE line 129 #28", Date.now()%100000);
ok("I4 比賽 active 保留（同輸咗一樣可再戰）", i2.ta === true, i2.ta);
console.log("TRACE line 130 #29", Date.now()%100000);
ok("I5 比賽撤退唔加勝場", i2.wins === winsBefore, [winsBefore, i2.wins]);
console.log("TRACE line 131 #30", Date.now()%100000);

// I6: 可以即刻再入同一場，唔卡死
const i6 = await ev("() => __t.launchTournament()"); await wait(300);
const i6b = await ev("() => ({ b: __t.state().battle, act: !!__t.activeMatch() })");
ok("I6 撤退後可以再戰同一場", i6 === true && i6b.b && i6b.act, [i6, i6b]);
console.log("TRACE line 136 #31", Date.now()%100000);
// 打完佢，確認晉級無壞
await ev("() => __t.killEnemy()"); await wait(600);
const i7 = await ev("() => ({ act: !!__t.activeMatch(), ta: __t.tourneyActive(), ov: document.querySelector('#overlay').classList.contains('show') })");
ok("I7 撤退後再打贏照晉級", i7.act === false && i7.ta === true && i7.ov, i7);
console.log("TRACE line 140 #32", Date.now()%100000);
await ev("() => document.getElementById('ov-home').click()"); await wait(300);
await ev("() => __t.abandonTournament()"); await wait(100);

// J: 地圖仗撤退
const j0 = await ev("() => __t.mapCurrent()");
await ev("() => __t.setMap('n1')"); await wait(400);
const j1 = await ev("() => ({ b: __t.state().battle })");
ok("J1 地圖節點開到仗", j1.b === true, j1);
console.log("TRACE line 148 #33", Date.now()%100000);
await ev("() => document.getElementById('tb-retreat').click()"); await wait(100);
await ev("() => document.getElementById('rt-ok').click()"); await wait(500);
const j2 = await ev("() => ({ b: __t.state().battle, home: __t.homeOpen(), map: __t.mapCurrent() })");
ok("J2 地圖仗撤退→主頁", !j2.b && j2.home, [j2.b, j2.home]);
console.log("TRACE line 152 #34", Date.now()%100000);
ok("J3 地圖進度不前進（current 不變）", j2.map.current === j0.current, [j0.current, j2.map.current]);
console.log("TRACE line 153 #35", Date.now()%100000);
ok("J4 地圖 cleared 不變", JSON.stringify(j2.map.cleared) === JSON.stringify(j0.cleared), [j0.cleared, j2.map.cleared]);
console.log("TRACE line 154 #36", Date.now()%100000);

// K: 假死/重覆呼叫
const k = await ev("() => { var r1 = __t.confirmRetreat(); var r2 = __t.confirmRetreat(); return { r1:r1, r2:r2, b:__t.state().battle }; }");
ok("K1 非戰鬥再撤退安全（idempotent）", k.r1.battle === false && k.r2.battle === false && k.b === false, k);
console.log("TRACE line 158 #37", Date.now()%100000);
await wait(900);
const k2 = await ev("() => ({ pn: __t.projsInfo().length, residue: document.querySelectorAll('#app .proj,#app .brk,#app .boom').length })");
ok("K2 撤退後 0.9s 無殘留彈／粒子", k2.pn === 0 && k2.residue === 0, k2);
console.log("TRACE line 161 #38", Date.now()%100000);

const pass = R.filter(x => x.p).length;
console.log(JSON.stringify({ pass, total: R.length, fails: R.filter(x => !x.p) }, null, 1));
fs.writeFileSync("C:/Users/kwoky/Temp/rockman45/ego/_rt_test.log", JSON.stringify(R, null, 1));
task.finish();
