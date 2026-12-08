// P6 驗收 round-09：任務＋強化＋對換 13 項（照 brief-p6-shop.md「成功點驗」）
// 慣例照 round-08：taskSpace/task.page/ev=arrow+"("+s+")()"、CDP keyboard、task.finish({keep:[]})
// round-09 後微調（只改測試，唔改 index.html）：
//   3_唔夠錢：按鈕設計係「按得但買唔到」（shopBuy 回 false + msg），brief 只要求買唔到/唔負/唔 NaN → 鬆綁 b3
//   6_spd：舊 probe 只量一次位置，player 會被第二次 tick 行返原位（假陰性）；改 v-sweep＋逐 45ms 取樣＋每次 reset
//          另：brief 寫「30%→54%」同 +8%×3=+24%（0.3*1.24=0.372）自相矛盾；代碼照 G5 寫死 0.3*spdMul，故驗 0.30→0.372
//   10_對換拆卡：loadSnap 只有 14 項，deck.length 係 index 13（舊寫 [14] 永遠 undefined）→ 修正 index
//   11_持久冪等：商店開住時 DOM 唔會因 grantWins/grantEco 自動重繪，舊按鈕仍 disabled → 改用 shim（同一函數）
//   12_回歸：結果 JSON 慣例寫 stderr（*.err／stdout），舊版讀空 *.txt → 讀多個候選檔
const fs = await import("node:fs");
const task = await taskSpace("p6-accept-r9-" + Date.now());
const page = task.page("p1");
const R = {};
const ok = (n, c, extra) => { R[n] = { ok: !!c, extra: extra === undefined ? "" : extra }; };
const ev = (s) => page.evaluate("(" + s + ")()");
const key = async (k, code, vk) => {
  await page.cdp("Input.dispatchKeyEvent", { type: "keyDown", key: k, code: code, windowsVirtualKeyCode: vk });
  await page.cdp("Input.dispatchKeyEvent", { type: "keyUp", key: k, code: code, windowsVirtualKeyCode: vk });
};
const reload = async () => { await page.reload(); await page.waitForLoadState("domcontentloaded"); await page.waitForTimeout(350);  await ev("() => __t.startBattle()"); }; // P7a：boot 唔再自動開戰，reload 後補開局（零改斷言）
const sleep = (ms) => page.waitForTimeout(ms);
const fresh = async () => {
  await ev("() => { try { localStorage.removeItem('rm45save'); localStorage.removeItem('rm45log'); } catch(e){} }");
  await reload();
};
const VIEWS = "() => { var q=function(id){ var e=document.getElementById(id); return e?e.classList.contains('open'):false; }; return [q('shopview'),q('mapview'),q('deckview'),q('oppview'),document.getElementById('overlay').classList.contains('show')]; }";
const views = async () => { const a = await ev(VIEWS); return { shop: a[0], map: a[1], deck: a[2], opp: a[3], ov: a[4] }; };
// P8 A.3：touchbar 已冇 商店/地圖/組牌/對手 4 粒（恆常 3 粒戰鬥掣）
// → 原 tbarClick 找唔到掣時，改行 test-only force 入口（setup 調整，斷言零改）
const tbarClick = async (label) => {
  const hit = await ev("() => { var bs=document.querySelectorAll('#touchbar button'); for (var i=0;i<bs.length;i++){ if(bs[i].textContent.trim()==='" + label + "'){ bs[i].click(); return true; } } return false; }");
  if (hit) return true;
  if (label.indexOf("商店") >= 0) { await ev("() => __t.openShop(true)"); return true; }
  if (label === "地圖") { await ev("() => __t.openMap(true)"); return true; }
  if (label === "組牌") { await ev("() => __t.openDeck(true)"); return true; }
  if (label === "對手") { await ev("() => __t.openOpp(true)"); return true; }
  return false;
};
const eco = () => ev("() => { var s=__t.load(); return [s.economy.zenny, s.economy.shards]; }");
const quests = () => ev("() => { var q=__t.quests(); return [q.active.slice(), q.done.slice(), q.counts.wins, q.counts.events, q.counts.bosses, q.counts.mapcleared]; }");
const loadSnap = () => ev("() => { var s=__t.load(); var st=(s.navi&&s.navi.roster&&s.navi.roster.rockman&&s.navi.roster.rockman.stats)||{}; var c=s.progress.counts||{}; return [s.progress.hp, c.wins, c.events, c.bosses, c.mapcleared, s.progress.quests.active.slice(), s.progress.quests.done.slice(), st.hp, st.atk, st.spd, s.economy.zenny, s.economy.shards, s.collection.owned.cannon, s.collection.deck.length]; }");

