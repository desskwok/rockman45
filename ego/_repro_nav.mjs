// 重現：世界地圖開住時撳 appbar「組牌」→ 應該直接轉頁（修復前：toast、deck 未開）
const task = await taskSpace("nav-" + Date.now());
const page = task.page("p1");
const ev = (s) => page.evaluate("(" + s + ")()");
await page.goto("http://localhost:8000/");
await page.waitForLoadState("domcontentloaded");
await page.waitForTimeout(500);
const out = await ev(`() => {
  const $ = (id) => document.getElementById(id);
  const r = {};
  __t.openMap();
  r.mapAfterOpen = $("mapview").classList.contains("open");
  $("hv-deck").click();
  r.toastText = ($("toast") && $("toast").textContent) || "";
  r.deckOpenAfterClick = $("deckview").classList.contains("open");
  r.mapStillOpen = $("mapview").classList.contains("open");
  return r;
}`);
console.log(JSON.stringify(out, null, 1));
console.log("VERDICT:", (out.deckOpenAfterClick && !out.mapStillOpen) ? "ALREADY-FIXED" : "REPRODUCED (needs fix)");
process.exit(0);
