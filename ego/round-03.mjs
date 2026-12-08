// P2 驗收 round-03：⑦壞 deck→fallback 36 唔炸 ⑧儲存失敗紅字 ⑨未儲存離開 ⑤b AI resume
const task = await taskSpace("p2-accept-r3");
const page = task.page("p1");
const R = {};

await page.goto("http://localhost:8000/");
await page.waitForTimeout(500);

// ⑦ 壞 deck：poke 未知 id＋錯長度
await page.evaluate(() => {
  const s = JSON.parse(localStorage.getItem("rm45save"));
  s.collection.deck = ["cannon", "nope_card", "wide"].concat(Array(33).fill("bomb")); // 36 但含未知 id
  localStorage.setItem("rm45save", JSON.stringify(s));
});
await page.reload();
await page.waitForTimeout(900);
R.badDeckUnknownId = await page.evaluate(() => {
  const s = JSON.parse(localStorage.getItem("rm45save"));
  return { deckLen: s.collection.deck.length, errs: window.__errs === undefined ? "undef" : window.__errs };
});

// 36 張但長度錯（32）
await page.evaluate(() => {
  const s = JSON.parse(localStorage.getItem("rm45save"));
  s.collection.deck = Array(32).fill("cannon");
  localStorage.setItem("rm45save", JSON.stringify(s));
});
await page.reload();
await page.waitForTimeout(900);
R.badDeckWrongLen = await page.evaluate(() => {
  const s = JSON.parse(localStorage.getItem("rm45save"));
  return { deckLen: s.collection.deck.length, errs: window.__errs === undefined ? "undef" : window.__errs };
});

// ⑨ 未儲存離開：開組牌頁改 34 張→直接撳返回（唔儲存）→再入頁=存檔原值
await page.evaluate(() => Array.from(document.querySelectorAll("#touchbar button")).find(b => b.textContent.indexOf("組牌") >= 0).click());
await page.waitForTimeout(250);
await page.evaluate(() => {
  for (let i = 0; i < 3; i++) {
    const b = document.querySelector('#dv-list .dv-step[data-id="recover"][data-d="-1"]');
    if (b && !b.disabled) b.click();
  }
});
const draftTotal = await page.evaluate(() => document.getElementById("dv-total").textContent);
await page.evaluate(() => document.getElementById("dv-back").click()); // 丟草稿
await page.waitForTimeout(400);
await page.evaluate(() => Array.from(document.querySelectorAll("#touchbar button")).find(b => b.textContent.indexOf("組牌") >= 0).click());
await page.waitForTimeout(250);
R.unsavedDiscard = await page.evaluate(t => ({
  draftWas: t,
  reenteredTotal: document.getElementById("dv-total").textContent,
  recoverNum: document.querySelector('#dv-list .dv-step[data-id="recover"][data-d="1"]').closest(".dv-row").querySelector(".dv-num").textContent
}), draftTotal);
await page.evaluate(() => document.getElementById("dv-back").click());
await page.waitForTimeout(400);

// ⑧ 儲存失敗：mock localStorage.setItem throw
await page.evaluate(() => Array.from(document.querySelectorAll("#touchbar button")).find(b => b.textContent.indexOf("組牌") >= 0).click());
await page.waitForTimeout(250);
R.saveFail = await page.evaluate(() => {
  const orig = Storage.prototype.setItem;
  Storage.prototype.setItem = function () { throw new Error("QuotaExceeded"); };
  try {
    document.getElementById("dv-save").click();
    return {
      msg: document.getElementById("dv-msg").textContent,
      warn: document.getElementById("dv-warn").textContent
    };
  } finally {
    Storage.prototype.setItem = orig;
  }
});
await page.evaluate(() => document.getElementById("dv-back").click());
await page.waitForTimeout(500);

// ⑤b AI resume：返回後等 3 秒，hp 應有變化（enemyAI 800ms 開火）或者 gauge/CD 推進
const st1 = await page.evaluate(() => ({
  hp: document.getElementById("p-hp-text").textContent,
  ehp: document.getElementById("e-hp-text").textContent,
  cd: document.getElementById("cd-buster") ? document.getElementById("cd-buster").textContent : null
}));
await page.waitForTimeout(3200);
const st2 = await page.evaluate(() => ({
  hp: document.getElementById("p-hp-text").textContent,
  ehp: document.getElementById("e-hp-text").textContent,
  cd: document.getElementById("cd-buster") ? document.getElementById("cd-buster").textContent : null
}));
R.aiResume = { st1, st2, resumed: JSON.stringify(st1) !== JSON.stringify(st2) };

// 終態 errs
R.finalErrs = await page.evaluate(() => window.__errs === undefined ? "undef" : window.__errs);

console.log(JSON.stringify(R, null, 1));
await task.finish({ keep: "p1" });
