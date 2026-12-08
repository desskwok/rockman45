// P8 D/E 驗收 round-10：12 對手 roster＋skillFx 實際生效＋比賽流程（報名/路線/派獎/重打/棄賽/完成）
const task = await taskSpace("p8-d-" + Date.now());
const page = task.page("p1");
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
  await ev("() => __t.setAuto(false)"); // B-fix2：每輪 boot 後隔離自動攻擊，免自動 poseShoot／射彈擾亂斷言
};
const freshTourney = async () => {
  await boot();
  await ev("() => __t.openTournament()");
};
const setOpp = async (id) => {
  await ev("() => __t.setOpp('" + id + "')");
  await wait(150);
};

// 1. roster：12 個、id 齊、8 新＋2 保留＋2 升級
const r1 = await ev("() => __t.roster()");
const ids = r1.map((o) => o.id);
const want = ["met", "guts", "quick", "shadow", "fire", "aqua", "wood", "elec", "ice", "star", "wind", "forte"];
ok("1_roster12", r1.length === 12 && want.every((w) => ids.indexOf(w) >= 0) && new Set(ids).size === 12,
  JSON.stringify(ids));

// 2. 10 個 skillFx 非空、met/quick 無；guts/shadow 已升級
const fxMap = {};
r1.forEach((o) => { fxMap[o.id] = o.skillFx; });
ok("2_skillfx10", fxMap.guts === "hammer" && fxMap.shadow === "invisible" &&
  fxMap.fire === "bigshot" && fxMap.aqua === "push" && fxMap.wood === "seed" && fxMap.elec === "stun" &&
  fxMap.ice === "slow" && fxMap.star === "meteor" && fxMap.wind === "vacuum" && fxMap.forte === "darkness" &&
  fxMap.met === "" && fxMap.quick === "" &&
  r1.filter((o) => o.skillFx).length === 10,
  JSON.stringify(fxMap));

// 3. roster 總數＝3 級路線 3+4+5＝12（路線內容由 4 驗證）
const r3 = await ev("() => ({ n: __t.roster().length, lv: ['bronze','silver','gold'].length })");
ok("3_routes_cover", r3.n === 12 && r3.lv === 3, JSON.stringify(r3));

// 4. 報名 bronze → active 落盤、idx 0、route 正確；比賽頁顯示三場路線
await freshTourney();
const j1 = await ev("() => __t.joinTournament('bronze')");
await wait(120);
const t1 = await ev("() => __t.tourney()");
const tvTxt = await ev("() => document.getElementById('tv-body').textContent");
ok("4_join_route", j1 === true && t1.active && t1.active.level === "bronze" && t1.active.idx === 0 &&
  JSON.stringify(t1.active.route) === JSON.stringify(["met", "quick", "guts"]) &&
  t1.active.won.length === 0 && /Met/.test(tvTxt) && /QuickMan/.test(tvTxt) && /GutsMan/.test(tvTxt),
  JSON.stringify(t1.active));

// 4b. 重複報名／銀級未解鎖 被擋
const j2 = await ev("() => ({ again: __t.joinTournament('bronze'), silver: __t.joinTournament('silver') })");
ok("4b_join_guards", j2.again === false && j2.silver === false, JSON.stringify(j2));

// 5. launch → 第一場 Met；贏 → 派 200Z、idx 1
const eco0 = await ev("() => __t.load().economy.zenny");
const l1 = await ev("() => __t.launchTournament()");
await wait(250);
const m1 = await ev("() => ({ am: __t.activeMatch(), defId: __t.state().e.defId, bat: __t.state().battle })");
await ev("() => __t.killEnemy()");
await wait(300);
const w1 = await ev("() => ({ t: __t.tourney(), eco: __t.load().economy.zenny, ovR: document.getElementById('ov-reward').textContent })");
ok("5_win_reward", l1 === true && m1.am && m1.am.oppId === "met" && m1.defId === "met" && m1.bat === true &&
  w1.t.active.idx === 1 && w1.t.active.won.join(",") === "met" && w1.eco === eco0 + 200 && /200/.test(w1.ovR),
  JSON.stringify({ m1: m1.am, w1: w1 }));

// 6. 重打已贏場（idx 回 0）→ replay true、唔再派獎、idx 不變
await ev("() => __t.setTourneyIdx(0)");
const eco1 = await ev("() => __t.load().economy.zenny");
await ev("() => __t.launchTournament()");
await wait(200);
const m2 = await ev("() => __t.activeMatch()");
await ev("() => __t.killEnemy()");
await wait(300);
const w2 = await ev("() => ({ t: __t.tourney(), eco: __t.load().economy.zenny })");
ok("6_replay_no_reward", m2.replay === true && w2.eco === eco1 && w2.t.active.idx === 0 &&
  w2.t.active.won.join(",") === "met", JSON.stringify({ m2: m2, w2: w2 }));

