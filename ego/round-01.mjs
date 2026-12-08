// P2 驗收 round-01：①首開 36 deck＋第一局手牌 ②加減邊界＋disabled ③儲存→reload 保留 ⑩回歸
const task = await taskSpace("p2-accept-r1");
const page = task.page("p1");
const R = {};

await page.goto("http://localhost:8000/");
await page.waitForTimeout(600);

// ① 清存檔重開 = 首開情境
await page.evaluate(() => { localStorage.removeItem("rm45save"); });
await page.reload();
await page.waitForTimeout(900);

R.first = await page.evaluate(() => {
  const s = JSON.parse(localStorage.getItem("rm45save"));
  const deck = s.collection.deck;
  const handIds = Array.from(document.querySelectorAll("#hand .chip .nm")).map(e => e.textContent);
  const errs = (window.__t && window.__t.errs) ? window.__t.errs() : (window.__errs || "no-hook");
  return {
    deckLen: deck.length,
    deckAllKnown: deck.every(x => typeof x === "string"),
    handLen: document.querySelectorAll("#hand .chip").length,
    handIds,
    errs: typeof errs === "number" ? errs : String(errs)
  };
});

// ② 組牌頁：開、邊界、disabled
await page.evaluate(() => {
  const btns = Array.from(document.querySelectorAll("#touchbar button"));
  const b = btns.find(x => x.textContent.indexOf("組牌") >= 0);
  b.click();
});
await page.waitForTimeout(300);

R.deckUI = await page.evaluate(() => {
  const dv = document.getElementById("deckview");
  const open = getComputedStyle(dv).display !== "none";
  const total = document.getElementById("dv-total") ? document.getElementById("dv-total").textContent : (document.querySelector("#deckview .dv-total") || {}).textContent;
  const save = document.getElementById("dv-save");
  // 找 cannon 列張數
  const rows = Array.from(document.querySelectorAll("#dv-list .dv-row, #dv-list [data-id]"));
  const rowInfo = rows.slice(0, 3).map(r => r.textContent.replace(/\s+/g, " ").trim().slice(0, 90));
  return { open, total: total || "no-#dv-total", saveDisabled: save ? save.disabled : "no-save-btn", rows: rowInfo, ids: rows.map(r => r.getAttribute("data-id")) };
});

// ②b 邊界實測：cannon＋到owned上限、recover減到34張→儲存disabled
R.boundary = await page.evaluate(() => {
  const out = {};
  const rows = Array.from(document.querySelectorAll("#dv-list [data-id]"));
  const getRow = id => rows.find(r => r.getAttribute("data-id") === id);
  const cnt = id => { const r = getRow(id); const n = r && r.querySelector("[data-n], .dv-n, .cnt"); return n ? n.textContent : (r ? r.textContent.match(/(\d+)\s*\/\s*\d+/) : null); };
  // cannon：連撳＋ 3 次（owned=5，應上限停）
  const cRow = getRow("cannon");
  const plus = cRow && (cRow.querySelector("[data-act='+'], .plus, button:last-child"));
  if (plus) { plus.click(); plus.click(); plus.click(); }
  out.afterPlus3 = cRow ? cRow.textContent.replace(/\s+/g, " ").trim() : "no-row";
  // recover：連撳－ 3 次（5→2，總數 33）
  const rRow = getRow("recover");
  const minus = rRow && (rRow.querySelector("[data-act='-'], .minus, button:first-child"));
  if (minus) { minus.click(); minus.click(); minus.click(); }
  out.afterMinus3 = rRow ? rRow.textContent.replace(/\s+/g, " ").trim() : "no-row";
  const save = document.getElementById("dv-save");
  out.saveDisabled = save ? save.disabled : "no-btn";
  out.totalTxt = (document.querySelector("#dv-total, #deckview .dv-total, #deckview [class*=total]") || {}).textContent || "no-total";
  out.warn = (document.getElementById("dv-warn") || {}).textContent || "";
  return out;
});

// ③ 儲存 disabled 就補返 36 先儲：recover +1、cannon 返原
R.fixAndSave = await page.evaluate(() => {
  const rows = Array.from(document.querySelectorAll("#dv-list [data-id]"));
  const getRow = id => rows.find(r => r.getAttribute("data-id") === id);
  // recover 2→5（+3）
  const rRow = getRow("recover");
  const rPlus = rRow && rRow.querySelector("[data-act='+'], .plus, button:last-child");
  if (rPlus) { rPlus.click(); rPlus.click(); rPlus.click(); }
  const save = document.getElementById("dv-save");
  const disabledBefore = save ? save.disabled : "no";
  if (save && !save.disabled) save.click();
  const deck = JSON.parse(localStorage.getItem("rm45save")).collection.deck;
  return { disabledBefore, savedLen: deck.length, uniq: Array.from(new Set(deck)).sort() };
});
await page.waitForTimeout(300);

// reload 驗保留
await page.reload();
await page.waitForTimeout(900);
R.afterReload = await page.evaluate(() => {
  const s = JSON.parse(localStorage.getItem("rm45save"));
  return { deckLen: s.collection.deck.length, errs: window.__errs === undefined ? "undef" : window.__errs };
});

// ⑩ 回歸：開局四新卡出現＋零 error
R.regression = await page.evaluate(() => {
  const hand = Array.from(document.querySelectorAll("#hand .chip .nm")).map(e => e.textContent);
  const newCards = ["Wide Sword", "Spread", "Homing", "Barrier"].filter(x => hand.indexOf(x) >= 0);
  return { hand, newCardsOnHand: newCards, errs: window.__errs === undefined ? "undef" : window.__errs };
});

console.log(JSON.stringify(R, null, 1));
await task.finish({ keep: false });
