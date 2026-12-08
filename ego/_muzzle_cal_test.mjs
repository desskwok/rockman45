// _muzzle_cal_test.mjs —— 砲口標定工具驗收（ego-shim）
import fs from "node:fs";

const URL_TOOL = "http://localhost:8000/tools/muzzle_calibrator.html";
const TMP_JSON = "C:/Users/kwoky/Temp/rockman45/_tmp_chars_test.json";
const OUT = {};

const task = await taskSpace("muzzlecal-" + Date.now());
const page = task.page("p1");
const ev = (s) => page.evaluate("(" + s + ")()");
const evAsync = async (s) => page.evaluate("(async () => {" + s + "})()");
const evFn = async (fn) => page.evaluate("(" + fn.toString() + ")()");
const wait = (ms) => page.waitForTimeout(ms);

// 收集 console error / 未捕捉例外（喺頁面 script 執行前掛鈎）
await page.cdp("Page.addScriptToEvaluateOnNewDocument", {
  source: `
    window.__errs = [];
    window.addEventListener('error', function(e){ __errs.push('error: ' + (e.message || e.type)); });
    window.addEventListener('unhandledrejection', function(e){ __errs.push('rejection: ' + (e.reason && e.reason.message || e.reason)); });
    (function(){ var oe = console.error; console.error = function(){ try{ __errs.push('console.error: ' + Array.prototype.join.call(arguments,' ')); }catch(x){} return oe.apply(console, arguments); }; })();
  `
});
await page.cdp("Emulation.setDeviceMetricsOverride", { width: 1200, height: 900, deviceScaleFactor: 1, mobile: false });

// ---- 驗收 4：HTTP 200 ----
{
  const r = await fetch(URL_TOOL);
  OUT.http_status = r.status;
  OUT.http_bytes = (await r.text()).length;
}

await page.goto(URL_TOOL);
await page.waitForLoadState("complete");
await wait(250);

OUT.title = await ev(() => document.title);
OUT.has_cal_api = await ev(() => typeof window.__cal === "object");

// ---- 載入真實圖 player_shoot.png（經 file input，模擬主人揀檔）----
await evFn(async () => {
  const res = await fetch('/assets/poses/player_shoot.png');
  const blob = await res.blob();
  const file = new File([blob], 'player_shoot.png', { type: 'image/png' });
  const dt = new DataTransfer(); dt.items.add(file);
  const inp = document.getElementById('file');
  inp.files = dt.files;
  inp.dispatchEvent(new Event('change'));
  // 等 img 真係載入
  return await new Promise((ok, bad) => {
    const t0 = Date.now();
    (function poll(){
      const s = window.__cal.state;
      if (s.nw === 896 && s.nh === 1200) return ok();
      if (Date.now() - t0 > 5000) return bad(new Error('image load timeout'));
      setTimeout(poll, 50);
    })();
  });
});
await wait(150);

OUT.natural = await ev(() => [__cal.state.nw, __cal.state.nh]);
OUT.rect = JSON.parse(await ev(() => JSON.stringify((() => { const r = document.getElementById('pic').getBoundingClientRect(); return { x: r.x, y: r.y, w: r.width, h: r.height }; })())));

// ---- 驗收 1：喺 0.895 / 0.291 位置真 click，讀 muzzle ----
async function clickAtNorm(nx, ny){
  const r = JSON.parse(await ev(() => JSON.stringify((() => { const b = document.getElementById('pic').getBoundingClientRect(); return { x: b.x, y: b.y, w: b.width, h: b.height }; })())));
  const x = r.x + nx * r.w, y = r.y + ny * r.h;
  await page.cdp("Input.dispatchMouseEvent", { type: "mouseMoved", x, y });
  await page.cdp("Input.dispatchMouseEvent", { type: "mousePressed", x, y, button: "left", clickCount: 1 });
  await page.cdp("Input.dispatchMouseEvent", { type: "mouseReleased", x, y, button: "left", clickCount: 1 });
  await wait(80);
  return JSON.parse(await ev(() => JSON.stringify({ muzzle: window.__cal.getMuzzle(), shown: document.getElementById('muzzleOut').textContent, cond: document.getElementById('muzzleOut').textContent })));
}

const r1 = await clickAtNorm(0.895, 0.291);
OUT.test1_click = r1;
OUT.test1_err = Math.max(Math.abs(r1.muzzle[0] - 0.895), Math.abs(r1.muzzle[1] - 0.291));
// 十字只有一個
OUT.test1_cross_count = await ev(() => document.querySelectorAll('#cross').length);
// 再點第二下（改位）確認唔會疊多過一個
const r1b = await clickAtNorm(0.5, 0.5);
OUT.test1_reclick = r1b.muzzle;
OUT.test1_marker_count = await ev(() => document.querySelectorAll('#cross').length);