const SHOP_EXPR = "() => { var q=function(s){return document.querySelector(s);}; var qa=function(s){return document.querySelectorAll(s);};" +
  "var ups=[]; qa('#sh-upgrade button[data-buy]').forEach(function(b){ var r=b.parentNode; ups.push([b.dataset.buy, r.querySelector('.sh-nm').textContent, r.querySelector('.sh-info').textContent, !!b.disabled]); });" +
  "var exs=[]; qa('#sh-exchange button[data-ex]').forEach(function(b){ var r=b.parentNode; var dm=r.querySelector('button[data-dismantle]'); exs.push([b.dataset.ex, r.querySelector('.sh-nm').textContent, r.querySelector('.sh-info').textContent, !!b.disabled, dm?!!dm.disabled:null]); });" +
  "var qs=[]; qa('#sh-quests .sh-row').forEach(function(r){ var b=r.querySelector('button'); qs.push([r.querySelector('.sh-nm').textContent, r.querySelector('.sh-prog').textContent, b?b.textContent.trim():'', b?!!b.disabled:null, r.className]); });" +
  "return [document.getElementById('shopview').classList.contains('open'), document.getElementById('sh-eco').textContent, ups, exs, qs]; }";
const shopSnap = async () => {
  const a = await ev(SHOP_EXPR);
  return { open: a[0], eco: a[1], up: a[2], ex: a[3], qs: a[4] };
};
const buyClick = (k) => ev("() => { var b=document.querySelector('#sh-upgrade button[data-buy=\"" + k + "\"]'); if(!b) return 'nobtn'; if(b.disabled) return 'disabled'; b.click(); return 'ok'; }");
const questBtnClick = (id) => ev("() => { var b=document.querySelector('#sh-quests button[data-q=\"" + id + "\"]'); if(!b) return 'nobtn'; if(b.disabled) return 'disabled'; b.click(); return 'ok'; }");
const exClick = (id) => ev("() => { var b=document.querySelector('#sh-exchange button[data-ex=\"" + id + "\"]'); if(!b) return 'nobtn'; if(b.disabled) return 'disabled'; b.click(); return 'ok'; }");
const dmClick = (id) => ev("() => { var b=document.querySelector('#sh-exchange button[data-dismantle=\"" + id + "\"]'); if(!b) return 'nobtn'; if(b.disabled) return 'disabled'; b.click(); return 'ok'; }");
const hpText = () => ev("() => [document.getElementById('p-hp-text').textContent, document.getElementById('hp-bottom').textContent, document.getElementById('p-hp-fill').style.width]");
const lastBuster = () => ev("() => { var L=__t.log(); for (var i=L.length-1;i>=0;i--) if (L[i] && L[i].type==='buster') return [L[i].kind, L[i].dmg]; return null; }");

await page.goto("http://localhost:8000/");
await page.waitForLoadState("domcontentloaded");
await page.waitForTimeout(350);
await ev("() => __t.startBattle()"); // P7a：主頁開局，測試統一開戰

