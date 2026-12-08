// P2 終驗 round-05：A. P1 舊檔 deck=[] migration 補 36  B. 真 pause（場上子彈唔推進） C. 回歸
const task = await taskSpace("p2-accept-r5");
const page = task.page("p1");
const R = {};

await page.goto("http://localhost:8000/");
await page.waitForTimeout(500);

// A. P1 舊存檔情境：有 rm45save 但 deck=[]
await page.evaluate(() => {
  const s = JSON.parse(localStorage.getItem("rm45save") || "null") || { v: 1, profile: { hpMax: 1000, atk: 10, speed: 200, crit: 5 }, navi: { name: "Mega", lv: 1, exp: 0, ep: 0, stage: 0 }, progress: { cleared: 0, best: 0, totalScore: 0, wins: 0, loses: 0 }, economy: { zeny: 0, cores: {} }, collection: { owned: { cannon: 5, wide: 5, bomb: 5, recover: 5, widesword: 4, spread: 4, homing: 4, barrier: 4 }, deck: [] }, stats: {}, settings: { sfx: true }, meta: { created: Date.now(), played: 0 } };
  s.collection.deck = [];
  localStorage.setItem("rm45save", JSON.stringify(s));
});
await page.reload();
await page.waitForTimeout(900);
R.migration = await page.evaluate(() => {
  const s = JSON.parse(localStorage.getItem("rm45save"));
  return {
    deckLenAfterBoot: s.collection.deck.length,
    hand: Array.from(document.querySelectorAll("#hand .chip .nm")).length,
    errs: window.__errs === undefined ? "undef" : window.__errs
  };
});

// B. 真 pause：開局射一發→子彈在場→開組牌頁→3 秒→projs/hp 零推進
await page.evaluate(() => { window.__t && window.__t.state && (window.__t.state().p.c = 1); });
// 射一發：按 X（fireSelected）
await page.keyboard.press("x");
await page.waitForTimeout(250); // 子彈飛行中
const before = await page.evaluate(() => {
  const st = window.__t.state();
  return { projs: st.projs, hp: st.p.hp, ehp: st.e.hp, burns: st.burns };
});
// 開組牌頁
await page.evaluate(() => Array.from(document.querySelectorAll("#touchbar button")).find(b => b.textContent.indexOf("組牌") >= 0).click());
await page.waitForTimeout(200);
const atOpen = await page.evaluate(() => {
  const st = window.__t.state();
  return { projs: st.projs, hp: st.p.hp, ehp: st.e.hp, burns: st.burns };
});
await page.waitForTimeout(3000);
const after3s = await page.evaluate(() => {
  const st = window.__t.state();
  return { projs: st.projs, hp: st.p.hp, ehp: st.e.hp, burns: st.burns };
});
R.realPause = { before, atOpen, after3s, frozen: JSON.stringify(atOpen) === JSON.stringify(after3s) };
// 返回
await page.evaluate(() => document.getElementById("dv-back").click());
await page.waitForTimeout(600);
R.back = await page.evaluate(() => {
  const st = window.__t.state();
  return { deckViewClosed: getComputedStyle(document.getElementById("deckview")).display === "none", hp: st.p.hp, errs: window.__errs === undefined ? "undef" : window.__errs };
});

console.log(JSON.stringify(R, null, 1));
await task.finish({ keep: ["p1"] });