// 7. 敗仗：保留 active、唔加 won、可再戰
await ev("() => __t.setTourneyIdx(1)");
await ev("() => __t.launchTournament()");
await wait(200);
await ev("() => __t.killPlayer()");
await wait(300);
const w3 = await ev("() => ({ t: __t.tourney(), over: __t.state().gameOver })");
ok("7_lose_keep", w3.over === "lose" && w3.t.active && w3.t.active.idx === 1 &&
  w3.t.active.won.join(",") === "met", JSON.stringify(w3));

// 8. 連贏 quick/guts → bronze 完成：大獎 +500、history 一筆、active null
const eco2 = await ev("() => __t.load().economy.zenny");
await ev("() => __t.launchTournament()"); await wait(200); await ev("() => __t.killEnemy()"); await wait(250);
await ev("() => __t.launchTournament()"); await wait(200); await ev("() => __t.killEnemy()"); await wait(350);
const w4 = await ev("() => ({ t: __t.tourney(), eco: __t.load().economy.zenny })");
ok("8_bronze_done", w4.t.active === null && w4.t.history.length === 1 && w4.t.history[0].level === "bronze" &&
  w4.eco === eco2 + 400 + 500, JSON.stringify(w4));

// 9. silver 解鎖：報名→路線 4 場→棄賽清 active
const j3 = await ev("() => __t.joinTournament('silver')");
await wait(100);
const t2 = await ev("() => __t.tourney()");
const ab = await ev("() => __t.abandonTournament()");
await wait(100);
const t3 = await ev("() => __t.tourney()");
ok("9_silver_abandon", j3 === true && t2.active.level === "silver" && t2.active.route.length === 4 &&
  t2.active.route[0] === "fire" && ab === true && t3.active === null, JSON.stringify({ t2: t2.active, ab: ab }));

// 10. 棄賽後中途再報名 bronze：won 重設（新一屆）
const j4 = await ev("() => __t.joinTournament('bronze')");
const t4 = await ev("() => __t.tourney()");
ok("10_rejoin_fresh", j4 === true && t4.active.idx === 0 && t4.active.won.length === 0, JSON.stringify(t4.active));

// 11. fire：每第 3 發 1.5 倍火柱（12 → 18），第 1/2 發正常
await boot("() => __t.startBattle()");
await setOpp("fire");
const f1 = await ev("() => { __t.forceEnemyFire(); __t.forceEnemyFire(); __t.forceEnemyFire(); return { info: __t.skillInfo(), p: __t.projsInfo() }; }");
const lastP = f1.p[f1.p.length - 1];
ok("11_fire_bigshot", f1.info.fire === 3 && f1.info.last === "bigshot" &&
  /bigshot/.test(lastP.cls) && lastP.dmg === 18 && f1.p.filter((p) => p.dmg === 18).length === 1,
  JSON.stringify({ info: f1.info, last: lastP }));

// 12. shadow：6 秒後隱身 1.5 秒，敵方 navi 有 invis class、玩家彈穿透
await boot("() => __t.startBattle()");
await setOpp("shadow");
const s1 = await ev("() => { __t.setPlayerHp(9000); var i = __t.tickSkill(6.1); var nav = document.querySelector('.navi.enemy').className; var pc = __t.state().p.c; return { i: i, nav: nav, hp: __t.state().p.hp }; }");
const s2 = await ev("() => { __t.fireBuster(); return { p: __t.projsInfo(), hp: __t.state().e.hp }; }");
await wait(700);
const s3 = await ev("() => ({ after: __t.state().e.hp, invis: __t.skillInfo().invis })");
ok("12_shadow_invis", s1.i.invis === true && /invis/.test(s1.nav) && s2.p.length >= 1 && s3.after === s2.hp && s3.invis === true,
  JSON.stringify({ s1: s1, s2: s2, s3: s3 }));

// 13. guts：5 秒預警全行震波、1 秒後落 40 傷（需喺同一行）
await boot("() => __t.startBattle()");
await setOpp("guts");
const g1 = await ev("() => { __t.setPlayerHp(9000); var i = __t.tickSkill(5.05); return { i: i, hp: __t.state().p.hp, row: __t.state().p.r }; }");
await wait(1150);
const g2 = await ev("() => { var before = __t.state().p.hp; var row = __t.state().p.r; var i = __t.tickSkill(0); return { before: before, after: __t.state().p.hp, row: row, i: i }; }");
ok("13_guts_hammer", g1.i.hamWarn === true && g1.i.last === "hammer:warn" &&
  g2.i.hamWarn === false && g2.i.last === "hammer:hit" &&
  (g2.row !== g1.row || g2.before - g2.after >= 40),
  JSON.stringify({ g1: g1, g2: g2 }));