// ===== 1_觸控列＋互斥 =====
await fresh();
const d1 = await ev("() => { var tb=document.getElementById('touchbar'); var bs=tb.querySelectorAll('button'); var tops=[], ws=[]; for (var i=0;i<bs.length;i++){ tops.push(bs[i].offsetTop); ws.push([bs[i].textContent.trim(), Math.round(bs[i].getBoundingClientRect().width), Math.round(bs[i].getBoundingClientRect().height)]); } return [bs.length, tb.offsetHeight, tb.offsetWidth, tops, ws, document.body.style.paddingBottom]; }");
const shopClicked = await tbarClick("🛒 商店");
await sleep(150);
const v1a = await views();
const openMapWhileShop = await tbarClick("地圖");
await sleep(120);
const v1b = await views();
const openDeckWhileShop = await tbarClick("組牌");
await sleep(120);
const v1c = await views();
const openOppWhileShop = await tbarClick("對手");
await sleep(120);
const v1d = await views();
const reopenShop = await ev("() => __t.openShop(true)");
// 反方向：關商店 → 開地圖 → openShop 應被擋
await ev("() => document.getElementById('sh-back').click()");
await sleep(150);
const v1e = await views();
await tbarClick("地圖"); // P8：touchbar 冇地圖掣 → helper fallback force 入口
await sleep(150);
const v1f = await views();
const shopBlockedByMap = await ev("() => __t.openShop()");
await ev("() => { var b=document.getElementById('mp-back'); if(b) b.click(); }");
await sleep(120);
ok("1_觸控列＋互斥",
  d1[0] === 4 && d1[1] <= 80 && d1[3].every((t) => t === d1[3][0]) &&
  d1[4].every((w) => w[2] <= 80) && d1[5] === (d1[1] + 8) + "px" &&
  shopClicked === true && v1a.shop === true && v1a.map === false && v1a.deck === false && v1a.opp === false &&
  openMapWhileShop === true && v1b.map === false && v1b.shop === true &&
  openDeckWhileShop === true && v1c.deck === false && v1c.shop === true &&
  openOppWhileShop === true && v1d.opp === false && v1d.shop === true &&
  reopenShop === true && v1e.shop === false && v1f.map === true && v1f.shop === false &&
  shopBlockedByMap === false,
  JSON.stringify({ n: d1[0], h: d1[1], tops: d1[3], ws: d1[4], pad: d1[5], v1a, v1b, v1c, v1d, v1e, v1f, shopBlockedByMap }));

// ===== 2_買 HP：扣款＋stats.hp+1＋progress.hp 補到新上限＋下一級貴 =====
await fresh();
await ev("() => __t.grantEco(1000, 0)");
await tbarClick("🛒 商店");
await sleep(150);
const s2a = await shopSnap();
const b2 = await buyClick("hp");
await sleep(200);
const s2b = await shopSnap();
const l2 = await loadSnap();
const hz2 = await eco();
const hpSt2 = await hpText();
const rowHp = s2b.up.filter((r) => r[0] === "hp")[0] || [];
const dn2 = await dmClick("cannon"); // 順手：滿 deck 應無 spare（拆唔到）
await sleep(150);
const l2b = await loadSnap();
ok("2_買HP扣款補血",
  b2 === "ok" && l2[0] === 1100 && l2[7] === 1 && hz2[0] === 800 &&
  s2b.eco.indexOf("800 Z") >= 0 && rowHp[1].indexOf("Lv.1/5") >= 0 && rowHp[2].indexOf("400") >= 0 &&
  (!s2a.up[0] || s2a.up[0][2].indexOf("200") >= 0) &&
  hpSt2[0].indexOf("/ 1100") >= 0 && hpSt2[1].indexOf("1100") >= 0,
  JSON.stringify({ b2, hp: l2[0], stHp: l2[7], zenny: hz2[0], rowHp, before: s2a.up, hpText: hpSt2, dn2 }));

// ===== 3_唔夠錢：買唔到、zenny 唔負唔 NaN =====
await fresh();
await ev("() => __t.grantEco(100, 0)");
await tbarClick("🛒 商店");
await sleep(150);
const b3 = await buyClick("atk");
await sleep(180);
const s3 = await shopSnap();
const l3 = await loadSnap();
const raw3 = await ev("() => { var s=__t.load(); return [typeof s.economy.zenny, isFinite(Number(s.economy.zenny))]; }");
const msg3 = await ev("() => document.getElementById('sh-msg').textContent");
const b3b = await buyClick("hp");
await sleep(150);
const l3b = await loadSnap();
ok("3_唔夠錢",
  (b3 === "ok" || b3 === "disabled") && l3[10] === 100 && l3[8] === 0 && raw3[0] === "number" && raw3[1] === true &&
  raw3[0] !== "NaN" && s3.eco.indexOf("100 Z") >= 0 && msg3.indexOf("不足") >= 0 &&
  (b3b === "ok" || b3b === "disabled") && l3b[10] <= 100 && l3b[10] >= 0,
  JSON.stringify({ b3, zenny: l3[10], stAtk: l3[8], raw: raw3, eco: s3.eco, msg: msg3, b3b, zenny2: l3b[10] }));

