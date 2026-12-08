// chk_visual_v1.mjs — 視覺 v1 驗收（主角三態立繪 + 晶片卡圖三處）
// 對照 brief_visual_v1.md（v2）第 4 點；零新 keyframes
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(HERE, "..", "prototype");
const BASE = "http://localhost:8000/";

const results = [];
function chk(name, ok, detail) {
  results.push({ name, ok: !!ok, detail });
  console.log((ok ? "PASS " : "FAIL ") + name + (detail ? " :: " + (typeof detail === "string" ? detail : JSON.stringify(detail)) : ""));
}

const KEYS = ["cannon", "wide", "bomb", "recover", "widesword", "spread", "homing", "barrier"];
const KEYSETS = [
  ["cannon", "wide", "bomb", "recover", "widesword"],
  ["spread", "homing", "barrier", "cannon", "wide"],
];

const task = await taskSpace("chk-visual-v1-" + Date.now());
const page = task.page("main");
const ev = (s) => page.evaluate("(" + s + ")()");
const wait = (ms) => page.waitForTimeout(ms);
const setVp = (w, h) => page.cdp("Emulation.setDeviceMetricsOverride", { width: w, height: h, deviceScaleFactor: 1, mobile: false });

await setVp(1200, 900);
await page.goto(BASE);
await page.waitForLoadState("domcontentloaded");
await wait(500);
await ev("() => __t.setAuto(false)"); // B-fix2：立繪時序測試隔離——關自動攻擊（每 ~0.7s poseShoot 會擾亂 pose_shoot_200ms／pose_retrigger_resets）

// ---- ① 立繪 DOM：img#playerPose 存在，預設 idle，不食 pointer ----
await ev("() => __t.startBattle()");
await wait(120);
{
  const r = await ev(`() => {
    const im = document.getElementById('playerPose');
    if (!im) return { ok: false, why: 'no #playerPose' };
    const cs = getComputedStyle(im);
    return { ok: true, tag: im.tagName, src: im.getAttribute('src'), pe: cs.pointerEvents,
      h: im.offsetHeight, w: im.offsetWidth, pos: cs.position };
  }`);
  chk("pose_dom_idle", r.ok && r.tag === "IMG" && /player_idle\.png$/.test(r.src) && r.pe === "none" && r.h > 20 && r.pos === "absolute", r);
}

// 計時小工具：喺 page 內以 10ms 輪詢，量由觸發到返 idle 嘅時間
const poseTimeline = (trigger) => ev(`() => new Promise(function (res) {
  var im = document.getElementById('playerPose');
  var t0 = performance.now();
  var sawAt = 0, log = [];
  (${trigger})();
  var iv = setInterval(function () {
    var src = (im && im.getAttribute('src')) || '';
    var t = Math.round(performance.now() - t0);
    if (log.length < 3 || src.indexOf('idle') >= 0) log.push([t, src.slice(-10)]);
    if (!sawAt && src.indexOf('player_shoot') >= 0) sawAt = t;
    if (!sawAt && src.indexOf('player_hit') >= 0) sawAt = t;
    if (sawAt && src.indexOf('player_idle') >= 0) {
      clearInterval(iv);
      res({ ok: true, sawAt: sawAt, idleAt: t, log: log });
    }
    if (t > 1500) { clearInterval(iv); res({ ok: false, sawAt: sawAt, log: log }); }
  }, 10);
})`);

// ---- ② 開槍 200ms（±50）→ 自動返 idle ----
await ev("() => __t.setHand(['cannon','wide','bomb','recover','widesword'])");
{
  const r = await poseTimeline("function(){ __t.poseShoot(); }");
  chk("pose_shoot_200ms", r.ok && r.sawAt <= 60 && r.idleAt >= 150 && r.idleAt <= 250, r);
  await wait(80);
}

// ---- ③ 受擊 350ms（±50） ----
{
  const r = await poseTimeline("function(){ __t.poseHit(); }");
  chk("pose_hit_350ms", r.ok && r.sawAt <= 60 && r.idleAt >= 300 && r.idleAt <= 400, r);
  await wait(80);
}

