// zz_fixedbar.mjs —— 固定頂欄 + 內容區實測（第一期 6 view）
const task = await taskSpace("fb-" + Date.now());
const page = task.page("p1");
const R = {};
const ok = (n, c, extra) => { R[n] = { ok: !!c, extra: extra === undefined ? "" : extra }; };
const ev = (s) => page.evaluate("(" + s + ")()");
const wait = (ms) => page.waitForTimeout(ms);

await page.cdp("Emulation.setDeviceMetricsOverride", { width: 390, height: 780, deviceScaleFactor: 1, mobile: true });
await page.goto("http://localhost:8000/");
await page.waitForLoadState("domcontentloaded");
await wait(400);

// (v-a) 主頁：內容頂部讓開頂欄（未開任何子頁時量）
const content = await ev("() => { var c = document.querySelector('#homeview .hv-scene').getBoundingClientRect(); var a = document.getElementById('appbar').getBoundingClientRect(); var h = document.getElementById('homeview').getBoundingClientRect(); return { contentTop: Math.round(c.top), viewTop: Math.round(h.top), abBottom: Math.round(a.bottom) }; }");
ok("v_no_cover", content.contentTop >= content.abBottom && content.viewTop >= content.abBottom, JSON.stringify(content));

// 開組牌頁（長列表，內容區可捲）
await ev("() => __t.openDeck(true)");
await wait(300);

// (i) 頂欄固定：內容區 scrollTop +200 前後，#appbar viewport 座標不變
const before = await ev("() => { var a = document.getElementById('appbar').getBoundingClientRect(); return { top: Math.round(a.top), bottom: Math.round(a.bottom), h: Math.round(a.height) }; }");
await ev("() => { var d = document.getElementById('deckview'); d.scrollTop = 0; d.scrollTop = 200; return d.scrollTop; }");
await wait(80);
const after = await ev("() => { var a = document.getElementById('appbar').getBoundingClientRect(); var d = document.getElementById('deckview'); return { top: Math.round(a.top), bottom: Math.round(a.bottom), sc: d.scrollTop }; }");
ok("i_appbar_pinned", before.top === after.top && before.bottom === after.bottom && after.sc === 200, JSON.stringify({ before, after }));

// (ii) 內容區可捲
const sc = await ev("() => { var d = document.getElementById('deckview'); d.scrollTop = 220; return { top: d.scrollTop, sh: d.scrollHeight, ch: d.clientHeight }; }");
ok("ii_content_scrolls", sc.top > 0, JSON.stringify(sc));

// (ii-b) 子頁頂部 = appbar 底部（內容區唔會被頂欄蓋住）
const off = await ev("() => { var d = document.getElementById('deckview').getBoundingClientRect(); var a = document.getElementById('appbar').getBoundingClientRect(); return { viewTop: Math.round(d.top), abBottom: Math.round(a.bottom) }; }");
ok("v_view_below_appbar", Math.abs(off.viewTop - off.abBottom) <= 1, JSON.stringify(off));

// (iii) 橫欄可橫拉：注入假掣後 scrollWidth > clientWidth，且 scrollLeft 可向右
const rail = await ev(`() => {
  var r = document.querySelector('#appbar .ab-rail');
  var base = r.querySelector('.hv-btn');
  for (var i = 0; i < 6; i++) { var c = base.cloneNode(true); c.id = ''; c.querySelector('span').textContent = '功能' + (i + 1); r.appendChild(c); }
  var sw = r.scrollWidth, cw = r.clientWidth;
  r.scrollLeft = 9999;
  var sl = r.scrollLeft;
  var n = r.querySelectorAll('.hv-btn').length;
  return { sw: sw, cw: cw, sl: sl, n: n };
}`);
ok("iii_rail_hscroll", rail.sw > rail.cw && rail.sl > 0, JSON.stringify(rail));

// (iv) 6 個 id 唯一且可 getElementById
const ids = await ev(`() => {
  var list = ['hv-battle','hv-map','hv-deck','hv-shop','hv-quest','hv-tourney'];
  var o = {};
  list.forEach(function (id) { o[id] = { all: document.querySelectorAll('#' + id).length, byId: !!document.getElementById(id) }; });
  return o;
}`);
const dupOk = Object.values(ids).every((v) => v.all === 1 && v.byId === true);
ok("iv_ids_unique", dupOk, JSON.stringify(ids));

// (iv-b) 頂欄 CSS scope 生效（border-image 5 停漸變）
const bi = await ev("() => getComputedStyle(document.querySelector('#appbar .hv-topbar')).borderImageSource");
ok("iv2_appbar_scope_css", bi !== "none", JSON.stringify(bi));

// 橫向不爆（appbar 全寬、無橫向捲軸）
const w = await ev("() => ({ sw: document.documentElement.scrollWidth, cw: document.documentElement.clientWidth, abW: document.getElementById('appbar').getBoundingClientRect().width })");
ok("vi_no_page_overflow", w.sw <= w.cw + 1, JSON.stringify(w));

const pass = Object.keys(R).filter((k) => R[k].ok).length;
const total = Object.keys(R).length;
console.log(JSON.stringify({ pass: pass, total: total, R: R }, null, 1));
process.exit(pass === total ? 0 : 1); // F3：fail 要 exit 1