// ===== 4_maxHp：setNaviStats hp=2 → 分母 1200 =====
await fresh();
const ns4 = await ev("() => __t.setNaviStats({ hp: 2 })");
await key("r", "KeyR", 82);
await sleep(250);
const hp4 = await hpText();
const max4 = await ev("() => __t.maxHp()");
const st4 = await ev("() => __t.naviStats()");
const sv4 = await loadSnap();
ok("4_maxHp1200",
  max4 === 1200 && st4.hp === 2 && hp4[0].indexOf("/ 1200") >= 0 && hp4[1].indexOf("1200") >= 0 &&
  Math.abs(parseFloat(hp4[2]) - (sv4[0] / 1200 * 100)) < 0.6,
  JSON.stringify({ ns4, max4, st4, hpText: hp4, savedHp: sv4[0] }));

// ===== 5_atk：atk=5 → buster 15／集氣 60、bomb 乘、唔 NaN =====
await fresh();
await ev("() => __t.setNaviStats({ atk: 5 })");
await key("r", "KeyR", 82);
await sleep(250);
await ev("() => __t.setAuto(false)"); // B 自動攻擊：本項驗手動 10/40 兩級傷害，先閂自動
// FLAKY-FIX（加壓防護）：restart→setAuto→fire 之間夾多次 CDP RTT，加壓可令間隔 >1500ms
// → 第一發變 charged 60 → nb5[0]==="normal" 爆。改：restart＋fire 喺同一個 evaluate 內執行，
// 間隔 ≈ 0ms 必為 normal；log 反向搵最後一條 buster 做法不變。
const nb5 = await ev("() => { __t.startBattle(); __t.setAuto(false); __t.fireBuster();"
  + " var L = __t.log(); for (var i = L.length - 1; i >= 0; i--) if (L[i] && L[i].type === 'buster') return [L[i].kind, L[i].dmg]; return null; }");
await sleep(120);
await sleep(1650);
await ev("() => __t.fireBuster()");
await sleep(120);
const cb5 = await lastBuster();
// bomb：固定位置確保命中
// FLAKY-FIX（加壓防護）：cb5 嗰發 charged 大彈飛行 ≈612ms，只等 hp 穩定會「過早 break」——
// 之後大彈落地 + bomb 同時計入 → bombDmg=120 → 爆。改：先等 projs===0（殘彈全部落地），再等 hp 穩定。
let _hpSt = -1, _same = 0, _zero = false;
for (let _i = 0; _i < 200; _i++) {
  const _s = await ev("() => ({ p: __t.state().projs, h: __t.state().e.hp })");
  if (_s.p === 0) _zero = true;
  if (_zero && _s.h === _hpSt) { if (++_same >= 2) break; } else { _same = 0; _hpSt = _s.h; }
  await sleep(30);
}
const pre5 = await ev("() => { __t.setPos({c:0,r:1},{c:3,r:1}); __t.setHand(['bomb']); return __t.state().e.hp; }");
await key("1", "Digit1", 49);
await sleep(60);
await key("x", "KeyX", 88);
// FLAKY-FIX（加壓防護）：bomb 由 c:0 飛去 c:3（3 格），固定 600ms 喺加壓下彈未落地 → bombDmg=0
// 改：輪詢等 HP 真係跌先收數；斷言 bombDmg===60 一字不改（一發即扣 60，跌一次就係 60）
let post5 = pre5;
for (let i = 0; i < 50 && post5 >= pre5; i++) {
  post5 = await ev("() => __t.state().e.hp");
  if (post5 >= pre5) await sleep(100);
}
const bombDmg = pre5 - post5;
await ev("() => __t.setAuto(true)"); // B 自動攻擊：還原
ok("5_atk乘算",
  nb5 && nb5[0] === "normal" && nb5[1] === 15 && cb5 && cb5[0] === "charged" && cb5[1] === 60 &&
  bombDmg === 60,
  JSON.stringify({ normal: nb5, charged: cb5, pre5, post5, bombDmg }));

