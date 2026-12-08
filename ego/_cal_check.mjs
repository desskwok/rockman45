// ego/_cal_check.mjs —— 驗證標定工具「角色下拉」改動
// 用法：node --import ./ego-shim.mjs _cal_check.mjs
const task = await taskSpace("cal-check-" + Date.now());
const page = task.page("p1");
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

await page.goto("http://localhost:8000/tools/muzzle_calibrator.html");
await page.waitForLoadState("complete");
await sleep(1500); // 等 fetch characters.json + 自動載圖

const out = await page.evaluate(`(() => {
  var sel = document.getElementById("chSel");
  var opts = Array.from(sel.options).map(function(o){ return o.value + " | " + o.textContent; });
  var s = (window.__cal && window.__cal.state) || {};
  return {
    opts: opts,
    name: s.name,
    imgName: s.imgName,
    muzzle: s.muzzle,
    picW: document.getElementById("pic").naturalWidth,
    crossShown: document.getElementById("cross").style.display,
    newHidden: document.getElementById("chNew").style.display,
    hint: document.getElementById("hint").textContent
  };
})()`);
console.log(JSON.stringify(out, null, 2));

// 揀「＋新角色」→ 輸入框要現身
await page.evaluate(`(() => { var s = document.getElementById("chSel"); s.value = "__new__"; s.dispatchEvent(new Event("change")); })()`);
await sleep(150);
const after = await page.evaluate(`(() => ({
  newShown: document.getElementById("chNew").style.display,
  name: window.__cal.state.name
}))()`);
console.log(JSON.stringify(after));
process.exit(0);
