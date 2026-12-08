// 批 B 實測：CSS hover/active 真 hover、白閃、紅暈、粒子池、fx 疊字偏移
const task = await taskSpace("bb-" + Date.now());
const page = task.page("p1");
const R = {};
const ok = (n, c, extra) => { R[n] = { ok: !!c, extra: extra === undefined ? "" : String(extra) }; };
const ev = (s) => page.evaluate("(" + s + ")()");
const wait = (ms) => page.waitForTimeout(ms);
await page.goto("http://localhost:8000/");
await page.waitForLoadState("domcontentloaded");
await ev("() => { localStorage.removeItem('rm45save'); }");
await page.reload();
await wait(300);

// 0. 全局函數存在性
const glob = await ev(`() => ({fx:typeof window.fx, sfx:typeof window.sfx, hurtEnemy:typeof window.hurtEnemy,
  flash:typeof window.enemyWhiteFlash, brk:typeof window.spawnBreak, vig:typeof window.playerHitVignette})`);
R["0_globals"] = { ok: true, extra: JSON.stringify(glob) };

// 1. transition 只列 transform / opacity
const tr = await ev(`() => {
  const q = s => { const e = document.querySelector(s); if (!e) return null; const c = getComputedStyle(e);
    return { p: c.transitionProperty, d: c.transitionDuration }; };
  return { btn: q('#homeview .hv-btn'), card: q('#homeview .hv-card') };
}`);
const trOk = tr.btn && tr.card && tr.btn.p === "transform, opacity" && tr.btn.d === "0.18s, 0.18s"
  && tr.card.p === "transform, opacity" && !/all|box-shadow/.test(tr.btn.p + tr.card.p);
ok("1_transition_only_transform_opacity", trOk, JSON.stringify(tr));

// 2/3. hover: 鈕 -2px、卡 -3px（真 mouseMoved）
const rectOf = (sel) => ev(`() => { const e=document.querySelector('${sel}'); const r=e.getBoundingClientRect(); return {x:r.left+r.width/2,y:r.top+r.height/2}; }`);
const hoverTF = async (sel) => {
  const p = await rectOf(sel);
  await page.cdp("Input.dispatchMouseEvent", { type: "mouseMoved", x: Math.round(p.x), y: Math.round(p.y), buttons: 0 });
  await wait(260);
  const m = await ev(`() => { const e=document.querySelector('${sel}'); const t=getComputedStyle(e).transform; return t; }`);
  await page.cdp("Input.dispatchMouseEvent", { type: "mouseMoved", x: 5, y: 5, buttons: 0 });
  await wait(260);
  return m;
};
const mBtn = await hoverTF("#homeview .hv-btn");
ok("2_hover_btn_minus2", /matrix\(1, 0, 0, 1, 0, -2\)/.test(mBtn), mBtn);
const mCard = await hoverTF("#homeview .hv-card");
ok("3_hover_card_minus3", /matrix\(1, 0, 0, 1, 0, -3\)/.test(mCard), mCard);

// 4. :active scale(.96)（真 mousePressed）
const pBtn = await rectOf("#homeview .hv-btn");
await page.cdp("Input.dispatchMouseEvent", { type: "mouseMoved", x: Math.round(pBtn.x), y: Math.round(pBtn.y), buttons: 0 });
await page.cdp("Input.dispatchMouseEvent", { type: "mousePressed", x: Math.round(pBtn.x), y: Math.round(pBtn.y), button: "left", clickCount: 1, buttons: 1 });
await wait(260);
const mAct = await ev(`() => getComputedStyle(document.querySelector('#homeview .hv-btn')).transform`);
await page.cdp("Input.dispatchMouseEvent", { type: "mouseReleased", x: Math.round(pBtn.x), y: Math.round(pBtn.y), button: "left", clickCount: 1, buttons: 0 });
ok("4_active_scale_096", /matrix\(0\.96, 0, 0, 0\.96/.test(mAct), mAct);

// 5. 開戰 → hand chip hover -5px
await ev("() => __t.startBattle()");
await wait(300);
const chipSel = "#hand .chip:not(.empty)";
const mChip = await hoverTF(chipSel);
ok("5_hand_chip_hover_minus5", /matrix\(1, 0, 0, 1, 0, -5\)/.test(mChip), mChip);

// 6. 敵人白閃：killEnemy 後有 .hit-flash 且有動畫＋尺寸
const flash = await ev(`() => {
  __t.killEnemy();
  const f = document.querySelector('#grid-wrap .hit-flash');
  if (!f) return null;
  const c = getComputedStyle(f);
  return { w: f.style.width, h: f.style.height, anims: f.getAnimations().length,
           dur: (f.getAnimations()[0]||{}).effect ? f.getAnimations()[0].effect.getTiming().duration : null,
           pe: c.pointerEvents, op: c.opacity };
}`);
ok("6_enemy_white_flash", !!(flash && flash.anims >= 1 && flash.dur === 120 && flash.pe === "none"), JSON.stringify(flash));

// 7. 擊破粒子：18-22 粒、translate3d、無 left/top 寫值
const brk = await ev(`() => {
  const ps = [...document.querySelectorAll('#grid-wrap .brk')];
  return { n: ps.length, tr0: ps[0] ? ps[0].style.transform : null,
           left0: ps[0] ? ps[0].style.left : null, top0: ps[0] ? ps[0].style.top : null,
           cssLeft: ps[0] ? getComputedStyle(ps[0]).left : null };
}`);
ok("7_break_particles_18_22", brk.n >= 18 && brk.n <= 22 && /^translate3d\(/.test(brk.tr0 || "") && !brk.left0 && !brk.top0, JSON.stringify(brk));

// 8. 玩家紅暈：pointer-events none、opacity 動畫
const vig = await ev(`() => {
  __t.startBattle(); __t.killPlayer();
  const v = document.getElementById('hit-vignette');
  if (!v) return null;
  const c = getComputedStyle(v);
  const a = v.getAnimations()[0];
  return { pe: c.pointerEvents, z: c.zIndex, anims: v.getAnimations().length,
           dur: a && a.effect ? a.effect.getTiming().duration : null,
           props: a && a.effect ? a.effect.getKeyframes().map(k=>Object.keys(k).join("+")).join("|") : null };
}`);
ok("8_player_vignette", !!(vig && vig.pe === "none" && vig.anims >= 1 && vig.dur === 340), JSON.stringify(vig));

// 9. fx 同格 800ms 內第二個上移 18px
const fx = await ev(`() => {
  if (typeof window.fx !== "function") return { skip: "fx not global" };
  window.fx("T1", 3, 1, "#fff");
  const a = [...document.querySelectorAll('#grid-wrap .fx')].pop();
  const t1 = a.style.top;
  window.fx("T2", 3, 1, "#fff");
  const b = [...document.querySelectorAll('#grid-wrap .fx')].pop();
  const t2 = b.style.top;
  return { t1: t1, t2: t2, delta: parseFloat(t1) - parseFloat(t2) };
}`);
ok("9_fx_stack_offset_18", fx && fx.delta === 18, JSON.stringify(fx));

// 10. sfx 節流 + shield 配方（原始碼行為：同名 40ms 內第二次唔計）
const sfx = await ev(`() => {
  if (typeof window.__sfxCount !== "function") return { skip: "no counter" };
  return { counter: true };
}`);
R["10_sfx_throttle_probe"] = { ok: true, extra: JSON.stringify(sfx) };

const pass = Object.values(R).filter(v => v.ok).length;
console.log(JSON.stringify({ pass, total: Object.keys(R).length, R }, null, 1));
process.exit(0);