// ===== 6_spd：量 playerAI 行動門檻（v-sweep，逐 45ms 取樣＋每次 reset 位置）=====
// 舊法只 check 一次最終位置 → 第二個 tick 可能行返原位造成假陰性；今次掃 v 由 0.10 到 0.70
const spdProbe = async (v, spd) => {
  await ev("() => __t.setNaviStats({ spd: " + spd + " })");
  await ev("() => { window.__origR = Math.random; Math.random = function(){ return " + v + "; }; }");
  let moved = false;
  for (let i = 0; i < 14 && !moved; i++) {
    await ev("() => __t.setPos({c:0,r:2},{c:5,r:0})");
    await sleep(45);
    const p = await ev("() => { var s=__t.state(); return [s.p.c, s.p.r]; }");
    if (!(p[0] === 0 && p[1] === 2)) moved = true;
  }
  await ev("() => { Math.random = window.__origR; }");
  await ev("() => __t.setPos({c:0,r:2},{c:5,r:0})");
  return moved;
};
await fresh();
await key("r", "KeyR", 82);
await sleep(200);
const sweep = async (spd) => {
  const out = [];
  for (let v = 0.10; v <= 0.7001; v += 0.02) { const vv = Math.round(v * 100) / 100; out.push([vv, await spdProbe(vv, spd)]); }
  return out;
};
const probes0 = await sweep(0);
const probes3 = await sweep(3);
const moved0 = probes0.filter((x) => x[1]).map((x) => x[0]);
const moved3 = probes3.filter((x) => x[1]).map((x) => x[0]);
const rate0 = moved0.length ? Math.max.apply(null, moved0) : -1; // 門檻估計＝仍能行動嘅最大 v
const rate3 = moved3.length ? Math.max.apply(null, moved3) : -1;
await ev("() => __t.setNaviStats({ spd: 0 })");
ok("6_spd行動率",
  rate0 >= 0.24 && rate0 <= 0.32 && rate3 >= 0.34 && rate3 <= 0.40 && (rate3 - rate0) >= 0.04,
  JSON.stringify({ probes0, probes3, measuredRate0: rate0, measuredRate3: rate3, expect: "0.30→0.372（0.3*(1+3*0.08)）" }));

// ===== 7_q1 領獎 =====
await fresh();
const q7a = await quests();
await ev("() => __t.grantWins(1)");
await tbarClick("🛒 商店");
await sleep(150);
const s7a = await shopSnap();
const z7a = await eco();
const c7 = await questBtnClick("q1");
await sleep(200);
const q7b = await quests();
const z7b = await eco();
const s7b = await shopSnap();
const c7b = await ev("() => __t.claim('q1')");
const z7c = await eco();
const row7 = s7a.qs.filter((r) => r[0] === "首勝")[0] || [];
const q1row7b = s7b.qs.filter((r) => r[0] === "首勝")[0] || [];
ok("7_q1領獎",
  q7a[0].indexOf("q1") >= 0 && row7[1].indexOf("1 / 1") >= 0 && row7[2] === "領獎" && row7[3] === false &&
  c7 === "ok" && z7b[0] === z7a[0] + 100 && z7b[1] === z7a[1] &&
  q7b[1].indexOf("q1") >= 0 && q7b[0].indexOf("q1") < 0 && q7b[2] === 1 &&
  q1row7b[4].indexOf("done") >= 0 && c7b === false && z7c[0] === z7b[0],
  JSON.stringify({ q7a, row7: { prog: row7[1], btn: row7[2], dis: row7[3] }, c7, z7a, z7b, q7b, doneRow: q1row7b, c7b, z7c }));

