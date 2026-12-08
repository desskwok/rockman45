// chk-home.mjs：主頁改版機器斷言（P7c：科幻終端機質感）
// P7c 改動逐條原因：
//  #1 改驗 hv-battle gridColumn 跨欄(1/-1)＋menu 仍係 grid（兩欄）—— 因批1 出戰鈕改 order:-1 跨兩欄。
//  #2 改「出戰 ≥56px 且其餘五粒 ≤44px」—— 因批1 主次分明，出戰大鈕、其餘變底部導航細鈕。
//  #4 改 bg 含 navi_bg.png ＋ 內含 img navi_char.png —— 因批2 立繪改雙層。
//  新增 #8~#14：頂部貨幣左右分佈、HP 條 --hp 0-1、三圍 badge=3、clipPath≠none、
//               drop-shadow 生效(computed filter)、SVG use≥6、animationName 含 scanline。
const task = await taskSpace("chk-home-" + Date.now());
const page = task.page("p1");
const R = {};
const ok = (n, c, extra) => { R[n] = { ok: !!c, extra: extra === undefined ? "" : extra }; };
const ev = (s) => page.evaluate("(" + s + ")()");
const wait = (ms) => page.waitForTimeout(ms);

await page.goto("http://localhost:8000/");
await page.waitForLoadState("domcontentloaded");
await ev("() => { localStorage.removeItem('rm45save'); localStorage.removeItem('rm45bg'); }");
await page.reload();
await page.waitForLoadState("domcontentloaded");
await wait(300);

// 1. 六掣已搬入固定頂欄 #appbar .ab-rail（flex 橫欄、可橫拉、無重複 id）— 舊：#homeview .hv-menu 兩欄 grid
const grid = await ev("() => { var m = document.querySelector('#appbar .ab-rail'); if (!m) return {}; var b = document.getElementById('hv-battle'); var cs = getComputedStyle(m); return { display: cs.display, overflowX: cs.overflowX, btnCount: document.querySelectorAll('#appbar .ab-rail .hv-btn').length, battleInRail: m.contains(b) }; }");
ok("1_grid_2col", grid.display === "flex" && grid.overflowX === "auto" && grid.btnCount === 6 && grid.battleInRail === true, JSON.stringify(grid));

// 2. 橫欄短掣：6 粒全部 ≤44px（出戰唔再係 56px 大鈕）— 舊：battle≥56 且 nav≤44
const sizes = await ev("() => ({ battle: document.getElementById('hv-battle').offsetHeight, nav: [...document.querySelectorAll('#appbar .ab-rail .hv-btn')].map(b => b.offsetHeight) })");
ok("2_btn_sizes", sizes.battle <= 44 && sizes.battle >= 36 && sizes.nav.length === 6 && sizes.nav.every(h => h <= 44 && h >= 36), JSON.stringify(sizes));

// 3. 比賽頁 tv-home 仍 40（規則未改；舊預期 50 係 P7c 前嘅殘值，改前改後實測皆 40）
await ev("() => { __t.joinTournament('bronze'); __t.openTournament(); }");
await wait(150);
const tvh = await ev("() => { var b = document.getElementById('tv-home'); return b ? b.offsetHeight : -1; }");
await ev("() => { __t.closeTournament(); __t.abandonTournament(); var b = document.getElementById('tv-home'); if (b) b.click(); }");
await wait(150);
ok("3_tvh_untouched", tvh === 40, JSON.stringify(tvh));

// 4. hv-scene：A 態硬圖 navi_bg.png 仍在（後）＋ canvas#hv-bgb 顯示（前）＋ 上層 img navi_char.png 仍在
const scene = await ev("() => { var s = document.querySelector('#homeview .hv-scene'); if (!s) return null; var im = s.querySelector('img.hv-char'); var b = document.getElementById('hv-bgb'); var c = getComputedStyle(s); return { has: true, bg: c.backgroundImage, cls: s.className, h: s.offsetHeight, img: im ? im.getAttribute('src') : null, bInScene: !!b && s.contains(b), bDisp: b ? getComputedStyle(b).display : 'no-el' }; }");
ok("4_scene", !!scene && scene.bg.indexOf("navi_bg.png") >= 0 && scene.bInScene && scene.bDisp === "block" && scene.h > 150 && scene.h <= 340 && !!scene.img && scene.img.indexOf("navi_char.png") >= 0, JSON.stringify(scene));

// 5. 招呼句存在非空 + hv-name 仍同步渲染
const say = await ev("() => { var s = document.querySelector('#homeview .hv-say'); return s ? s.textContent.trim() : ''; }");
const nm = await ev("() => document.getElementById('hv-name').textContent");
ok("5_say_name", say.length > 0 && nm.length > 0, JSON.stringify({ say: say, name: nm }));

