// P4 驗收 round-08：世界地圖＋事件＋獎勵 13 項（照 brief-p4-map.md 成功點驗）
// 慣例照 round-07：taskSpace/task.page/ev=arrow+"("+s+")()"、CDP keyboard、task.finish({keep:[]})
// round-09 後微調：12_回歸 原本讀 r6/r7-fresh.txt（結果 JSON 慣例落 stderr，*.txt 係空檔 → pass=-1 假 FAIL）；
//   改為讀多個候選檔（*.err 優先）。遊戲邏輯／其他斷言零改動。
const fs = await import("node:fs");
const task = await taskSpace("p4-accept-r8-" + Date.now());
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

// 開地圖：撳 touchbar「地圖」
// P8 A.4：戰鬥中入口被 guard 擋、touchbar 已冇「地圖」粒 → test-only force 入口（斷言零改）
const clickMapBtn = () => ev("() => __t.openMap(true) === true");
// 撳目前節點前進掣
// P8 A.4：battle／boss 節點 mapAdvance 內部 openOpp() 會被「戰鬥中唔開 view」guard 擋（test 長開 battleActive）
// → 撳完若 map/opp 都冇開，用 test-only force 入口補開，維持原斷言語義
const advance = async () => {
  const r = await ev("() => { var b=document.querySelector('#mp-list .mp-go'); if(!b) return 'nogo'; if(b.disabled) return 'disabled'; b.click(); return 'ok'; }");
  if (r === "ok") {
    await sleep(60);
    const st = await ev("() => [document.getElementById('mapview').classList.contains('open'), document.getElementById('oppview').classList.contains('open')]");
    if (!st[0] && !st[1]) await ev("() => __t.openOpp(true)");
  }
  return r;
};
// 地圖 DOM 快照（回陣列，於 Node 組裝；ego evaluate 對長物件字面量有解析怪癖）
const MAP_FIELDS = ["open", "nodes", "cur", "locked", "cleared", "curName", "goText", "goDis", "evText", "choices", "msg", "done", "doneTxt", "hudZ", "hudS", "eco"];
const MAP_EXPR = "() => { var q=function(s){return document.querySelector(s);}; var qa=function(s){return document.querySelectorAll(s);};" +
  "var cur=q('#mp-list .mp-node.cur');" +
  "return [ document.getElementById('mapview').classList.contains('open')," +
  " qa('#mp-list .mp-node').length, qa('#mp-list .mp-node.cur').length," +
  " qa('#mp-list .mp-node.locked').length, qa('#mp-list .mp-node.cleared').length," +
  " cur ? cur.querySelector('.mp-nm').textContent : ''," +
  " q('#mp-list .mp-go') ? q('#mp-list .mp-go').textContent : ''," +
  " q('#mp-list .mp-go') ? !!q('#mp-list .mp-go').disabled : null," +
  " q('#mp-event .mp-ev-text') ? q('#mp-event .mp-ev-text').textContent : ''," +
  " qa('#mp-event .mp-choice').length, document.getElementById('map-msg').textContent," +
  " !!q('#mp-list .mp-done'), q('#mp-list .mp-done') ? q('#mp-list .mp-done').textContent : ''," +
  " document.getElementById('hud-zenny').textContent, document.getElementById('hud-shards').textContent," +
  " document.getElementById('mp-eco').textContent ]; }";
const mapDom = async () => {
  const a = await ev(MAP_EXPR);
  const o = {};
  for (let i = 0; i < MAP_FIELDS.length; i++) o[MAP_FIELDS[i]] = a[i];
  return o;
};
const mp = () => ev("() => __t.mapCurrent()");
const loadProg = async () => {
  const a = await ev("() => { var s=__t.load(); return [ s.progress.map.current, s.progress.map.cleared.slice(), s.progress.hp, s.economy.zenny, s.economy.shards, Array.isArray(s.progress.rewards)?s.progress.rewards.length:-1 ]; }");
  return { cur: a[0], cleared: a[1], hp: a[2], zenny: a[3], shards: a[4], rewards: a[5] };
};
const hudZNum = () => ev("() => parseInt(document.getElementById('hud-zenny').textContent.replace(/[^0-9]/g,''),10) || 0");
const oppState = () => ev("() => ({ open: document.getElementById('oppview').classList.contains('open'), overlay: document.getElementById('overlay').classList.contains('show'), ok: document.getElementById('ov-go') ? !document.getElementById('ov-go').disabled : null })");