// ---- ④ 受擊優先：hit 期間 shoot 唔搶；反序亦即刻轉 hit ----
{
  await ev("() => __t.poseHit()");
  await wait(50);
  const a = await ev("() => { __t.poseShoot(); return document.getElementById('playerPose').getAttribute('src'); }");
  await wait(400);
  await ev("() => __t.poseShoot()");
  await wait(50);
  const b = await ev("() => { __t.poseHit(); return document.getElementById('playerPose').getAttribute('src'); }");
  chk("pose_hit_priority", /player_hit\.png$/.test(a) && /player_hit\.png$/.test(b), { duringHit_shootIgnored: a, shootThenHit: b });
  await wait(400);
}

// ---- ⑤ 重觸發重置 timer：第二次 shoot 會由 200ms 重新倒數 ----
{
  const r = await ev(`() => new Promise(function (res) {
    var im = document.getElementById('playerPose');
    var t0 = performance.now();
    __t.poseShoot();
    setTimeout(function () { __t.poseShoot(); }, 120);
    setTimeout(function () {
      var at250 = im.getAttribute('src');
      setTimeout(function () {
        res({ at250: at250, at330: im.getAttribute('src') });
      }, 230);
    }, 200);
  })`);
  chk("pose_retrigger_resets", /player_shoot\.png$/.test(r.at250) && /player_idle\.png$/.test(r.at330), r);
  await wait(350);
}

// ---- ⑥ 零新 keyframes（基線 6 條） ----
{
  const r = await ev(`() => { let n = 0, names = [];
    for (const sh of document.styleSheets) { try { for (const x of sh.cssRules) if (x.type === CSSRule.KEYFRAMES_RULE) { n++; names.push(x.name); } } catch (e) {} }
    return { n: n, names: names }; }`);
  // 基線 5：chgPulse 已於 20261208 集氣特效統一一併刪除（原 6 = 5 hv-* + chgPulse）
  chk("pose_zero_new_keyframes", r.n === 5, r);
}

// ---- ⑦ renderDeck 行內卡圖 8/8（對照表 8 key） ----
{
  const r = await ev(`() => {
    __t.openDeck(true);
    const rows = [...document.querySelectorAll('#dv-list .dv-row')];
    const imgs = [...document.querySelectorAll('#dv-list .dv-thumb')];
    return { rows: rows.length, thumbs: imgs.length,
      srcs: imgs.map(i => i.getAttribute('src')),
      shown: imgs.map(i => i.offsetHeight > 20),
      rowH: rows.map(x => x.offsetHeight) };
  }`);
  const want = KEYS.every(k => r.srcs.includes("assets/chips/chip_" + k + ".svg"));
  chk("deck_thumb_8of8", r.rows === 8 && r.thumbs === 8 && want && r.shown.every(Boolean), r);
}

// ---- ⑧ 320px 闊：deck 行無橫向溢出（卡圖唔撐爆） ----
{
  await setVp(320, 640);
  await wait(350);
  const r = await ev(`() => {
    const de = document.documentElement;
    const wrap = document.getElementById('dv-list');
    const rows = [...document.querySelectorAll('#dv-list .dv-row')];
    return { scrollW: de.scrollWidth, innerW: window.innerWidth,
      listScrollW: wrap ? wrap.scrollWidth : -1, listW: wrap ? wrap.clientWidth : -1,
      maxRowH: Math.max.apply(null, rows.map(x => x.offsetHeight).concat([0])) };
  }`);
  chk("deck_320_no_hscroll", r.listScrollW <= r.listW + 1 && r.maxRowH <= 110 && r.scrollW <= r.innerW + 8, r);
  await setVp(1200, 900);
  await wait(250);
  await ev("() => { const b = document.getElementById('dv-back'); if (b) b.click(); }");
  await wait(250);
}

