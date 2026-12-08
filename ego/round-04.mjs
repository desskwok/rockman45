// P2 驗收 round-04：⑧儲存失敗紅字（修正狀態） ⑤b AI resume（gauge 驗證） ④homing 上限
const task = await taskSpace("p2-accept-r4b");
const page = task.page("p1");
const R = {};

await page.goto("http://localhost:8000/");
await page.waitForTimeout(500);

// 還原健康 36 存檔
await page.evaluate(() => {
  localStorage.removeItem("rm45save");
});
await page.reload();
await page.waitForTimeout(900);

// ④ homing 上限：owned=4，開組牌頁連撳 homing＋×6
await page.evaluate(() => Array.from(document.querySelectorAll("#touchbar button")).find(b => b.textContent.indexOf("組牌") >= 0).click());
await page.waitForTimeout(250);
await page.evaluate(() => {
  for (let i = 0; i < 6; i++) {
    const b = document.querySelector('#dv-list .dv-step[data-id="homing"][data-d="1"]');
    if (b && !b.disabled) b.click();
  }
});
R.homingCap = await page.evaluate(() => {
  const p = document.querySelector('#dv-list .dv-step[data-id="homing"][data-d="1"]');
  const row = p.closest(".dv-row");
  return {
    homingNum: row.querySelector(".dv-num").textContent,
    plusDisabled: p.disabled,
    total: document.getElementById("dv-total").textContent
  };
});
// 歸位：homing 減返 4？——初始 4，+6 被 cap 到 4 → 變 8 張？唔係：cap=owned=4，撳＋由 4 起全部擋 → 仍 4？讀到幾多就用減返去 36
await page.evaluate(() => {
  // homing 返 4（由現值減到 4）
  let n = parseInt(document.querySelector('#dv-list .dv-step[data-id="homing"][data-d="1"]').closest(".dv-row").querySelector(".dv-num").textContent, 10);
  while (n > 4) { const b = document.querySelector('#dv-list .dv-step[data-id="homing"][data-d="-1"]'); if (b && !b.disabled) { b.click(); n--; } else break; }
});
R.afterFix = await page.evaluate(() => ({
  total: document.getElementById("dv-total").textContent,
  saveDis: document.getElementById("dv-save").disabled
}));

// ⑧ 儲存失敗：36 張健康狀態下 mock setItem throw → click 儲存 → 紅字
R.saveFail = await page.evaluate(() => {
  const orig = Storage.prototype.setItem;
  Storage.prototype.setItem = function () { throw new Error("QuotaExceeded"); };
  try {
    const btn = document.getElementById("dv-save");
    const disabledBefore = btn.disabled;
    btn.click();
    return {
      disabledBefore,
      msg: document.getElementById("dv-msg").textContent,
      warn: document.getElementById("dv-warn").textContent
    };
  } finally {
    Storage.prototype.setItem = orig;
  }
});
await page.evaluate(() => document.getElementById("dv-back").click());
await page.waitForTimeout(500);

// ⑤b AI resume：讀 __t.state() gauge/CD 個 3 秒有冇推進
const s1 = await page.evaluate(() => {
  const t = window.__t;
  const st = t && t.state ? t.state() : null;
  return st;
});
await page.waitForTimeout(3200);
const s2 = await page.evaluate(() => {
  const t = window.__t;
  const st = t && t.state ? t.state() : null;
  return st;
});
R.aiResume = { s1, s2, resumed: JSON.stringify(s1) !== JSON.stringify(s2) };

R.final = await page.evaluate(() => ({
  errs: window.__errs === undefined ? "undef" : window.__errs,
  deckLen: JSON.parse(localStorage.getItem("rm45save")).collection.deck.length
}));

console.log(JSON.stringify(R, null, 1));
await task.finish({ keep: ["p1"] });