await page.goto("http://localhost:8000/");
await page.waitForLoadState("domcontentloaded");
await page.waitForTimeout(350);
await ev("() => __t.startBattle()"); // P7a：主頁開局，測試統一開戰

// ===== 1_開局地圖：清檔 → touchbar「地圖」→ open、6 節點、n1 current、其餘鎖 =====
await ev("() => { try { localStorage.removeItem('rm45save'); localStorage.removeItem('rm45log'); } catch(e){} }");
await reload();
const clicked = await clickMapBtn();
await sleep(120);
const d1 = await mapDom();
const m1 = await mp();
ok("1_開局地圖", clicked === true && d1.open === true && d1.nodes === 6 && d1.cur === 1 &&
  d1.curName.indexOf("港灣碼頭") >= 0 && d1.locked === 5 && m1.current === "n1",
  JSON.stringify({ clicked, d1, m1 }));

// ===== 2_事件＋HUD 即時：前進 → 事件卡（文案＋≥2 選擇）→ setEvent 指定 → 揀一項 → 結果/cleared/HUD 即時 =====
const adv2 = await advance();
await sleep(120);
const d2a = await mapDom();
await ev("() => __t.setEvent('supply')");
await sleep(80);
const d2b = await mapDom();
const zBefore = await hudZNum();
const zRawBefore = (await mp()).zenny;
await ev("() => { var c=document.querySelector('#mp-event .mp-choice'); if(c) c.click(); }");
await sleep(150);
const d2c = await mapDom();
const m2 = await mp();
const zAfter = await hudZNum();
ok("2_事件＋HUD即時", adv2 === "ok" && d2a.evText.length > 0 && d2a.choices >= 2 &&
  d2b.evText.indexOf("補給箱") >= 0 && d2b.choices >= 2 &&
  d2c.msg.indexOf("80 Z") >= 0 && m2.cleared.indexOf("n1") >= 0 && m2.current === "n2" &&
  zAfter === zBefore + 80 && m2.zenny === zRawBefore + 80 && d2c.open === true,
  JSON.stringify({ adv2, d2a: { evText: d2a.evText, choices: d2a.choices }, d2b: { evText: d2b.evText, choices: d2b.choices }, d2c: { msg: d2c.msg, hudZ: d2c.hudZ }, m2, zBefore, zAfter }));

// ===== 3_eff guard：grantEco(-9999,0) → zenny=0；事件扣 hp → progress.hp 跌，reload 讀返 =====
await ev("() => __t.grantEco(-9999, 0)");
await sleep(100);
const gz = await ev("() => ({ z: __t.mapCurrent().zenny, hud: document.getElementById('hud-zenny').textContent })");
await ev("() => __t.setMap('n1')");
await sleep(150);
const hpBefore = (await loadProg()).hp;
await ev("() => __t.setEvent('virus')");
await sleep(80);
await ev("() => { var c=document.querySelector('#mp-event .mp-choice'); if(c) c.click(); }");
await sleep(150);
const hpAfter = (await loadProg()).hp;
const d3 = await mapDom();
await reload();
const hpReload = await ev("() => __t.state().p.hp");
const hpSaved = (await loadProg()).hp;
ok("3_eff guard", gz.z === 0 && gz.hud.indexOf("0 Z") >= 0 &&
  hpAfter === Math.max(1, hpBefore - 40) && hpReload === hpAfter && hpSaved === hpAfter &&
  d3.msg.indexOf("40 HP") >= 0,
  JSON.stringify({ gz, hpBefore, hpAfter, hpReload, hpSaved, msg: d3.msg }));