// ---- 驗收 2：canvas 100×100，點 (89,29) → [0.8900, 0.2900] ----
await evFn(async () => {
  const cv = document.createElement('canvas'); cv.width = 100; cv.height = 100;
  const ctx = cv.getContext('2d');
  ctx.fillStyle = '#3366ff'; ctx.fillRect(0, 0, 100, 100);
  ctx.fillStyle = '#ffd94a'; ctx.fillRect(85, 25, 10, 8);
  const blob = await new Promise(r => cv.toBlob(r, 'image/png'));
  const file = new File([blob], 'cal100.png', { type: 'image/png' });
  const dt = new DataTransfer(); dt.items.add(file);
  const inp = document.getElementById('file');
  inp.files = dt.files;
  inp.dispatchEvent(new Event('change'));
  return await new Promise((ok, bad) => {
    const t0 = Date.now();
    (function poll(){
      const s = window.__cal.state;
      if (s.nw === 100 && s.nh === 100) return ok();
      if (Date.now() - t0 > 5000) return bad(new Error('canvas image load timeout'));
      setTimeout(poll, 50);
    })();
  });
});
await wait(150);
const r100 = JSON.parse(await ev(() => JSON.stringify((() => { const b = document.getElementById('pic').getBoundingClientRect(); return { x: b.x, y: b.y, w: b.width, h: b.height }; })())));
OUT.test2_rect = r100;
const c2 = await clickAtNorm(0.89, 0.29);
OUT.test2_click = c2;
OUT.test2_expect = "[0.8900, 0.2900]";
OUT.test2_pass = c2.shown === "[0.8900, 0.2900]";

// ---- 驗收 3：merge（真 saveToFile 流程，只係把 file picker 換成假 handle）----
fs.writeFileSync(TMP_JSON, JSON.stringify({
  player: { img: "player_shoot.png", muzzle: [0.895, 0.291] },
  enemy1: { img: "enemy1.png", muzzle: [0.12, 0.34] }
}, null, 2) + "\n", "utf8");
const tmpText = fs.readFileSync(TMP_JSON, "utf8");

const existingTextJson = JSON.stringify(tmpText);
const mergeRes = await evAsync(`
  const existingText = ${existingTextJson};
  window.__written = null;
  window.showSaveFilePicker = async function(){
    return {
      name: 'characters.json',
      async getFile(){ return new File([existingText], 'characters.json', { type: 'application/json' }); },
      async createWritable(){
        return {
          async write(t){ window.__written = t; },
          async close(){}
        };
      }
    };
  };
  document.getElementById('chName').value = 'enemy2_new';
  document.getElementById('chName').dispatchEvent(new Event('input'));
  const out = await window.__cal.saveToFile();
  return JSON.stringify({ written: window.__written, returned: typeof out === 'string' });
`);
OUT.test3 = JSON.parse(mergeRes);
fs.writeFileSync(TMP_JSON, OUT.test3.written, "utf8");
OUT.test3_file_after = fs.readFileSync(TMP_JSON, "utf8");
const parsedAfter = JSON.parse(OUT.test3_file_after);
OUT.test3_enemy1_kept = !!parsedAfter.enemy1 && parsedAfter.enemy1.muzzle[0] === 0.12;
OUT.test3_player_kept = !!parsedAfter.player;
OUT.test3_new_added = !!parsedAfter.enemy2_new;
OUT.test3_new_entry = parsedAfter.enemy2_new;

// ---- 後備路徑：冇 File System Access API 時，要顯示提示＋可複製 ----
OUT.fallback = await evAsync(`
  const had = window.showSaveFilePicker;
  try { delete window.showSaveFilePicker; } catch(e) { window.showSaveFilePicker = undefined; }
  window.__clip = null;
  try { navigator.clipboard.writeText = async (t) => { window.__clip = t; }; } catch(e) {}
  document.getElementById('chName').value = 'fallback_char';
  document.getElementById('chName').dispatchEvent(new Event('input'));
  await window.__cal.saveToFile();
  const hint = document.getElementById('hint');
  const res = {
    inserted: !window.showSaveFilePicker,
    hintHasChromeWord: /Chrome|Edge/.test(hint.textContent),
    hintClass: hint.className,
    areaHasJson: document.getElementById('jsonArea').value.indexOf('fallback_char') >= 0,
    clipText: window.__clip
  };
  window.showSaveFilePicker = had;
  return JSON.stringify(res);
`);

// ---- 驗收 5：console error 數 ----
OUT.errs = await ev(() => window.__errs.slice());
OUT.err_count = OUT.errs.length;

// 順手截圖留底
try{
  const shot = await page.cdp("Page.captureScreenshot", { format: "png" });
  fs.writeFileSync("C:/Users/kwoky/Temp/rockman45/_muzzle_cal_shot.png", Buffer.from(shot.data, "base64"));
  OUT.shot = "C:/Users/kwoky/Temp/rockman45/_muzzle_cal_shot.png";
}catch(e){ OUT.shot_err = String(e); }

console.log(JSON.stringify(OUT, null, 1));
process.exit(0);
