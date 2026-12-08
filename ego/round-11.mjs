// P9（MB Regular）驗收 round-11：MB 顯示／容量上限拒絕／Regular 存檔／開戰 hand[0] 注入
const task = await taskSpace("mb-regular-" + Date.now());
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
};

const FULL_DECK = [];
["cannon", "wide", "bomb", "recover"].forEach((id) => { for (let i = 0; i < 5; i++) FULL_DECK.push(id); });
["widesword", "spread", "homing", "barrier"].forEach((id) => { for (let i = 0; i < 4; i++) FULL_DECK.push(id); });
const DEF_OWNED = { cannon: 5, wide: 5, bomb: 5, recover: 5, widesword: 4, spread: 4, homing: 4, barrier: 4 };

const inject = (owned, deck, regular) =>
  ev("() => { var s = __t.load(); s.collection.owned = " + JSON.stringify(owned) +
     "; s.collection.deck = " + JSON.stringify(deck) +
     "; s.collection.regular = " + JSON.stringify(regular) + "; return __t.save(s); }");

// 1. MB 顯示：8 張卡 .dv-info 併入 MB、dv-head 有獨立容量 span、#dv-total 仍 36/36
await boot();
const inj1 = await inject(DEF_OWNED, FULL_DECK, "");
await ev("() => __t.openDeck(true)");
await wait(200);
const s1 = await ev("() => { var rows = {}; document.querySelectorAll('#dv-list .dv-row').forEach(function (r) { rows[r.querySelector('.dv-nm').textContent] = r.querySelector('.dv-info').textContent; }); return { rows: rows, reg: document.getElementById('dv-reg').textContent, total: document.getElementById('dv-total').textContent, stars: document.querySelectorAll('#dv-list .dv-star').length }; }");
const mbOk = s1.rows["Cannon"].indexOf("MB 8") >= 0 && s1.rows["Recovery"].indexOf("MB 24") >= 0 &&
  s1.rows["Wide Sword"].indexOf("MB 16") >= 0 && s1.rows["Barrier"].indexOf("MB 7") >= 0 &&
  s1.rows["Bomb"].indexOf("MB 11") >= 0 && s1.rows["Spread"].indexOf("MB 10") >= 0 &&
  s1.rows["Wide Shot"].indexOf("MB 20") >= 0 && s1.rows["Homing"].indexOf("MB 15") >= 0;
ok("1_mb_ui", inj1 === true && mbOk && s1.reg.indexOf("10") >= 0 && s1.reg.indexOf("50") >= 0 &&
  s1.total === "36/36" && s1.stars === 8, JSON.stringify(s1));

// 2. 設 Cannon（8≤10）→ ★ → dv-save → reload 保留
await ev("() => document.querySelector('#dv-list .dv-star[data-id=cannon]').click()");
await wait(120);
const s2a = await ev("() => ({ reg: document.getElementById('dv-reg').textContent, on: document.querySelector('#dv-list .dv-star[data-id=cannon]').className, star: document.querySelector('#dv-list .dv-star[data-id=cannon]').textContent })");
await ev("() => document.getElementById('dv-save').click()");
await wait(250);
const s2b = await ev("() => ({ msg: document.getElementById('dv-msg').textContent, saved: __t.load().collection.regular })");
await page.reload();
await page.waitForLoadState("domcontentloaded");
await wait(300);
const s2c = await ev("() => ({ reg: __t.regular(), saved: __t.load().collection.regular, errs: window.__errs || 0 })");
ok("2_set_cannon_persist", inj1 === true && s2a.reg.indexOf("Cannon") >= 0 && s2a.on.indexOf("on") >= 0 && s2a.star === "★" &&
  s2b.saved === "cannon" && s2b.msg === "已儲存" && s2c.reg === "cannon" && s2c.saved === "cannon" && s2c.errs === 0,
  JSON.stringify({ s2a: s2a, s2b: s2b, s2c: s2c }));

