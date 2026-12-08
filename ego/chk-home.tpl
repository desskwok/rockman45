// chk-home.mjs：主頁改版機器斷言（brief-p7b v2 成功點驗③）
const task = await taskSpace("chk-home-" + Date.now());
const page = task.page("p1");
const R = {};
const ok = (n, c, extra) => { R[n] = { ok: !!c, extra: extra === undefined ? "" : extra }; };
const ev = (s) => page.evaluate("(" + s + ")()");
const wait = (ms) => page.waitForTimeout(ms);

await page.goto("http://localhost:8000/");
await page.waitForLoadState("domcontentloaded");
await ev("() => { localStorage.removeItem('rm45save'); }");
await page.reload();
await page.waitForLoadState("domcontentloaded");
await wait(300);

// 1. hv-menu 兩欄 grid
const cols = await ev("() => getComputedStyle(document.getElementById('homeview').querySelector('.hv-menu')).gridTemplateColumns");
ok("1_grid_2col", String(cols).trim().split(/\s+/).length === 2, JSON.stringify(cols));

// 2. 六粒掣每粒 height ≤40 且齊六粒
const btns = await ev("() => [...document.querySelectorAll('#homeview .hv-btn')].map(b => b.offsetHeight)");
ok("2_btn_small", btns.length === 6 && btns.every(h => h <= 40), JSON.stringify(btns));

// 3. 比賽頁 tv-home 仍 50（唔受影響）
await ev("() => { __t.joinTournament('bronze'); __t.openTournament(); }");
await wait(150);
const tvh = await ev("() => { var b = document.getElementById('tv-home'); return b ? b.offsetHeight : -1; }");
await ev("() => { __t.closeTournament(); __t.abandonTournament(); var b = document.getElementById('tv-home'); if (b) b.click(); }");
await wait(150);
ok("3_tvh_untouched", tvh === 50, JSON.stringify(tvh));

// 4. 場景 div 存在 + background 指向 navi.png
const scene = await ev("() => { var s = document.querySelector('#homeview .hv-scene'); if (!s) return null; var c = getComputedStyle(s); return { has: true, bg: c.backgroundImage, h: s.offsetHeight }; }");
ok("4_scene", !!scene && scene.bg.indexOf("navi.png") >= 0 && scene.h > 100 && scene.h <= 320, JSON.stringify(scene));

// 5. 招呼句存在非空 + hv-name 仍同步渲染
const say = await ev("() => { var s = document.querySelector('#homeview .hv-say'); return s ? s.textContent.trim() : ''; }");
const nm = await ev("() => document.getElementById('hv-name').textContent");
ok("5_say_name", say.length > 0 && nm.length > 0, JSON.stringify({ say: say, name: nm }));

// 6. 六掣喺首屏（menu bottom ≤ 視窗高）
const geo = await ev("() => ({ b: document.querySelector('#homeview .hv-menu').getBoundingClientRect().bottom, vh: window.innerHeight })");
ok("6_menu_firstscreen", geo.b <= geo.vh, JSON.stringify(geo));

// 7. 功能照舊：點 hv-deck 開組牌頁
await ev("() => { document.getElementById('hv-deck').click(); }");
await wait(150);
const deckOpen = await ev("() => document.getElementById('deckview') && document.getElementById('deckview').classList.contains('open')");
ok("7_deck_opens", deckOpen === true, JSON.stringify(deckOpen));
await ev("() => { var b = document.getElementById('dv-close'); if (b) b.click(); }");
await wait(150);

const pass = Object.keys(R).filter((k) => R[k].ok).length;
const total = Object.keys(R).length;
console.log(JSON.stringify({ pass: pass, total: total, R: R }, null, 1));
