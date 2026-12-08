// 臨時驗證 P8 挑刺修復（唔改任何正式測試斷言）
const task = await taskSpace("p8fix-" + Date.now());
const page = task.page("v1");
const R = {};
const ok = (n, c, extra) => { R[n] = { ok: !!c, extra: extra === undefined ? "" : extra }; };
const ev = (s) => page.evaluate("(" + s + ")()");
const wait = (ms) => page.waitForTimeout(ms);
const boot = async (setup) => {
  await page.goto("http://localhost:8000/");
  await page.waitForLoadState("domcontentloaded");
  await ev("() => { localStorage.removeItem('rm45save'); }");
  await page.reload();
  await page.waitForLoadState("domcontentloaded");
  await wait(250);
  if (setup) await ev(setup);
};

// fix1：tickSkill 後 restart，技能唔再凍結
await boot("() => __t.startBattle()");
await ev("() => __t.tickSkill(2)");
await ev("() => __t.startBattle()");
await wait(2300);
const f1 = await ev("() => ({ t: __t.skillInfo().t, fire: __t.skillInfo().fire, def: __t.state().e.defId })");
ok("fix1_manualTickReset", f1.t > 0, JSON.stringify(f1));

// fix2：比賽開戰 → ov-home 離開 → tourneyMatch 清空
await boot();
const f2setup = await ev("() => { var j=__t.openTournament(), l; __t.joinTournament('bronze'); l=__t.launchTournament(); return { j:j, l:l, am: !!__t.activeMatch() }; }");
const f2a = await ev("() => { document.getElementById('ov-home').click(); return { am: __t.activeMatch(), bat: __t.state().battle, home: __t.homeOpen() }; }");
// 再由比賽贏局撳 ov-tourney
await boot();
await ev("() => { __t.openTournament(); __t.joinTournament('bronze'); __t.launchTournament(); }");
await wait(200);
await ev("() => __t.killEnemy()");
await wait(300);
const f2b = await ev("() => { document.getElementById('ov-tourney').click(); return { am: __t.activeMatch(), bat: __t.state().battle, tv: document.getElementById('tournamentview').classList.contains('open') }; }");
ok("fix2_tourneyMatchClear", f2setup.am && f2a.am === null && f2a.bat === false && f2a.home === true && f2b.am === null && f2b.tv === true,
  JSON.stringify({ f2setup: f2setup, f2a: f2a, f2b: f2b }));

// fix3：開比賽頁收主頁；由比賽頁返主頁收比賽頁
await boot();
const f3 = await ev("() => { var o=__t.openTournament(); return { o:o, home: document.getElementById('homeview').classList.contains('open'), tv: document.getElementById('tournamentview').classList.contains('open') }; }");
const f3b = await ev("() => { document.getElementById('tv-home').click(); return { home: document.getElementById('homeview').classList.contains('open'), tv: document.getElementById('tournamentview').classList.contains('open') }; }");
ok("fix3_viewMutual", f3.o === true && f3.home === false && f3.tv === true && f3b.home === true && f3b.tv === false,
  JSON.stringify({ f3: f3, f3b: f3b }));

// fix4：戰鬥中 __t.openTournament(true) 逃生門
await boot("() => __t.startBattle()");
const f4 = await ev("() => { var r0=__t.openTournament(); var r1=__t.openTournament(true); var open=document.getElementById('tournamentview').classList.contains('open'); __t.closeTournament(); return { r0:r0, r1:r1, open:open }; }");
ok("fix4_testForceTournament", f4.r0 === false && f4.r1 === true && f4.open === true, JSON.stringify(f4));

// fix5：不修（只驗註釋存在於原始碼）
// fix6+7：字串 zenny 經 ecoVal；completed 無大獎都清 active
await boot();
await ev("() => { var s=__t.load(); s.economy.zenny=1000; s.economy.shards=5; localStorage.setItem('rm45save', JSON.stringify(s)); }");
await page.reload(); await page.waitForLoadState("domcontentloaded"); await wait(250);
await ev("() => { __t.openTournament(); __t.joinTournament('bronze'); __t.setTourneyIdx(2); __t.launchTournament(); }");
await wait(250);
await ev("() => __t.killEnemy()");
await wait(300);
const f6r = await ev("() => ({ z: __t.load().economy.zenny, sh: __t.load().economy.shards, t: __t.tourney() })");
const f6src = await ev("() => fetch('index.html').then(function(r){return r.text();}).then(function(t){ return { zn: t.indexOf('ecoVal(s.economy.zenny) + meta.big.z') >= 0, sh: t.indexOf('ecoVal(s.economy.shards) + meta.big.sh') >= 0 }; })");
ok("fix6_bigEcoVal", f6r.z === 1700 && f6r.sh === 5 && f6r.t.active === null &&
  f6r.t.history.length === 1 && f6src.zn && f6src.sh, JSON.stringify({ f6r: f6r, f6src: f6src }));