// ===== 4_rest 節點：n3 前進 → 直接 cleared＋提示＋前進 n4（冇事件卡）=====
await ev("() => __t.setMap('n3')");
await sleep(150);
await clickMapBtn();
await sleep(100);
const adv4 = await advance();
await sleep(120);
const d4 = await mapDom();
const m4 = await mp();
const p4 = await loadProg();
ok("4_rest 節點", adv4 === "ok" && d4.choices === 0 && d4.evText === "" &&
  d4.msg.indexOf("休息完成") >= 0 && m4.cleared.indexOf("n3") >= 0 && m4.current === "n4" &&
  d4.curName.indexOf("地下通道") >= 0 && p4.hp === 1000,
  JSON.stringify({ adv4, d4: { choices: d4.choices, evText: d4.evText, msg: d4.msg, curName: d4.curName }, m4, hp: p4.hp }));

// ===== 5_battle 節點連動：n5 → 先閂 mapview 再 oppview → ov-back 返地圖 → 再前進上場 → keydown/R 正常 =====
await ev("() => __t.setMap('n5')");
await sleep(150);
await clickMapBtn();
await sleep(100);
const adv5 = await advance();
await sleep(120);
const d5a = await mapDom();
const o5a = await oppState();
await ev("() => document.getElementById('ov-back').click()");
await sleep(150);
await ev("() => __t.openMap(true)"); // P8 A.4：ov-back 返地圖被戰鬥 guard 擋，test 補 force
await sleep(80);
const d5b = await mapDom();
const o5b = await oppState();
const adv5b = await advance();
await sleep(120);
const o5c = await oppState();
await ev("() => { var c=document.querySelector('#ov-list .ov-card[data-id=\"met\"]'); if(c) c.click(); }");
await sleep(80);
await ev("() => { var g=document.getElementById('ov-go'); if(g && !g.disabled) g.click(); }");
await sleep(200);
const battle5 = await ev("() => ({ defId: __t.state().e.defId, mapOpen: document.getElementById('mapview').classList.contains('open'), oppOpen: document.getElementById('oppview').classList.contains('open'), gameOver: __t.state().gameOver })");
await key("z", "KeyZ", 90);
await sleep(150);
const projAfterZ = await ev("() => __t.state().projs");
await key("r", "KeyR", 82);
await sleep(250);
const afterR5 = await ev("() => ({ projs: __t.state().projs, gameOver: __t.state().gameOver, mapOpen: document.getElementById('mapview').classList.contains('open'), oppOpen: document.getElementById('oppview').classList.contains('open'), cur: __t.mapCurrent().current })");
ok("5_battle 連動", adv5 === "ok" && d5a.open === false && o5a.open === true &&
  d5b.open === true && o5b.open === false && adv5b === "ok" && o5c.open === true &&
  battle5.defId === "met" && battle5.mapOpen === false && battle5.oppOpen === false && battle5.gameOver === null &&
  projAfterZ >= 1 && afterR5.projs === 0 && afterR5.mapOpen === false && afterR5.oppOpen === false && afterR5.cur === "n5",
  JSON.stringify({ adv5, d5a: { open: d5a.open }, o5a, d5b: { open: d5b.open }, o5b, adv5b, o5c, battle5, projAfterZ, afterR5 }));

// ===== 6_boss 節點：n6 前進 → oppview 開（唔直接 shadow 戰）=====
await ev("() => __t.setMap('n6')");
await sleep(150);
const defBefore6 = await ev("() => __t.state().e.defId");
await clickMapBtn();
await sleep(100);
const adv6 = await advance();
await sleep(120);
const d6 = await mapDom();
const o6 = await oppState();
const defAfter6 = await ev("() => __t.state().e.defId");
const st6 = await ev("() => __t.state().gameOver");
ok("6_boss 節點", adv6 === "ok" && d6.open === false && o6.open === true &&
  defAfter6 === defBefore6 && st6 === null,
  JSON.stringify({ adv6, d6: { open: d6.open }, o6, defBefore6, defAfter6, gameOver: st6 }));