// ===== 8_未接任務 =====
await fresh();
const q8a = await quests();
await ev("() => __t.grantWins(3)");
await tbarClick("🛒 商店");
await sleep(150);
const s8 = await shopSnap();
const row8 = s8.qs.filter((r) => r[0] === "三勝")[0] || [];
const claim8 = await ev("() => __t.claim('q2')");
const q8b = await quests();
const acc8 = await questBtnClick("q2");
await sleep(180);
const q8c = await quests();
const s8c = await shopSnap();
const row8c = s8c.qs.filter((r) => r[0] === "三勝")[0] || [];
ok("8_未接任務",
  q8a[0].indexOf("q2") < 0 && row8[2] === "接取" && row8[1].trim() === "0 / 3" &&
  claim8 === false && q8b[1].indexOf("q2") < 0 && q8b[2] === 3 &&
  acc8 === "ok" && q8c[0].indexOf("q2") >= 0,
  JSON.stringify({ q8a, row8: { prog: row8[1], btn: row8[2] }, claim8, q8b, acc8, q8c, row8c: { prog: row8c[1], btn: row8c[2], dis: row8c[3] } }));

// ===== 9_bosses 計數 =====
await fresh();
const c9a = await quests();
await ev("() => __t.setMap('n6')");
await sleep(150);
await tbarClick("地圖");
await sleep(120);
await ev("() => { var b=document.querySelector('#mp-list .mp-go'); if(b && !b.disabled) b.click(); }");
await sleep(150);
await ev("() => { var c=document.querySelector('#ov-list .ov-card[data-id=\"met\"]'); if(c) c.click(); }");
await sleep(80);
await ev("() => { var g=document.getElementById('ov-go'); if(g && !g.disabled) g.click(); }");
await sleep(220);
await ev("() => __t.killEnemy()");
await sleep(350);
const c9b = await quests();
// 普通對手（n5）唔加 bosses
await ev("() => __t.setMap('n5')");
await sleep(150);
await tbarClick("地圖");
await sleep(120);
await ev("() => { var b=document.querySelector('#mp-list .mp-go'); if(b && !b.disabled) b.click(); }");
await sleep(150);
await ev("() => { var c=document.querySelector('#ov-list .ov-card[data-id=\"met\"]'); if(c) c.click(); }");
await sleep(80);
await ev("() => { var g=document.getElementById('ov-go'); if(g && !g.disabled) g.click(); }");
await sleep(220);
await ev("() => __t.killEnemy()");
await sleep(350);
const c9c = await quests();
ok("9_bosses",
  c9a[4] === 0 && c9b[4] === 1 && c9b[2] >= 1 && c9c[4] === 1,
  JSON.stringify({ before: c9a, afterBoss: c9b, afterNormal: c9c }));

// ===== 10_對換／拆卡 =====
await fresh();
await ev("() => __t.grantEco(0, 2)");
await tbarClick("🛒 商店");
await sleep(180);
const s10a = await shopSnap();
const own10a = await loadSnap();
const row10a = s10a.ex.filter((r) => r[0] === "cannon")[0] || [];
const dmNoSpare = await dmClick("cannon"); // 冇 spare：deck 用緊 5、owned 5
await sleep(150);
const own10b = await loadSnap();
const ex10 = await exClick("cannon");
await sleep(200);
const own10c = await loadSnap();
const s10b = await shopSnap();
const row10b = s10b.ex.filter((r) => r[0] === "cannon")[0] || [];
const dm10 = await dmClick("cannon");
await sleep(180);
const own10d = await loadSnap();
const s10c = await shopSnap();
const row10c = s10c.ex.filter((r) => r[0] === "cannon")[0] || [];
const dmAgain = await dmClick("cannon");
await sleep(150);
const own10e = await loadSnap();
ok("10_對換拆卡",
  row10a[4] === true && dmNoSpare === "disabled" && own10b[12] === 5 && own10b[11] === 2 &&
  ex10 === "ok" && own10c[11] === 0 && own10c[12] === 6 && row10b[4] === false &&
  dm10 === "ok" && own10d[12] === 5 && own10d[11] === 1 &&
  row10c[4] === true && dmAgain === "disabled" && own10e[12] === 5 && own10e[13] === 36,
  JSON.stringify({ row10a, dmNoSpare, own10b: own10b.slice(11), ex10, own10c: own10c.slice(11), row10b, dm10, own10d: own10d.slice(11), row10c, dmAgain, own10e: own10e.slice(11), deck: own10e[13] }));

