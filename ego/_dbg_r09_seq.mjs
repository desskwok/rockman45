// 診斷：round-09 崩潰序列（只讀 index.html，唔改）
// 逐步印 __t.state() {battle,p,e,gameOver,homeOpen} + navigation 標記(timeOrigin)
const task = await taskSpace("dbg-r9-" + Date.now());
const page = task.page("p1");
const ev = (s) => page.evaluate("(" + s + ")()");
const sleep = (ms) => page.waitForTimeout(ms);
const key = async (k, code, vk) => {
  await page.cdp("Input.dispatchKeyEvent", { type: "keyDown", key: k, code: code, windowsVirtualKeyCode: vk });
  await page.cdp("Input.dispatchKeyEvent", { type: "keyUp", key: k, code: code, windowsVirtualKeyCode: vk });
};
const NAVSRC = "() => { var s=__t.state(); return {battle:s.battle, p:s.p?('c'+s.p.c+'r'+s.p.r):null, e:s.e?('hp'+s.e.hp):null, gameOver:s.gameOver, home:__t.homeOpen(), t:Math.round(performance.timeOrigin), rs:document.readyState, errs:(window.__errs||0)}; }";
const log = async (tag) => {
  let v;
  try { v = await ev(NAVSRC); } catch (e) { v = { ERR: String(e).slice(0, 120) }; }
  console.log(tag.padEnd(34), JSON.stringify(v));
  return v;
};
const reload = async () => { await page.reload(); await page.waitForLoadState("domcontentloaded"); await page.waitForTimeout(350); await ev("() => __t.startBattle()"); };
const fresh = async () => {
  await ev("() => { try { localStorage.removeItem('rm45save'); localStorage.removeItem('rm45log'); } catch(e){} }");
  await reload();
};
const tbarClick = async (label) => {
  const hit = await ev("() => { var bs=document.querySelectorAll('#touchbar button'); for (var i=0;i<bs.length;i++){ if(bs[i].textContent.trim()==='" + label + "'){ bs[i].click(); return true; } } return false; }");
  if (hit) return true;
  if (label.indexOf("商店") >= 0) { await ev("() => __t.openShop(true)"); return true; }
  if (label === "地圖") { await ev("() => __t.openMap(true)"); return true; }
  if (label === "組牌") { await ev("() => __t.openDeck(true)"); return true; }
  if (label === "對手") { await ev("() => __t.openOpp(true)"); return true; }
  return false;
};

await page.goto("http://localhost:8000/");
await page.waitForLoadState("domcontentloaded");
await page.waitForTimeout(350);
await log("00 goto(未開戰)");
await ev("() => __t.startBattle()");
await log("01 startBattle");

// ---- 複製 step 1（觸控列／互斥） ----
await fresh();
await log("02 fresh()後");
await tbarClick("🛒 商店"); await sleep(150);
await log("03 開商店");
await tbarClick("地圖"); await sleep(120);
await tbarClick("組牌"); await sleep(120);
await tbarClick("對手"); await sleep(120);
await ev("() => __t.openShop(true)");
await ev("() => document.getElementById('sh-back').click()"); await sleep(150);
await tbarClick("地圖"); await sleep(150);
await ev("() => __t.openShop()");
await ev("() => { var b=document.getElementById('mp-back'); if(b) b.click(); }"); await sleep(120);
await log("04 step1完");

// ---- step 2：買 HP（商店操作）----
await fresh(); await log("05 fresh()後");
await ev("() => __t.grantEco(1000, 0)");
await tbarClick("🛒 商店"); await sleep(150);
await ev("() => { var b=document.querySelector('#sh-upgrade button[data-buy=\"hp\"]'); if(b && !b.disabled) b.click(); }"); await sleep(200);
await ev("() => { var b=document.querySelector('#sh-exchange button[data-dismantle=\"cannon\"]'); if(b && !b.disabled) b.click(); }"); await sleep(150);
await log("06 step2(買HP)完");

// ---- step 3：唔夠錢 ----
await fresh(); await log("07 fresh()後");
await ev("() => __t.grantEco(100, 0)");
await tbarClick("🛒 商店"); await sleep(150);
await ev("() => { var b=document.querySelector('#sh-upgrade button[data-buy=\"atk\"]'); if(b && !b.disabled) b.click(); }"); await sleep(180);
await ev("() => { var b=document.querySelector('#sh-upgrade button[data-buy=\"hp\"]'); if(b && !b.disabled) b.click(); }"); await sleep(150);
await log("08 step3完");

// ---- step 4：maxHp（fresh→setNaviStats→key r）----
await fresh(); await log("09 fresh()後");
await ev("() => __t.setNaviStats({ hp: 2 })");
await log("10 setNaviStats後(未按r)");
await key("r", "KeyR", 82); await sleep(250);
await log("11 按r 250ms後");

// ---- step 5：atk ----
await fresh(); await log("12 fresh()後");
await ev("() => __t.setNaviStats({ atk: 5 })");
await key("r", "KeyR", 82); await sleep(250);
await log("13 按r 250ms後");
await ev("() => __t.fireBuster()"); await sleep(120);
await sleep(1650);
await ev("() => __t.fireBuster()"); await sleep(120);
await ev("() => { __t.setPos({c:0,r:1},{c:3,r:1}); __t.setHand(['bomb']); }");
await key("1", "Digit1", 49); await sleep(60);
await key("x", "KeyX", 88); await sleep(600);
await log("14 step5(bomb)完");

// ---- step 6 崩潰點序列：fresh → key r → spdProbe ----
await fresh(); await log("15 fresh()後（崩潰前）");
await key("r", "KeyR", 82);
await log("16 按r 即刻");
await sleep(50); await log("17 按r 50ms");
await sleep(150); await log("18 按r 200ms");
for (let i = 0; i < 4; i++) {
  await ev("() => __t.setPos({c:0,r:2},{c:5,r:0})"); await sleep(45);
  await log("19 spdProbe tick " + i);
}
try { await task.finish({ keep: [] }); } catch (e) {}