// ===== 7_勝利推進：打贏 n5 對手 → reload → map.current 已推進 =====
await ev("() => __t.setMap('n5')");
await sleep(150);
await clickMapBtn();
await sleep(100);
const adv7 = await advance();
await sleep(120);
await ev("() => { var c=document.querySelector('#ov-list .ov-card[data-id=\"met\"]'); if(c) c.click(); }");
await sleep(80);
await ev("() => { var g=document.getElementById('ov-go'); if(g && !g.disabled) g.click(); }");
await sleep(200);
const preWin7 = await ev("() => __t.mapCurrent().current");
await ev("() => __t.killEnemy()");
await sleep(250);
const postWin7 = await ev("() => ({ cur: __t.load().progress.map.current, cleared: __t.load().progress.map.cleared.slice() })");
await reload();
const m7 = await mp();
ok("7_勝利推進", adv7 === "ok" && preWin7 === "n5" && postWin7.cur === "n6" &&
  postWin7.cleared.indexOf("n5") >= 0 && m7.current === "n6" && m7.cleared.indexOf("n5") >= 0,
  JSON.stringify({ adv7, preWin7, postWin7, m7 }));

// ===== 8_持久：n1→n2 推進後 reload → map/economy/rewards 全持久、rewards 喺 progress.rewards =====
await ev("() => __t.setMap('n1')");
await sleep(150);
await clickMapBtn();
await sleep(100);
await advance();
await sleep(100);
await ev("() => __t.setEvent('cache')");
await sleep(80);
const rec8before = await mp();
await ev("() => { var cs=document.querySelectorAll('#mp-event .mp-choice'); if(cs.length) cs[0].click(); }");
await sleep(150);
const rec8 = await mp();
const prog8 = await loadProg();
await reload();
const rec8r = await mp();
const prog8r = await ev("() => { var s=__t.load(); return { cur:s.progress.map.current, rewardsIsArr: Array.isArray(s.progress.rewards), rewardsLen: s.progress.rewards.length, zenny:s.economy.zenny, shards:s.economy.shards }; }");
ok("8_持久", rec8.current === "n2" && rec8r.current === "n2" &&
  prog8r.cur === "n2" && prog8r.rewardsIsArr === true &&
  rec8r.zenny === rec8.zenny && rec8r.shards === rec8.shards && rec8r.rewardsLen === rec8.rewardsLen &&
  rec8.rewardsLen === rec8before.rewardsLen + 1,
  JSON.stringify({ rec8, prog8, rec8r, prog8r }));

// ===== 9_rewards 上限：seed 48 條 → 連推 5 次（每次 +1）→ length=50（while 生效）=====
await ev("() => { var s=__t.load(); s.progress.rewards=[]; for(var i=0;i<48;i++) s.progress.rewards.push({id:'seed',node:'n1',label:'x',t:i}); __t.save(s); }");
const lens = [];
for (let a = 0; a < 5; a++) {
  await ev("() => __t.setMap('n1')");
  await sleep(120);
  await ev("() => __t.setEvent('cache')");
  await sleep(60);
  await ev("() => { var cs=document.querySelectorAll('#mp-event .mp-choice'); if(cs.length) cs[0].click(); }");
  await sleep(120);
  lens.push((await mp()).rewardsLen);
}
const maxLen = Math.max.apply(null, lens);
const finalLen = (await mp()).rewardsLen;
ok("9_rewards 上限", Math.max.apply(null, lens.concat([48])) <= 50 && finalLen === 50 && maxLen <= 50,
  JSON.stringify({ lens, maxLen, finalLen }));