// 3. Wide Sword（16>10）被拒＋紅字，重繪後仍在，#dv-total 不受影響
await ev("() => __t.openDeck(true)");
await wait(200);
const s3a = await ev("() => ({ ret: __t.setRegular('widesword'), msg: document.getElementById('dv-regmsg').textContent, reg: __t.regular(), total: document.getElementById('dv-total').textContent })");
await ev("() => { var m = document.querySelector('#dv-list .dv-step[data-id=cannon][data-d=\"-1\"]'); m.click(); }");
await wait(120);
const s3b = await ev("() => ({ msg: document.getElementById('dv-regmsg').textContent, reg: __t.regular() })");
await ev("() => { var p = document.querySelector('#dv-list .dv-step[data-id=cannon][data-d=\"1\"]'); p.click(); }");
await wait(120);
const s3c = await ev("() => ({ total: document.getElementById('dv-total').textContent, msg: document.getElementById('dv-regmsg').textContent })");
ok("3_over_cap_reject", s3a.ret === false && s3a.msg.indexOf("16") >= 0 && s3a.msg.indexOf("10") >= 0 &&
  s3a.reg === "cannon" && s3a.total === "36/36" && s3b.msg === s3a.msg && s3b.msg.length > 0 && s3b.reg === "cannon" &&
  s3c.total === "36/36" && s3c.msg === s3a.msg,
  JSON.stringify({ s3a: s3a, s3b: s3b, s3c: s3c }));
await ev("() => document.getElementById('dv-back').click()");

// 4. 注入 deck（35 cannon＋1 barrier）＋regular=barrier → 開戰 hand[0] 恰為 barrier
const deck4 = [];
for (let i = 0; i < 35; i++) deck4.push("cannon");
deck4.push("barrier");
await boot();
const inj4 = await inject({ cannon: 40, wide: 5, bomb: 5, recover: 5, widesword: 4, spread: 4, homing: 4, barrier: 4 }, deck4, "");
const set4 = await ev("() => __t.setRegular('barrier')");
await ev("() => __t.startBattle()");
await wait(250);
const s4 = await ev("() => { var s = __t.state(); return { hand: s.hand, deck: s.deck, battle: s.battle }; }");
ok("4_regular_hand0", inj4 === true && set4 === true && s4.battle === true &&
  s4.hand[0] === "barrier" && s4.hand.length === 5 && s4.deck === 31 && s4.hand.filter(function (x) { return x === "cannon"; }).length === 4,
  JSON.stringify(s4));

// 5. regular="" 時開戰 hand[0] ＝ 注入 deck 可預期值（全 cannon 36 張，確定性）
const deck5 = [];
for (let i = 0; i < 36; i++) deck5.push("cannon");
await boot();
const inj5 = await inject({ cannon: 40, wide: 5, bomb: 5, recover: 5, widesword: 4, spread: 4, homing: 4, barrier: 4 }, deck5, "");
const clr5 = await ev("() => __t.setRegular('')");
await ev("() => __t.startBattle()");
await wait(250);
const s5 = await ev("() => { var s = __t.state(); return { hand: s.hand, deck: s.deck, reg: __t.regular() }; }");
ok("5_no_regular_hand0", inj5 === true && clr5 === true && s5.reg === "" &&
  s5.hand[0] === "cannon" && s5.hand.length === 5 && s5.deck === 31 &&
  s5.hand.every(function (x) { return x === "cannon"; }), JSON.stringify(s5));

// 6. regular 指向 0 張卡 → save 自動清空
await boot();
const inj6 = await inject({ cannon: 40, wide: 5, bomb: 5, recover: 5, widesword: 4, spread: 4, homing: 4, barrier: 4 }, deck5, "barrier");
await ev("() => __t.openDeck(true)");
await wait(200);
const s6a = await ev("() => ({ reg: document.getElementById('dv-reg').textContent, total: document.getElementById('dv-total').textContent })");
await ev("() => document.getElementById('dv-save').click()");
await wait(250);
const s6b = await ev("() => ({ reg: __t.regular(), saved: __t.load().collection.regular, msg: document.getElementById('dv-msg').textContent, errs: window.__errs || 0 })");
ok("6_clear_zero_count", inj6 === true && s6a.total === "36/36" && s6b.saved === "" && s6b.reg === "" &&
  s6b.msg === "已儲存" && s6b.errs === 0, JSON.stringify({ s6a: s6a, s6b: s6b }));

const pass = Object.keys(R).filter((k) => R[k].ok).length;
const total = Object.keys(R).length;
console.log(JSON.stringify({ pass: pass, total: total, R: R }, null, 1));
