// ego/_moveA_probe.mjs —— 走位升級 A 探針（v2）
// 用法：node --import ./ego-shim.mjs _moveA_probe.mjs <label>
// A1 整合：清存檔→Met（fireMs1800，窗口乾淨）；慢彈 spd0.5 row0 ＋ 同行分支（免行動率閘）
//         PASS = 首 tick 必落 row2（safe-first）＋ 慢彈窗口內 hp 無損（真 hit 判定 = ground truth）
// A2 邏輯直測：moveThreat 數值（Infinity 序列化做 "Inf"）＋ pickMove 安全優先／前壓退後／wide 對行／冇威脅均勻
//         單測段先 clearTimers 隔離（停四 interval，慢彈 2.1s 飛走後零干擾）
// 輸出 ego/_moveA_probe_<label>.json；全過 EXIT=0，否則 EXIT=1
import fs from "node:fs";
import path from "node:path";

const LABEL = process.argv[2] || "run";
const task = await taskSpace("moveA-probe-" + Date.now());
const page = task.page("p1");
const ev = (s) => page.evaluate("(" + s + ")()");
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

await page.goto("http://localhost:8000/");
await page.waitForLoadState("complete");

const R = { label: LABEL, a1: {}, a2: {} };
const fails = [];
const chk = (cond, msg) => { if (!cond) fails.push(msg); };
const pos = () => ev(`() => { var s = __t.state(); return s.p ? { c: s.p.c, r: s.p.r, hp: s.p.hp } : null; }`);
// Infinity → "Inf"（JSON 冇 Infinity 字面量）
const thv = (cc, rr, h) => ev(`() => { var v = __t.moveThreat(${cc}, ${rr}, ${h}); return v === Infinity ? "Inf" : Math.round(v * 1000) / 1000; }`);

// ================= A1 整合：慢彈同行分支 =================
await ev(`() => { localStorage.removeItem("rm45save"); __t.startBattle(); __t.setAuto(false); __t.setMetFireMs(999999); }`); // 釘死 Met：消除 1800ms aim 追玩家行嘅窗口 flake
await sleep(200);
const hp0 = (await pos()).hp;
// 原子：setPos(player c1r1 / enemy c5r1 同行) ＋ 注入慢彈 row0（tIn=1.09s 到 player 欄）
await ev(`() => { __t.setHand([null, null, null, null, null]); __t.setPos({ c: 1, r: 1 }, { c: 5, r: 1 }); __t.clearLog(); __t.spawnE({ c: 4.62, r: 0, spd: 0.5, dmg: 8 }); }`);
const t0 = Date.now();
await sleep(700); // 首個 playerAI tick (500ms) 已過
const first = await pos();
R.a1.firstMove = first;
chk(first && first.r === 2, "A1 首tick冇落row2（safe-first失效）got " + JSON.stringify(first));
// 位置 trace（資訊用）＋ 1.6s 後 hp（慢彈 1.09–1.49s 佔 c=1 band；Met 子彈最早 t0+2.26s 先到，窗口乾淨）
const trace = [];
for (let i = 0; i < 16; i++) {
  trace.push({ at: Date.now() - t0, ...(await pos()) });
  await sleep(100);
}
R.a1.trace = trace;
R.a1.hp0 = hp0;
chk(trace[trace.length - 1].hp === hp0, "A1 慢彈窗口 hp 有損：" + hp0 + " → " + trace[trace.length - 1].hp);

// ================= A2 邏輯直測 =================
// 重開一局（restart 會 clearTimers＋projs 清零），單測喺 Met 首發 (1800ms) 前完成威脅段
await ev(`() => { __t.startBattle(); __t.setAuto(false); __t.setHand([null, null, null, null, null]); __t.spawnE({ c: 4.62, r: 0, spd: 0.5, dmg: 8 }); }`);
const th = { r0: await thv(1, 0, 1.2), r1: await thv(1, 1, 1.2), r2: await thv(1, 2, 1.2), far: await thv(1, 0, 0.5) };
R.a2.threat = th;
chk(Math.abs(th.r0 - 1.09) < 0.05, "A2 moveThreat(1,0) 應≈1.09 got " + th.r0);
chk(th.r1 === "Inf" && th.r2 === "Inf", "A2 隔離行應 Inf got " + JSON.stringify(th));
chk(th.far === "Inf", "A2 0.5s 窗口應睇唔到 1.09s 彈 got " + th.far);
// pickMove 安全優先：威脅格 = row0 兩格（(1,0) tIn1.09／(2,0) tIn0.73）；安全格 = (0,1)(1,2)
const dirs4 = [{ c: 1, r: 0 }, { c: 2, r: 0 }, { c: 0, r: 1 }, { c: 1, r: 2 }];
let bad = 0;
const picks = [];
for (let i = 0; i < 50; i++) {
  const p = await ev(`() => { var p = __t.pickMove(${JSON.stringify(dirs4)}); return p ? { c: p.c, r: p.r } : null; }`);
  picks.push(p);
  if (!p || p.r === 0) bad++;
}
R.a2.safeFirst = { bad: bad, sample: picks.slice(0, 5) };
chk(bad === 0, "A2 安全優先失效：50次中 " + bad + " 次揀咗威脅格");