// fix7：已完成 level（history 有 bronze）但 active 未清 → 打完後 active=null
await boot();
await ev("() => { var s=__t.load(); s.tournament={active:null,history:[{level:'bronze',rewards:{},ts:1}]}; localStorage.setItem('rm45save', JSON.stringify(s)); }");
await page.reload(); await page.waitForLoadState("domcontentloaded"); await wait(250);
await ev("() => { __t.openTournament(); __t.joinTournament('bronze'); __t.setTourneyIdx(2); __t.launchTournament(); }");
await wait(250);
await ev("() => __t.killEnemy()");
await wait(300);
const f7 = await ev("() => ({ t: __t.tourney(), errs: window.__errs || 0 })");
ok("fix7_noSoftLock", f7.t.active === null && f7.t.history.length === 1, JSON.stringify(f7));

// fix8：migration 白名單＋route id 真實存在
await boot();
const f8set = await ev("() => { var s=__t.load(); s.tournament={active:{level:'platinum',route:['met'],idx:0,won:[]},history:[]}; localStorage.setItem('rm45save', JSON.stringify(s)); return true; }");
await page.reload(); await page.waitForLoadState("domcontentloaded"); await wait(250);
const f8a = await ev("() => ({ a: __t.tourney().active })");
await ev("() => { var s=__t.load(); s.tournament={active:{level:'bronze',route:['ghost'],idx:0,won:[]},history:[]}; localStorage.setItem('rm45save', JSON.stringify(s)); }");
await page.reload(); await page.waitForLoadState("domcontentloaded"); await wait(250);
const f8b = await ev("() => ({ a: __t.tourney().active, errs: window.__errs || 0 })");
await ev("() => { var s=__t.load(); s.tournament={active:{level:'bronze',route:['met','quick','guts'],idx:0,won:[]},history:[]}; localStorage.setItem('rm45save', JSON.stringify(s)); }");
await page.reload(); await page.waitForLoadState("domcontentloaded"); await wait(250);
const f8c = await ev("() => ({ a: __t.tourney().active, errs: window.__errs || 0 })");
ok("fix8_migrationValid", f8a.a === null && f8b.a === null && f8b.errs === 0 && f8c.a && f8c.a.level === "bronze" && f8c.errs === 0,
  JSON.stringify({ f8a: f8a, f8b: f8b, f8c: f8c }));

// fix9：自由對戰 next 唔會跳去 tourneyOnly；舊檔殘留 tourneyOnly 會被踢返
await boot();
await ev("() => { var s=__t.load(); s.progress.opponents.current='shadow'; s.progress.opponents.cleared=['met','guts','quick']; localStorage.setItem('rm45save', JSON.stringify(s)); }");
await page.reload(); await page.waitForLoadState("domcontentloaded"); await wait(250);
await ev("() => __t.startBattle()");
await wait(200);
await ev("() => __t.killEnemy()");
await wait(300);
const f9a = await ev("() => ({ next: getComputedStyle(document.getElementById('ov-next')).display, cur: __t.oppCurrent() })");
await ev("() => { var s=__t.load(); s.progress.opponents.current='met'; s.progress.opponents.cleared=[]; localStorage.setItem('rm45save', JSON.stringify(s)); }");
await page.reload(); await page.waitForLoadState("domcontentloaded"); await wait(250);
await ev("() => __t.startBattle()");
await wait(200);
await ev("() => __t.killEnemy()");
await wait(300);
await ev("() => document.getElementById('ov-next').click()");
await wait(300);
const f9b = await ev("() => __t.oppCurrent()");
await ev("() => { var s=__t.load(); s.progress.opponents.current='fire'; s.progress.opponents.cleared=['met','guts','quick','shadow']; localStorage.setItem('rm45save', JSON.stringify(s)); }");
await page.reload(); await page.waitForLoadState("domcontentloaded"); await wait(250);
await ev("() => __t.startBattle()");
await wait(200);
const f9c = await ev("() => ({ def: __t.state().e.defId, cur: __t.oppCurrent(), errs: window.__errs || 0 })");
ok("fix9_freeListFilter", f9a.next === "none" && f9b === "guts" && f9c.def !== "fire" && f9c.errs === 0,
  JSON.stringify({ f9a: f9a, f9b: f9b, f9c: f9c }));

const pass = Object.keys(R).filter((k) => R[k].ok).length;
const total = Object.keys(R).length;
console.log(JSON.stringify({ pass: pass, total: total, R: R }, null, 1));
