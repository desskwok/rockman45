// P2 驗收 round-02：①首開 ②邊界＋disabled ⑥鍵盤隔離 ⑤AI pause
const task = await taskSpace("p2-accept-r2");
const page = task.page("p1");
const R = {};

const step = async (id, d, times) => {
  for (let i = 0; i < times; i++) {
    await page.evaluate(({ id, d }) => {
      const b = document.querySelector(`#dv-list .dv-step[data-id="${id}"][data-d="${d}"]`);
      if (b && !b.disabled) b.click();
    }, { id, d });
  }
};
const read = async () => await page.evaluate(() => {
  const num = id => { const n = document.querySelector(`#dv-list .dv-step[data-id="${id}"][data-d="1"]`); const row = n && n.closest(".dv-row"); const s = row && row.querySelector(".dv-num"); return s ? s.textContent : null; };
  const plusDis = id => { const p = document.querySelector(`#dv-list .dv-step[data-id="${id}"][data-d="1"]`); return p ? p.disabled : null; };
  return {
    cannon: num("cannon"), cannonPlusDis: plusDis("cannon"),
    recover: num("recover"),
    total: document.getElementById("dv-total").textContent,
    req: document.getElementById("dv-req").textContent,
    saveDis: document.getElementById("dv-save").disabled
  };
});

// ① 首開
await page.goto("http://localhost:8000/");
await page.waitForTimeout(500);
await page.evaluate(() => localStorage.removeItem("rm45save"));
await page.reload();
await page.waitForTimeout(900);
R.first = await page.evaluate(() => {
  const s = JSON.parse(localStorage.getItem("rm45save"));
  const deck = s.collection.deck;
  return {
    deckLen: deck.length,
    hand: Array.from(document.querySelectorAll("#hand .chip .nm")).map(e => e.textContent),
    errs: window.__errs === undefined ? "undef" : window.__errs
  };
});

// 開組牌頁
await page.evaluate(() => Array.from(document.querySelectorAll("#touchbar button")).find(b => b.textContent.indexOf("組牌") >= 0).click());
await page.waitForTimeout(250);

// ② 邊界：初始
R.init = await read();
// cannon＋×3（owned=5，初始5）→ 不變＋disabled
await step("cannon", "1", 3);
R.afterCannonPlus3 = await read(); // 期望 cannon=5、cannonPlusDis=true
// recover－×3（5→2）→ total 33
await step("recover", "-1", 3);
R.afterRecoverMinus3 = await read(); // recover=2、total=33/36、req紅字、saveDis=true
// recover＋返×3 → 36/36 save enabled
await step("recover", "1", 3);
R.backTo36 = await read();

// ⑤ AI pause：開住組牌頁讀HP，等2秒再讀（對戰中HP會跌→pause後唔跌）
await page.evaluate(() => document.getElementById("dv-back").click()); // 先返去開局
await page.waitForTimeout(600);
const hp1 = await page.evaluate(() => document.getElementById("p-hp-text").textContent);
await page.evaluate(() => Array.from(document.querySelectorAll("#touchbar button")).find(b => b.textContent.indexOf("組牌") >= 0).click());
await page.waitForTimeout(200);
const hpA = await page.evaluate(() => document.getElementById("p-hp-text").textContent);
await page.waitForTimeout(2200);
const hpB = await page.evaluate(() => document.getElementById("p-hp-text").textContent);
R.pause = { hpBeforeOpen: hp1, hpAtOpen: hpA, hpAfter2s: hpB, pausedOk: hpA === hpB };

// ⑥ 鍵盤隔離：組牌頁撳 R/1/X
const deckBefore = await page.evaluate(() => JSON.parse(localStorage.getItem("rm45save")).collection.deck.length);
await page.keyboard.press("r");
await page.keyboard.press("1");
await page.keyboard.press("x");
await page.waitForTimeout(300);
R.keys = await page.evaluate(() => ({
  stillOpen: getComputedStyle(document.getElementById("deckview")).display !== "none",
  hp: document.getElementById("p-hp-text").textContent,
  overlay: document.getElementById("overlay").classList.contains("show")
}));

// 返回（=restart 新局）
await page.evaluate(() => document.getElementById("dv-back").click());
await page.waitForTimeout(700);
R.back = await page.evaluate(() => ({
  deckViewClosed: getComputedStyle(document.getElementById("deckview")).display === "none",
  hand: Array.from(document.querySelectorAll("#hand .chip .nm")).map(e => e.textContent),
  hp: document.getElementById("p-hp-text").textContent,
  errs: window.__errs === undefined ? "undef" : window.__errs
}));

console.log(JSON.stringify(R, null, 1));
await task.finish({ keep: false });