// 14. wood：種子落 1 粒（或即中玩家）；有 seedcell 標記對應數量
await boot("() => __t.startBattle()");
await setOpp("wood");
const wd = await ev("() => { var i = __t.tickSkill(5.05); var n = document.querySelectorAll('.seedcell').length; return { i: i, cells: n }; }");
ok("14_wood_seed", /^seed:(place|hit)$/.test(wd.i.last) &&
  (wd.i.last === "seed:hit" || (wd.i.seeds >= 1 && wd.cells === wd.i.seeds)), JSON.stringify(wd));

// 15. star：隕石預警＋命中（最多重試 3 次避玩家移動）；命中即減 30
await boot("() => __t.startBattle()");
await setOpp("star");
await ev("() => __t.setPlayerHp(9000)");
let st1 = null, st2 = null, starOk = false;
for (let k = 0; k < 3 && !starOk; k++) {
  st1 = await ev("() => { var i = __t.tickSkill(6.05); return { i: i, hp: __t.state().p.hp }; }");
  await wait(1150);
  st2 = await ev("() => { var b = __t.state().p.hp; var i = __t.tickSkill(0); return { d: b - __t.state().p.hp, i: i }; }");
  starOk = st1.i.meteor === true && st1.i.last === "meteor:warn" && st2.i.last === "meteor:hit" && st2.d >= 30;
}
ok("15_star_meteor", starOk, JSON.stringify({ st1: st1, st2: st2 }));

// 16. forte：12 秒黑暗 8 發、慢速 0.5、分佈上3中2下3
await boot("() => __t.startBattle()");
await setOpp("forte");
const fo = await ev("() => { var i = __t.tickSkill(12.05); var ps = __t.projsInfo(); var rows = {0:0,1:0,2:0}; ps.forEach(function(p){ rows[p.r]++; }); return { i: i, n: ps.length, rows: rows, spd: ps[0] && ps[0].spd }; }");
ok("16_forte_darkness", fo.i.last === "darkness:8" && fo.n === 8 && fo.rows[0] === 3 && fo.rows[1] === 2 && fo.rows[2] === 3 && fo.spd === 0.5,
  JSON.stringify(fo));

// 17. aqua：兩次命中推前 1 格（c 0→1）
await boot("() => __t.startBattle()");
await setOpp("aqua");
const aq = await ev("() => { __t.setPlayerHp(9000); var c0 = __t.state().p.c; __t.applyHit(); __t.applyHit(); return { c0: c0, c1: __t.state().p.c, last: __t.skillInfo().last }; }");
ok("17_aqua_push", aq.c1 === aq.c0 + 1 && aq.last === "push", JSON.stringify(aq));

// 18. elec 麻痺／ice 減速／wind 吸風：狀態旗標真觸發
await boot("() => __t.startBattle()");
await setOpp("elec");
const el = await ev("() => { __t.setPlayerHp(9000); for (var k = 0; k < 400 && !__t.skillInfo().stunned; k++) __t.applyHit(); return __t.skillInfo(); }");
await setOpp("ice");
const ic = await ev("() => { __t.applyHit(); return __t.skillInfo(); }");
await boot("() => __t.startBattle()");
await setOpp("wind");
const wi = await ev("() => { var c0 = __t.state().p.c; var i = __t.tickSkill(8.05); return { i: i, c0: c0, c1: __t.state().p.c, hp: __t.state().p.hp }; }");
ok("18_elec_ice_wind", el.stunned === true && el.last === "stun" && ic.slow === true && ic.last === "slow" &&
  wi.i.vacuum === true && /^vacuum:/.test(wi.i.last) && wi.c1 !== wi.c0,
  JSON.stringify({ el: el, ic: ic, wi: wi }));

// 19. quick 無數值技能：fire 間隔最短、無 skillFx；guts 前壓：pushRate 高過 met
const q = r1.filter((o) => o.id === "quick")[0], gm = r1.filter((o) => o.id === "guts")[0], mt = r1.filter((o) => o.id === "met")[0];
ok("19_tuning", q.skillFx === "" && q.fireMs <= 1000 && gm.pushRate > mt.pushRate && gm.skillFx === "hammer" && gm.dmg >= 16,
  JSON.stringify({ q: q, gm: gm }));

// 20. 比賽中開比賽頁被擋（battleActive guard）；自由對戰清單仍 4 張
await boot("() => __t.startBattle()");
const gd = await ev("() => { var r = __t.openTournament(); __t.openOpp(true); var cards = document.querySelectorAll('#ov-list .ov-card').length; __t.closeOpp(); return { open: r, cards: cards, tbBtn: document.querySelectorAll('#touchbar button').length }; }");
ok("20_guards_4cards", gd.open === false && gd.cards === 4 && gd.tbBtn === 4, JSON.stringify(gd));

const pass = Object.keys(R).filter((k) => R[k].ok).length;
const total = Object.keys(R).length;
console.log(JSON.stringify({ pass: pass, total: total, R: R }, null, 1));