// ---- ⑨ .chip 卡面接 8 key SVG（兩手牌覆蓋 8 key） ----
{
  const got = {};
  for (const set of KEYSETS) {
    await ev(`() => __t.setHand(${JSON.stringify(set)})`);
    await wait(120);
    const bgs = await ev(`() => [...document.querySelectorAll('#hand .chip')].map(c => getComputedStyle(c).backgroundImage)`);
    set.forEach((k, i) => {
      got[k] = !!(bgs[i] && bgs[i].includes("chip_" + k + ".svg"));
    });
  }
  const bad = KEYS.filter(k => !got[k]);
  chk("hand_chip_art_8keys", bad.length === 0, { ok: got, bad: bad });
}

// ---- ⑩ 卡面文字仍可讀：每 key .nm/.dmg 有字、有陰影、非透明 ----
{
  const bad = [];
  for (const set of KEYSETS) {
    await ev(`() => __t.setHand(${JSON.stringify(set)})`);
    await wait(120);
    const rows = await ev(`() => [...document.querySelectorAll('#hand .chip')].map(c => {
      const nm = c.querySelector('.nm'), dm = c.querySelector('.dmg');
      const cs = nm ? getComputedStyle(nm) : null;
      return { txt: (nm ? nm.textContent.trim() : '') + '|' + (dm ? dm.textContent.trim() : ''),
        op: cs ? cs.opacity : null, sh: cs ? cs.textShadow : null, vis: c.offsetWidth > 40 && c.offsetHeight > 30 };
    })`);
    rows.forEach((r, i) => {
      if (!r.txt || r.txt === "|" || r.op !== "1" || !r.sh || r.sh === "none" || !r.vis) bad.push({ key: set[i], r: r });
    });
  }
  chk("chip_text_readable", bad.length === 0, bad);
}

// ---- ⑪ info 彈窗：雙擊卡 → 大圖 = 對應 SVG，關閉正常 ----
{
  await ev("() => __t.setHand(['homing','barrier','cannon','bomb','wide'])");
  await wait(120);
  const r = await ev(`() => {
    const c = document.querySelector('#hand .chip');
    c.dispatchEvent(new MouseEvent('dblclick', { bubbles: true }));
    const m = document.getElementById('chipInfo');
    const im = document.getElementById('ci-img');
    const shown = m.classList.contains('show');
    const big = im.offsetWidth >= 100 && im.offsetHeight >= 60;
    const src = im.getAttribute('src');
    const nm = document.getElementById('ci-nm').textContent;
    document.getElementById('ci-close').click();
    return { shown: shown, big: big, src: src, nm: nm, closed: !m.classList.contains('show'),
      hidden: m.getAttribute('aria-hidden') };
  }`);
  chk("info_modal_art", r.shown && r.big && /chip_homing\.svg$/.test(r.src) && r.nm === "Homing" && r.closed && r.hidden === "true", r);
  await wait(200);
}

// ---- ⑫ 資產經 HOST 200 且 bytes 同磁碟一致（3 立繪 + 8 卡圖） ----
{
  const files = ["assets/poses/player_idle.png", "assets/poses/player_shoot.png", "assets/poses/player_hit.png"]
    .concat(KEYS.map(k => "assets/chips/chip_" + k + ".svg"));
  const bad = [];
  for (const f of files) {
    const res = await fetch(BASE + f);
    const buf = Buffer.from(await res.arrayBuffer());
    const disk = fs.readFileSync(path.join(ROOT, f));
    if (res.status !== 200 || buf.length !== disk.length || !buf.equals(disk)) {
      bad.push({ f, status: res.status, got: buf.length, disk: disk.length });
    }
  }
  chk("assets_http_200_bytes", bad.length === 0, bad.length ? bad : files.length + "/" + files.length + " match");
}

const pass = results.filter(r => r.ok).length;
console.log("\n[chk_visual_v1] " + pass + "/" + results.length);
process.exit(pass === results.length ? 0 : 1);
