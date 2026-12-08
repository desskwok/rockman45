// visual-check.mjs —— 視覺三項自查（scanline / 45° 切角 / 靜態 glow）
// keyframes 紅線：基線（bak）有 6 個，移植後唔准多過 6（我新增 0）
const task = await taskSpace("vis-" + Date.now());
const page = task.page("p1");
const ev = (s) => page.evaluate("(" + s + ")()");

await page.goto("http://localhost:8000/");
await page.waitForTimeout(900);

// 第一階段：主頁仍然存在嘅元素（唔開 deckview 前先量）
const home = await ev(`() => {
  const R = {};
  const crt = document.getElementById('pt-crt') || document.querySelector('.pt-crt');
  const cs = crt ? getComputedStyle(crt) : null;
  R.scanline = {
    exists: !!crt,
    hasRepeating: cs ? cs.backgroundImage.includes('repeating-linear-gradient') : false,
    hasVignette: cs ? cs.backgroundImage.includes('radial-gradient') : false,
    pointer: cs ? cs.pointerEvents : null,
    animCount: crt ? crt.getAnimations().length : -1
  };
  const clipOf = s => { const e = document.querySelector(s); if (!e) return null; return getComputedStyle(e).clipPath; };
  const card = clipOf('#homeview .hv-card');
  const btn = clipOf('#appbar .hv-btn');
  const chip = clipOf('#app .hp-block');
  R.cut = { card: card, cardOk: /12px/.test(card || ''), btn: btn, btnOk: /8px/.test(btn || ''),
             hpBlock: chip, hpBlockOk: /8px/.test(chip || '') };
  const cardEl = document.querySelector('#homeview .hv-card');
  const badgeEl = document.querySelector('#homeview .hv-badge');
  const ccs = cardEl ? getComputedStyle(cardEl) : null;
  const bcs = badgeEl ? getComputedStyle(badgeEl) : null;
  R.glow = {
    cardShadow: ccs ? ccs.boxShadow.slice(0, 120) : null,
    cardShadowOk: !!(ccs && ccs.boxShadow && ccs.boxShadow !== 'none'),
    badgeShadow: bcs ? bcs.boxShadow.slice(0, 120) : null,
    badgeShadowOk: !!(bcs && bcs.boxShadow && bcs.boxShadow !== 'none'),
    cardAnimName: ccs ? ccs.animationName : null
  };
  let kf = [];
  for (const sh of document.styleSheets) {
    try { for (const r of sh.cssRules) if (r.type === CSSRule.KEYFRAMES_RULE) kf.push(r.name); } catch (e) {}
  }
  R.keyframes = { count: kf.length, names: kf };
  R.fonts = { chakra: document.fonts.check('16px "Chakra Petch"'), loaded: [...document.fonts].filter(f => f.status === 'loaded').length };
  return R;
}`);

// 第二階段：開 deckview（行資料由 renderDeck 生成，必須真開頁先有 .dv-row）
const opened = await ev("() => (window.__t && window.__t.openDeck(true)) === true");
await page.waitForTimeout(300);

const deck = await ev(`() => {
  const rowEl = document.querySelector('#deckview .dv-row');
  const cs = rowEl ? getComputedStyle(rowEl) : null;
  const host = document.getElementById('deckview');
  return {
    open: !!(host && host.classList.contains('open')),
    rowCount: document.querySelectorAll('#deckview .dv-row').length,
    rowClip: cs ? cs.clipPath : null,
    navi: !!document.querySelector('#deckview .dv-navi'),
    naviImg: !!document.querySelector('#deckview .dv-navi img'),
    chipIcon: cs ? getComputedStyle(rowEl, '::before').content : null
  };
}`);

const res = {
  scanline: home.scanline,
  cut: Object.assign({}, home.cut, { deckRow: deck.rowClip, deckRowOk: /8px/.test(deck.rowClip || '') }),
  glow: Object.assign({}, home.glow, { deckNavi: deck.navi, deckNaviImg: deck.naviImg, chipIcon: deck.chipIcon }),
  keyframes: home.keyframes,
  fonts: home.fonts,
  deckUi: { opened, open: deck.open, rowCount: deck.rowCount }
};

const checks = {
  "1_scanline_static_overlay": res.scanline.exists && res.scanline.hasRepeating && res.scanline.hasVignette && res.scanline.pointer === 'none' && res.scanline.animCount === 0,
  "2_cut_12px_card": res.cut.cardOk,
  "3_cut_8px_btn": res.cut.btnOk,
  "4_cut_8px_deckRow": res.cut.deckRowOk,
  "5_cut_8px_shared_hpblock": res.cut.hpBlockOk,
  "6_glow_card_shadow": res.glow.cardShadowOk && res.glow.cardAnimName === 'none',
  "7_glow_badge_shadow": res.glow.badgeShadowOk,
  "8_no_new_keyframes": res.keyframes.count <= 6,
  "9_deck_navi_avatar": res.glow.deckNavi && res.glow.deckNaviImg,
  "10_deck_chip_icon": res.glow.chipIcon !== 'none' && res.glow.chipIcon !== null,
  "11_fonts_loaded": res.fonts.chakra === true && res.fonts.loaded >= 8
};
const pass = Object.values(checks).filter(Boolean).length;
const total = Object.keys(checks).length;
console.log(JSON.stringify({ pass, total, checks, res }, null, 1));
process.exit(pass === total ? 0 : 1); // F3：fail 要 exit 1