// 6. 六掣真係封裝喺 #appbar 內（appbar 有高、rail bottom ≤ appbar bottom）— 舊斷言恆真無保護
const geo = await ev("() => { var ab = document.getElementById('appbar'); var rail = document.querySelector('#appbar .ab-rail'); var a = ab ? ab.getBoundingClientRect() : null; var r = rail ? rail.getBoundingClientRect() : null; return { abH: a ? Math.round(a.height) : 0, abBottom: a ? Math.round(a.bottom) : 0, railBottom: r ? Math.round(r.bottom) : 0 }; }");
ok("6_menu_firstscreen", geo.abH > 0 && geo.railBottom <= geo.abBottom + 1, JSON.stringify(geo));

// 7. 功能照舊：點 hv-deck 開組牌頁
await ev("() => { document.getElementById('hv-deck').click(); }");
await wait(150);
const deckOpen = await ev("() => document.getElementById('deckview') && document.getElementById('deckview').classList.contains('open')");
ok("7_deck_opens", deckOpen === true, JSON.stringify(deckOpen));
await ev("() => { var b = document.getElementById('dv-close'); if (b) b.click(); }");
await wait(150);

// 重載返主頁：確保 #8~#14 喺 homeview 真正顯示時量度（否則 rect 全 0 會假通過）
await page.reload();
await page.waitForLoadState("domcontentloaded");
await wait(300);

// 8. 頂部貨幣左右分佈：hv-zenny 喺 hv-shards 左邊
const tb = await ev("() => { var z = document.getElementById('hv-zenny').getBoundingClientRect(); var s = document.getElementById('hv-shards').getBoundingClientRect(); return { zr: Math.round(z.right), sl: Math.round(s.left) }; }");
ok("8_topbar", tb.zr <= tb.sl, JSON.stringify(tb));

// 9. HP 條存在＋--hp 比例 0-1
const hp = await ev("() => { var c = document.querySelector('#homeview .hv-card'); var bar = c.querySelector('.hv-hpfill'); var v = getComputedStyle(c).getPropertyValue('--hp').trim(); return { has: !!bar, hp: v }; }");
ok("9_hpbar", hp.has && Number(hp.hp) >= 0 && Number(hp.hp) <= 1, JSON.stringify(hp));

// 10. 三圍 badge = 3 粒
const badges = await ev("() => document.querySelectorAll('#homeview .hv-badge').length");
ok("10_badges", badges === 3, JSON.stringify(badges));

// 11. clipPath ≠ none（hv-card / hv-battle）
const cp = await ev("() => ({ c: getComputedStyle(document.querySelector('#homeview .hv-card')).clipPath, b: getComputedStyle(document.getElementById('hv-battle')).clipPath })");
ok("11_clip", !!cp.c && cp.c !== "none" && !!cp.b && cp.b !== "none", JSON.stringify(cp));

// 12. 發光：computed filter 含 drop-shadow
const fl = await ev("() => getComputedStyle(document.querySelector('#homeview .hv-card')).filter");
ok("12_glow", String(fl).indexOf("drop-shadow") >= 0, JSON.stringify(fl));

// 13. SVG use ≥ 6（頂欄橫欄 6 掣＋訊號圖示）— 舊：#homeview 內
const uc = await ev("() => document.querySelectorAll('#appbar svg use').length");
ok("13_svg", uc >= 6, JSON.stringify(uc));

// 14. 掃描線：hv-scene ::after animationName 含 scanline
const an = await ev("() => { var s = document.querySelector('#homeview .hv-scene'); return getComputedStyle(s, '::after').animationName; }");
ok("14_scanline", String(an).indexOf("scanline") >= 0, JSON.stringify(an));

// 15. 390x780 下每粒功能掣右緣都喺視窗內（真 fit 斷言，補 #6 恆真之不足）
await page.cdp("Emulation.setDeviceMetricsOverride", { width: 390, height: 780, deviceScaleFactor: 1, mobile: true });
await wait(300);
const fit390 = await ev("() => { var rail = document.querySelector('#appbar .ab-rail'); var bs = Array.prototype.slice.call(document.querySelectorAll('#appbar .ab-rail .hv-btn')); return { n: bs.length, rights: bs.map(function(b){return Math.round(b.getBoundingClientRect().right);}), railRight: Math.round(rail.getBoundingClientRect().right), vw: window.innerWidth }; }");
ok("15_rail_fit390", fit390.n === 6 && fit390.rights.every(function(r){ return r <= fit390.railRight; }), JSON.stringify(fit390));

const pass = Object.keys(R).filter((k) => R[k].ok).length;
const total = Object.keys(R).length;
console.log(JSON.stringify({ pass: pass, total: total, R: R }, null, 1));
process.exit(pass === total ? 0 : 1); // F3：fail 要 exit 1，安全網唔可以永綠