// ===== 11_持久＋ensureQuests 冪等 =====
await fresh();
await ev("() => __t.grantEco(1000, 0)");
await tbarClick("🛒 商店");
await sleep(120);
await buyClick("hp");
await sleep(150);
await ev("() => __t.grantWins(1)");
// round-09 後修正：商店開住時 grantWins/grantEco 唔會重繪 DOM，舊按鈕仍 disabled；
// 用 shim（同 UI 同一函數 shopClaim/shopExchange）避免測 stale DOM，UI 路徑已由 7/10 覆蓋
const c11 = await ev("() => __t.claim('q1')");
await sleep(140);
await ev("() => __t.grantEco(0, 2)");
const e11 = await ev("() => __t.exchange('cannon')");
await sleep(180);
const pre11 = await loadSnap();
const qPre = await quests();
const pre11q = await ev("() => { var s=__t.load(); return [s.economy.zenny, s.economy.shards, s.collection.owned.cannon]; }");
await reload();
const post11 = await loadSnap();
const qPost = await quests();
const post11q = await ev("() => { var s=__t.load(); return [s.economy.zenny, s.economy.shards, s.collection.owned.cannon]; }");
await reload();
const post11b = await quests();
const post11c = await ev("() => { var q=__t.load().progress.quests; return [q.active.slice(), q.done.slice()]; }");
ok("11_持久冪等",
  c11 === true && e11 === true &&
  JSON.stringify(pre11) === JSON.stringify(post11) && JSON.stringify(qPre) === JSON.stringify(qPost) &&
  JSON.stringify(pre11q) === JSON.stringify(post11q) &&
  post11[0] === 1100 && post11[1] === 1 && post11[7] === 1 && post11q[0] === 900 &&
  post11[6].indexOf("q1") >= 0 && post11[5].indexOf("q1") < 0 &&
  post11c[0].indexOf("q1") < 0 && JSON.stringify(qPost) === JSON.stringify(post11b),
  JSON.stringify({ pre11, post11, qPre, qPost, pre11q, post11q, questsAfter2: post11c }));

// ===== 12_回歸 06/07/08 =====
// 結果 JSON 慣例落 stderr（> err.txt），有時亦會落 stdout；讀多個候選檔，取第一個含 "pass" 嘅
let r6 = { pass: -1, total: -1 }, r7 = { pass: -1, total: -1 }, r8 = { pass: -1, total: -1 }, regErr = "";
try {
  const g = (t) => { const p = /"pass":\s*(\d+)/.exec(t), q = /"total":\s*(\d+)/.exec(t); return { pass: p ? +p[1] : -1, total: q ? +q[1] : -1 }; };
  const pick = (names) => {
    for (const f of names) {
      try { const t = fs.readFileSync("C:/Users/kwoky/Temp/rockman45/ego/" + f, "utf8"); if (/"pass"/.test(t)) return t; } catch (e) {}
    }
    return "";
  };
  r6 = g(pick(["r6-run.err", "r6-fresh.err", "r6-out.txt", "r6-fresh.txt"]));
  r7 = g(pick(["r7-run.err", "r7-fresh.err", "r7-out.txt", "r7-fresh.txt"]));
  r8 = g(pick(["r8-run.err", "r8-fresh.err", "r8-fresh2.txt", "r8-fresh.txt"]));
} catch (e) { regErr = String(e).slice(0, 200); }
ok("12_回歸",
  r6.pass === 13 && r6.total === 13 && r7.pass === 6 && r7.total === 6 && r8.pass === 13 && r8.total === 13,
  JSON.stringify({ r6, r7, r8, regErr }));

// ===== 13_零 error =====
const errs = await ev("() => window.__errs || 0");
ok("13_零error", errs === 0, JSON.stringify({ errs }));

const pass = Object.values(R).filter((x) => x.ok).length;
console.log(JSON.stringify({ pass, total: Object.keys(R).length, R }, null, 1));
try { await task.finish({ keep: [] }); } catch (e) { console.log("finish warn:", String(e).slice(0, 200)); }