// 隔離：停四 interval → 慢彈 2.1s 飛走 → 之後零子彈零 timer做純邏輯單測
await ev(`() => { __t.clearTimers(); }`);
await sleep(2400);
R.a2.projsAfterClear = await ev(`() => __t.state().projs`);
chk(R.a2.projsAfterClear === 0, "A2 隔離失敗：仲有 " + R.a2.projsAfterClear + " 粒彈");

// 前壓退後：enemy.c=3(≤4) 無彈 → 池內只准退後（c 更細）；hand 空手排除 wide 分支
await ev(`() => { __t.setPos({ c: 2, r: 1 }, { c: 3, r: 2 }); }`);
let retBad = 0;
const retPicks = [];
for (let i = 0; i < 30; i++) {
  const p = await ev(`() => { var p = __t.pickMove([{c:1,r:1},{c:2,r:0},{c:2,r:2}]); return { c: p.c, r: p.r }; }`);
  retPicks.push(p);
  if (p.c !== 1) retBad++;
}
R.a2.retreat = { bad: retBad, sample: retPicks.slice(0, 3) };
chk(retBad === 0, "A2 前壓退後失效：30次中 " + retBad + " 次冇退 c=1");

// wide 對行：手上有 wide、敵 c=5(唔前壓)、無彈 → 只准去 enemy.r 行
await ev(`() => { __t.setHand(["wide", null, null, null, null]); __t.setPos({ c: 2, r: 1 }, { c: 5, r: 0 }); }`);
let alBad = 0;
for (let i = 0; i < 30; i++) {
  const p = await ev(`() => { var p = __t.pickMove([{c:1,r:1},{c:2,r:0},{c:2,r:2}]); return { c: p.c, r: p.r }; }`);
  if (p.r !== 0) alBad++;
}
R.a2.align = { bad: alBad };
chk(alBad === 0, "A2 wide對行失效：30次中 " + alBad + " 次冇去 row0");

// 冇威脅先隨機：無彈、空手、敵遠 → 4 方向都要被選中（100 次，每方向 ≥5）
await ev(`() => { __t.setHand([null, null, null, null, null]); __t.setPos({ c: 1, r: 1 }, { c: 5, r: 2 }); }`);
const seen = { l: 0, r: 0, u: 0, d: 0 };
for (let i = 0; i < 100; i++) {
  const p = await ev(`() => { var p = __t.pickMove([{c:0,r:1},{c:2,r:1},{c:1,r:0},{c:1,r:2}]); return { c: p.c, r: p.r }; }`);
  if (p.c === 0) seen.l++; else if (p.c === 2) seen.r++; else if (p.r === 0) seen.u++; else seen.d++;
}
R.a2.random = seen;
chk(Math.min(seen.l, seen.r, seen.u, seen.d) >= 5, "A2 隨機分佈偏側：" + JSON.stringify(seen));

// ================= A3 持槍企穩（挑刺 P1 修驗證）=================
// wide in hand ＋ 同行 ＋ 無彈 → holdTicks 積 3 tick（500/1000/1500ms）企穩，tick2000 必郁（hold 上限）
// Met moveMs900 會郁走敵人斷同行 → 70ms pin loop 釘敵人喺 (5,1)（setPos 每次讀返玩家現位，唔郁玩家）
await ev(`() => { __t.startBattle(); __t.setAuto(false); __t.setHand(["wide", null, null, null, null]); __t.setPos({ c: 1, r: 1 }, { c: 5, r: 1 }); __t.clearLog(); }`);
let pinning = true;
const pinner = (async () => {
  while (pinning) {
    try {
      await ev(`() => { var s = __t.state(); if (s.p) __t.setPos({ c: s.p.c, r: s.p.r }, { c: 5, r: 1 }); }`);
    } catch (e) { /* page closing */ }
    await sleep(70);
  }
})();
const holdS = [];
await sleep(620); holdS.push(await pos());   // tick500 → hold1
await sleep(500); holdS.push(await pos());   // tick1000 → hold2
await sleep(500); holdS.push(await pos());   // tick1500 → hold3
await sleep(500); holdS.push(await pos());   // tick2000 → hold 上限，必郁
pinning = false; await pinner;
R.a3 = { samples: holdS };
chk(holdS[0].r === 1 && holdS[1].r === 1 && holdS[2].r === 1, "A3 持槍冇企穩（3 tick 內郁咗）：" + JSON.stringify(holdS.map(s => s.r)));
chk(holdS[3].r !== 1, "A3 hold 上限後冇郁（無限期企同行）：" + JSON.stringify(holdS[3]));

