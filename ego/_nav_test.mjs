// brief v2 驗收：世界地圖直轉頁面 5 項實測（DOM 判定）
import fs from "node:fs";
const task = await taskSpace("navswitch-" + Date.now());
const page = task.page("p1");
const ev = (s) => page.evaluate("(" + s + ")()");
const R = {};

async function fresh() {
  await page.goto("http://localhost:8000/?t=" + Date.now());
  await page.waitForLoadState("domcontentloaded");
  await page.waitForTimeout(800);
}

// ① openMap → click hv-deck
await fresh();
R["1_deck_nav"] = await ev(`() => {
  const $ = (id) => document.getElementById(id);
  const r = {};
  __t.openMap();
  r.mapOpenBefore = $("mapview").classList.contains("open");
  const st = $("toast-stack"); if (st) st.innerHTML = "";
  $("hv-deck").click();
  r.deckOpen = $("deckview").classList.contains("open");
  r.mapClosed = !$("mapview").classList.contains("open");
  r.toast = Array.from(document.querySelectorAll("#toast-stack .toast")).map(e => e.textContent).join("|");
  r.noBlockToast = r.toast.indexOf("請先關閉目前頁面") < 0;
  return r;
}`);

// ② 地圖開住 click hv-map → 保持原狀（innerHTML／scroll 不變）
await fresh();
R["2_map_noop"] = await ev(`() => {
  const $ = (id) => document.getElementById(id);
  const mv = $("mapview");
  __t.openMap();
  const beforeHtml = mv.innerHTML;
  mv.scrollTop = 42;
  const beforeScroll = mv.scrollTop;
  const scroller = mv.querySelector("*");
  let el = mv; // 搵真正可滾容器
  for (const c of mv.querySelectorAll("*")) { if (c.scrollHeight > c.clientHeight + 4) { el = c; break; } }
  el.scrollTop = 42;
  const sc0 = el.scrollTop;
  $("hv-map").click();
  return {
    stillOpen: mv.classList.contains("open"),
    htmlSame: mv.innerHTML === beforeHtml,
    scrollSame: el.scrollTop === sc0,
    scrollBefore: sc0, scrollAfter: el.scrollTop
  };
}`);

// ③ 地圖開住 click hv-battle（無進行中）→ 開仗且地圖收（H1 回歸）
await fresh();
R["3_battle_from_map"] = await ev(`() => {
  const $ = (id) => document.getElementById(id);
  __t.openMap();
  const before = $("mapview").classList.contains("open");
  $("hv-battle").click();
  return {
    mapWasOpen: before,
    mapClosed: !$("mapview").classList.contains("open"),
    battleStarted: !!__t.state().battle,
    homeClosed: !__t.homeOpen()
  };
}`);

// ④ A.4：戰鬥中 __t.openMap(true) 後 click hv-deck → 仍出「戰鬥中，暫時唔開得」
await fresh();
R["4_a4_battle_guard"] = await ev(`() => {
  const $ = (id) => document.getElementById(id);
  __t.startBattle();
  const forced = __t.openMap(true);
  const st = $("toast-stack"); if (st) st.innerHTML = "";
  $("hv-deck").dispatchEvent(new MouseEvent("click", { bubbles: true, cancelable: true }));
  const toast = Array.from(document.querySelectorAll("#toast-stack .toast")).map(e => e.textContent).join("|");
  return {
    battle: !!__t.state().battle,
    forcedMapOpen: forced,
    deckOpen: $("deckview").classList.contains("open"),
    toast: toast,
    blocked: toast.indexOf("戰鬥中，暫時唔開得") >= 0
  };
}`);

// ⑤ hv-shop 同 hv-quest 各測一次（共用 openShop 兩條路徑）
const shopCase = async (id) => {
  await fresh();
  return await ev(`() => {
    const $ = (id) => document.getElementById(id);
    __t.openMap();
    const st = $("toast-stack"); if (st) st.innerHTML = "";
    $("${id}").click();
    return {
      shopOpen: $("shopview").classList.contains("open"),
      mapClosed: !$("mapview").classList.contains("open"),
      toast: Array.from(document.querySelectorAll("#toast-stack .toast")).map(e => e.textContent).join("|")
    };
  }`);
};
R["5a_hv-shop"] = await shopCase("hv-shop");
R["5b_hv-quest"] = await shopCase("hv-quest");

const pass = {
  "1": R["1_deck_nav"].deckOpen && R["1_deck_nav"].mapClosed && R["1_deck_nav"].noBlockToast,
  "2": R["2_map_noop"].stillOpen && R["2_map_noop"].htmlSame && R["2_map_noop"].scrollSame,
  "3": R["3_battle_from_map"].mapWasOpen && R["3_battle_from_map"].mapClosed && R["3_battle_from_map"].battleStarted && R["3_battle_from_map"].homeClosed,
  "4": R["4_a4_battle_guard"].blocked && !R["4_a4_battle_guard"].deckOpen,
  "5": R["5a_hv-shop"].shopOpen && R["5a_hv-shop"].mapClosed && R["5a_hv-shop"].toast.indexOf("請先關閉") < 0
    && R["5b_hv-quest"].shopOpen && R["5b_hv-quest"].mapClosed && R["5b_hv-quest"].toast.indexOf("請先關閉") < 0
};
const summary = { pass, detail: R };
console.log(JSON.stringify(summary, null, 1));
fs.writeFileSync("_nav_result.json", JSON.stringify(summary, null, 2));
console.log("PASS_COUNT:", Object.values(pass).filter(Boolean).length + "/5");
process.exit(Object.values(pass).every(Boolean) ? 0 : 1);
