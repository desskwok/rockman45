// 專攻 round-09 崩潰點：fresh() → key 'r' → 逐 60ms 取樣 __t.state()
// 目的：證明 p 變 null 係「boot 尾段抹掉開戰」定「R 鍵真壞」
const task = await taskSpace("dbg-r9-p6-" + Date.now());
const page = task.page("p1");
const ev = (s) => page.evaluate("(" + s + ")()");
const sleep = (ms) => page.waitForTimeout(ms);
const key = async (k, code, vk) => {
  await page.cdp("Input.dispatchKeyEvent", { type: "keyDown", key: k, code: code, windowsVirtualKeyCode: vk });
  await page.cdp("Input.dispatchKeyEvent", { type: "keyUp", key: k, code: code, windowsVirtualKeyCode: vk });
};
const S = "() => { var s=__t.state(); return {rs:document.readyState,to:Math.round(performance.timeOrigin),battle:s.battle,p:s.p?('c'+s.p.c+'r'+s.p.r):null,home:__t.homeOpen(),errs:(window.__errs||0)}; }";
const reload = async () => { await page.reload(); await page.waitForLoadState("domcontentloaded"); await page.waitForTimeout(350); await ev("() => __t.startBattle()"); };
const fresh = async () => {
  await ev("() => { try { localStorage.removeItem('rm45save'); localStorage.removeItem('rm45log'); } catch(e){} }");
  await reload();
};
const pr = async (tag) => { let v; try { v = await ev(S); } catch (e) { v = { EXC: String(e).slice(0, 100) }; } console.log(tag.padEnd(26), JSON.stringify(v)); return v; };

await page.goto("http://localhost:8000/");
await page.waitForLoadState("domcontentloaded");
await page.waitForTimeout(350);
await ev("() => __t.startBattle()");
await pr("goto+startBattle");

for (let n = 1; n <= 6; n++) {
  console.log("== 回合 " + n + "：fresh() → key r");
  await fresh();
  await pr(" fresh 後");
  await key("r", "KeyR", 82);
  await pr(" 按r 立即");
  for (let i = 0; i < 6; i++) { await sleep(60); await pr(" +" + ((i + 1) * 60) + "ms"); }
  // 若仍然冇戰局，睇下再按 r 會唔會救返（測 keyboard 是否被 homeOpen 擋）
  const st = await ev("() => __t.state().battle");
  if (!st) {
    await ev("() => __t.startBattle()");
    await pr(" 補 startBattle");
  }
}
try { await task.finish({ keep: [] }); } catch (e) {}
