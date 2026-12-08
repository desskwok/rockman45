// 批 A 實測：震屏／音效／傷害數字 WAAPI
const task = await taskSpace("vu-batchA-" + Date.now());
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
await wait(250);

ok("1_sfx_api", (await ev("() => typeof window.__sfxCount === 'function'")) === true);

// --- 真受擊：射 buster 打 forte（2000hp，唔會一炮死）---
await ev("() => { __t.setOpp('forte'); }");
await wait(120);
await ev("() => { __t.startBattle(); }");
await wait(400);
const hp0 = await ev("() => __t.state().e.hp");
const n0 = await ev("() => window.__sfxCount()");
await ev("() => { __t.setPos({ c: 0, r: 1 }, { c: 4, r: 1 }); }");
let sawShake = false, maxTr = "";
for (let i = 0; i < 50; i++) {
  if (i % 6 === 0) await ev("() => { __t.setPos({ c: 0, r: 1 }, { c: 4, r: 1 }); __t.fireBuster(); }");
  const t = await ev("() => document.getElementById('grid-wrap').style.transform");
  if (/translate\(/.test(t || "")) { sawShake = true; maxTr = t; }
  await wait(60);
}
const hp1 = await ev("() => __t.state().e.hp");
const n1 = await ev("() => window.__sfxCount()");
ok("2_hit_landed", hp1 < hp0, JSON.stringify({ hp0: hp0, hp1: hp1 }));
ok("2_hit_sfx", n1 > n0, JSON.stringify({ n0: n0, n1: n1 }));
ok("2_hit_shake", sawShake, JSON.stringify(maxTr));

// --- 玩家受傷 phit ---
const p0 = await ev("() => window.__sfxCount()");
await ev("() => { __t.killPlayer(); }");
await wait(80);
const p1 = await ev("() => window.__sfxCount()");
ok("3_phit", p1 > p0, JSON.stringify({ p0: p0, p1: p1 }));

// --- 擊破 boom（restart 打 met）---
await wait(300);
await ev("() => { __t.setOpp('met'); }");
await wait(120);
await ev("() => { __t.startBattle(); }");
await wait(350);
const b0 = await ev("() => window.__sfxCount()");
await ev("() => { __t.killEnemy(); }");
await wait(80);
const b1 = await ev("() => window.__sfxCount()");
const over = await ev("() => __t.state().gameOver");
ok("4_boom", b1 > b0 && over === "win", JSON.stringify({ b0: b0, b1: b1, over: over }));

// --- 震屏衰減：800ms 後 transform 清空 ---
await wait(900);
const tr2 = await ev("() => document.getElementById('grid-wrap').style.transform");
ok("5_shake_decay", tr2 === "", JSON.stringify(tr2));

// --- HUD 唔喺 grid-wrap 內 → 唔會被震 ---
ok("6_hud_separate", (await ev("() => !!document.querySelector('#grid-wrap #p-hp-text, #grid-wrap .status, #grid-wrap .hp-block')")) === false);

// --- fx WAAPI ---
const fxr = await ev(`() => {
  var gw = document.getElementById('grid-wrap');
  var before = gw.querySelectorAll('.fx').length;
  __t.startBattle();
  __t.killEnemy();
  var els = gw.querySelectorAll('.fx');
  var el = els[els.length - 1];
  var an = el.getAnimations ? el.getAnimations() : [];
  var cs = getComputedStyle(el);
  var kf = an.length ? an[0].effect.getKeyframes() : [];
  return { added: els.length - before, nAnim: an.length,
    dur: an.length ? an[0].effect.getTiming().duration : -1,
    lastTransform: kf.length ? kf[kf.length - 1].transform : '',
    fontSize: cs.fontSize, shadow: cs.textShadow, color: cs.color };
}`);
ok("7_fx_added", fxr.added === 1, JSON.stringify(fxr.added));
ok("7_fx_waapi", fxr.nAnim === 1 && fxr.dur === 800, JSON.stringify({ n: fxr.nAnim, dur: fxr.dur }));
ok("7_fx_float34", /34px/.test(fxr.lastTransform || ""), JSON.stringify(fxr.lastTransform));
ok("7_fx_font", /^(18|19|20)px$/.test(fxr.fontSize), JSON.stringify(fxr.fontSize));
ok("7_fx_shadow", fxr.shadow !== "none" && /rgb/.test(fxr.shadow || ""), JSON.stringify(fxr.shadow));

await wait(900);
ok("8_fx_removed", (await ev("() => document.querySelectorAll('#grid-wrap .fx').length")) === 0);

// --- AudioContext 綁手勢 resume ---
const ae = await ev("() => { var a = window.__vuACProbe; return { ctor: !!(window.AudioContext||window.webkitAudioContext) }; }");
ok("9_audio_ctor", ae.ctor === true, JSON.stringify(ae));
const gest = await ev(`() => {
  var r = { fired: false };
  try { window.dispatchEvent(new PointerEvent('pointerdown')); r.fired = true; } catch (e) {}
  return r;
}`);
ok("9_gesture_no_throw", gest.fired === true, JSON.stringify(gest));

const total = await ev("() => window.__sfxCount()");
ok("10_sfx_total", total > 0, JSON.stringify(total));

console.log(JSON.stringify({ pass: Object.keys(R).filter((k) => R[k].ok).length, total: Object.keys(R).length, R: R, sfxTotal: total }, null, 1));