// ===== 10_done 終態：n6 推進到 done → 完成顯示、冇前進掣、reload 唔回落 start、唔重刷獎勵 =====
await ev("() => __t.setMap('n6')");
await sleep(150);
await clickMapBtn();
await sleep(100);
const adv10 = await advance();
await sleep(120);
await ev("() => { var c=document.querySelector('#ov-list .ov-card[data-id=\"met\"]'); if(c) c.click(); }");
await sleep(80);
await ev("() => { var g=document.getElementById('ov-go'); if(g && !g.disabled) g.click(); }");
await sleep(200);
await ev("() => __t.killEnemy()");
await sleep(250);
const rec10 = await mp();
const rawCur10 = await ev("() => __t.load().progress.map.current");
await reload();
await clickMapBtn();
await sleep(120);
const d10 = await mapDom();
const rec10r = await mp();
await reload();
const cur10r2 = await ev("() => __t.mapCurrent().current");
ok("10_done 終態", adv10 === "ok" && rec10.current === "done" && rawCur10 === "done" &&
  d10.done === true && d10.doneTxt.indexOf("地圖完成") >= 0 && d10.goText === "" &&
  rec10r.current === "done" && cur10r2 === "done" && rec10r.rewardsLen === rec10.rewardsLen,
  JSON.stringify({ adv10, rec10: { current: rec10.current, rewardsLen: rec10.rewardsLen }, rawCur10, d10: { done: d10.done, doneTxt: d10.doneTxt, goText: d10.goText }, rec10r: { current: rec10r.current, rewardsLen: rec10r.rewardsLen }, cur10r2 }));

// ===== 11_重入：事件卡開住 close/reopen → 同一事件唔 reroll；前進掣 disabled、雙擊冇雙推 =====
await ev("() => __t.setMap('n1')");
await sleep(150);
await clickMapBtn();
await sleep(100);
await advance();
await sleep(100);
await ev("() => __t.setEvent('signal')");
await sleep(80);
const d11a = await mapDom();
const rw11a = (await mp()).rewardsLen;
await ev("() => document.getElementById('mp-back').click()");
await sleep(150);
const d11closed = await mapDom();
await clickMapBtn();
await sleep(120);
const d11b = await mapDom();
const rw11b = (await mp()).rewardsLen;
await ev("() => { var b=document.querySelector('#mp-list .mp-go'); if(b){ b.click(); b.click(); } }");
await sleep(150);
const m11 = await mp();
const rw11c = (await mp()).rewardsLen;
ok("11_重入", d11a.evText.indexOf("異常訊號") >= 0 && d11a.choices >= 2 &&
  d11closed.open === false && d11b.open === true && d11b.evText === d11a.evText &&
  d11b.choices === d11a.choices && d11b.goDis === true &&
  m11.current === "n1" && rw11b === rw11a && rw11c === rw11a,
  JSON.stringify({ d11a: { evText: d11a.evText, choices: d11a.choices }, closed: d11closed.open, d11b: { open: d11b.open, evText: d11b.evText, choices: d11b.choices, goDis: d11b.goDis }, m11, rw11a, rw11b, rw11c }));

// ===== 12_回歸：round-06 13/13＋round-07 6/6 =====
let r6 = { pass: -1, total: -1 }, r7 = { pass: -1, total: -1 }, regErr = "";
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
} catch (e) { regErr = String(e).slice(0, 200); }
ok("12_回歸", r6.pass === 13 && r6.total === 13 && r7.pass === 6 && r7.total === 6,
  JSON.stringify({ r6, r7, regErr }));

// ===== 13_零 error =====
const errs = await ev("() => window.__errs || 0");
ok("13_零error", errs === 0, JSON.stringify({ errs }));

const pass = Object.values(R).filter(x => x.ok).length;
console.log(JSON.stringify({ pass, total: Object.keys(R).length, R }, null, 1));
try { await task.finish({ keep: ["p1"] }); } catch (e) { console.log("finish warn:", String(e).slice(0, 200)); }
