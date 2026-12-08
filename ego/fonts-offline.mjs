// fonts-offline.mjs —— 斷網字體位移驗：攔截 fonts.googleapis.com / fonts.gstatic.com
// 量 hv-name / hv-zenny / hv-menu 攔截前後 bounding box，任一邊位移 >2px 即紅
const task = await taskSpace("fonts-" + Date.now());
const page = task.page("p1");
const R = {};
const ok = (n, c, extra) => { R[n] = { ok: !!c, extra: extra === undefined ? "" : extra }; };
const ev = (s) => page.evaluate("(" + s + ")()");
const wait = (ms) => page.waitForTimeout(ms);

const rects = "() => { const g = s => { const e = document.querySelector(s); if (!e) return null; const r = e.getBoundingClientRect(); return { l: +r.left.toFixed(1), t: +r.top.toFixed(1), r: +r.right.toFixed(1), b: +r.bottom.toFixed(1), w: +r.width.toFixed(1), h: +r.height.toFixed(1) }; }; return { name: g('#hv-name'), zenny: g('#hv-zenny'), menu: g('#homeview .hv-menu') }; }";
const fontState = "() => ({ chakra: document.fonts.check('16px \"Chakra Petch\"'), noto: document.fonts.check('16px \"Noto Sans TC\"'), status: document.fonts.status, faceTotal: document.fonts.size, faces: [...document.fonts].filter(f => f.status === 'loaded').map(f => f.family) })";

// A：先封字體再首次載入（乾淨 cache）
await page.cdp("Network.enable");
await page.cdp("Network.setCacheDisabled", { cacheDisabled: true });
await page.cdp("Network.setBlockedURLs", { urls: ["*fonts.googleapis.com*", "*fonts.gstatic.com*"] });
await page.goto("http://localhost:8000/");
await wait(1500);
const blockedState = await ev(fontState);
const blocked = await ev(rects);

// B：解封 + 重載（正常有網）
await page.cdp("Network.setBlockedURLs", { urls: [] });
await page.reload();
await wait(2000);
const loadedState = await ev(fontState);
const loaded = await ev(rects);

const diff = (a, b) => (a && b) ? Math.max(Math.abs(a.l - b.l), Math.abs(a.t - b.t), Math.abs(a.r - b.r), Math.abs(a.b - b.b)) : 999;
const d = { name: +diff(blocked.name, loaded.name).toFixed(1), zenny: +diff(blocked.zenny, loaded.zenny).toFixed(1), menu: +diff(blocked.menu, loaded.menu).toFixed(1) };

ok("0_font_loaded_net", loadedState.chakra === true && loadedState.noto === true && loadedState.faces.length >= 8, JSON.stringify(loadedState));
ok("0_font_blocked_net", blockedState.faceTotal === 0, JSON.stringify(blockedState));
ok("1_hv_name_shift", d.name <= 2, "shift=" + d.name + "px (blocked->loaded)");
ok("2_hv_zenny_shift", d.zenny <= 2, "shift=" + d.zenny + "px");
ok("3_hv_menu_shift", d.menu <= 2, "shift=" + d.menu + "px");

const pass = Object.keys(R).filter((k) => R[k].ok).length;
console.log(JSON.stringify({ pass, total: Object.keys(R).length, d, R }, null, 1));