// ================= A4 二輪挑刺 2a 驗證：彈中斷 hold ＋ 貼身唔 hold =================
// (a) wide＋同行＋row1 慢彈 → moveThreat≠Inf → 例外失效 → tick500 必郁（r 離開 1）且 hp 無損
await ev(`() => { __t.startBattle(); __t.setAuto(false); __t.setHand(["wide", null, null, null, null]); __t.setPos({ c: 1, r: 1 }, { c: 5, r: 1 }); __t.clearLog(); __t.spawnE({ c: 4.62, r: 1, spd: 0.5, dmg: 8 }); }`);
await sleep(620);
const a4a = await pos();
// (b) 貼身：restart 清彈，敵人 pin 喺 c=3（距離 2 < 3 格）→ 距離唔夠，唔 hold → tick500 必郁（可能係前壓 horizontal，所以 chk c/r 任一變）
await ev(`() => { __t.startBattle(); __t.setAuto(false); __t.setHand(["wide", null, null, null, null]); __t.setPos({ c: 1, r: 1 }, { c: 3, r: 1 }); __t.clearLog(); }`);
let pinning2 = true;
const pinner2 = (async () => {
  while (pinning2) {
    try {
      await ev(`() => { var s = __t.state(); if (s.p) __t.setPos({ c: s.p.c, r: s.p.r }, { c: 3, r: 1 }); }`);
    } catch (e) { /* closing */ }
    await sleep(70);
  }
})();
await sleep(620);
const a4b = await pos();
pinning2 = false; await pinner2;
R.a4 = { a: a4a, b: a4b };
chk(a4a.r !== 1, "A4a 彈在窗冇中斷 hold（食彈風險）：" + JSON.stringify(a4a));
chk(a4a.hp === 1000, "A4a hp 損咗（避彈失敗）：" + JSON.stringify(a4a));
chk(a4b.c !== 1 || a4b.r !== 1, "A4b 貼身照 hold 白企（距離規則失效）：" + JSON.stringify(a4b));

// ================= A4c 三輪 P1-1/P1-2 驗證：spd1.4 高速彈見彈必中斷 =================
// (i) 數學層：spawnE spd1.4（spawn=enemy.c+0.5=5.5）→ moveThreat(1,1,1.2) 必須非 Inf（tIn=0.504s ≤1.2）
// (ii) 整合層：tick500 時彈已入帶/在途 → hold 中斷必郁；hp 必須 1000（郁走咗 → 彈 row1 打唔中）
await ev(`() => { __t.startBattle(); __t.setAuto(false); __t.setHand(["wide", null, null, null, null]); __t.setPos({ c: 1, r: 1 }, { c: 5, r: 1 }); __t.clearLog(); __t.spawnE({ c: 6.5, r: 1, spd: 1.4, dmg: 8 }); }`); // c6.5：tIn=0.634s，tick500 時 tIn≈0.134 → 134ms 邊際（5.5 會同500ms tick 撞 4ms 賽跑＝探針唔公平）
const tFast = await ev(`() => __t.moveThreat(1, 1, 1.2)`);
await sleep(620);
const a4c = await pos();
R.a4c = { moveThreat: tFast, pos: a4c };
chk(typeof tFast === "number" && tFast <= 1.2, "A4c moveThreat 漏咗 spd1.4 彈（應 ≤1.2）：" + tFast);
chk(a4c.r !== 1, "A4c 高速彈冇中斷 hold（食彈風險）：" + JSON.stringify(a4c));
chk(a4c.hp === 1000, "A4c hp 損咗（避彈失敗）：" + JSON.stringify(a4c));

// ================= 匯出 =================
R.pass = fails.length === 0;
R.fails = fails;
const out = path.join(import.meta.dirname, "_moveA_probe_" + LABEL + ".json");
fs.writeFileSync(out, JSON.stringify(R, null, 2));
console.log(JSON.stringify({ pass: R.pass, fails: fails, a1: { firstMove: first, hp0: hp0, hpEnd: trace[trace.length - 1].hp }, a2: R.a2 }, null, 2));
process.exit(R.pass ? 0 : 1);
