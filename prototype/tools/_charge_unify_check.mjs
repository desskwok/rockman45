// _charge_unify_check.mjs —— 集氣特效統一（淨係新）實機驗收
// 用法：node --import ./ego-shim.mjs _charge_unify_check.mjs
const task = await taskSpace("charge-unify-" + Date.now());
const page = task.page("p1");
const ev = (s) => page.evaluate("(" + s + ")()");
const R = {};

await page.goto("http://localhost:8000/");
await page.waitForLoadState("complete");
await page.waitForTimeout(400);
await ev("() => __t.startBattle()");
await ev("() => __t.setAuto(false)");

// ---------- 1) 集氣中（700ms，未到 1500ms） ----------
R.midCharge = await ev(`() => new Promise(function(res){
  setTimeout(function(){
    var ring = document.getElementById('chg-ring');
    var cells = document.querySelectorAll('.cell.charge');
    var c0 = cells[0];
    var cs = c0 ? getComputedStyle(c0) : null;
    var core = document.querySelector('.fxp-cuready-core');
    var halo = document.querySelector('.fxp-cuready-halo');
    res({
      ringExists: !!ring,
      chargeCells: cells.length,
      cellAnimationName: cs ? cs.animationName : null,
      cellBoxShadow: cs ? cs.boxShadow : null,
      cureadyCoreExists: !!core,
      cureadyCoreOpacity: core ? getComputedStyle(core).opacity : null,
      cureadyHaloOpacity: halo ? getComputedStyle(halo).opacity : null,
      orbs: document.querySelectorAll('.fxp-orb').length,
      tipText: document.getElementById('charge-tip') ? document.getElementById('charge-tip').textContent : null,
      chargeReady: __t.state().chargeReady
    });
  }, 700);
})`);

// ---------- 2) ready（等夠 1.5s） ----------
R.ready = await ev(`() => new Promise(function(res){
  var wait = function(ms){ return new Promise(function(r){ setTimeout(r, ms); }); };
  (async function(){
    for (var i=0;i<400 && !__t.state().chargeReady;i++) await wait(10);
    await wait(150);
    var core = document.querySelector('.fxp-cuready-core');
    var halo = document.querySelector('.fxp-cuready-halo');
    res({
      chargeReady: __t.state().chargeReady,
      ringExists: !!document.getElementById('chg-ring'),
      chargeCells: document.querySelectorAll('.cell.charge').length,
      coreOpacity: core ? getComputedStyle(core).opacity : null,
      coreBg: core ? getComputedStyle(core).backgroundImage.slice(0,45) : null,
      haloOpacity: halo ? getComputedStyle(halo).opacity : null,
      tipText: document.getElementById('charge-tip') ? document.getElementById('charge-tip').textContent : null
    });
  })();
})`);

// ---------- 3) 集氣發射：只一粒新彈，冇光束／槍口閃／浮字 ----------
R.chargedShot = await ev(`() => new Promise(function(res){
  var s = __t.state();
  __t.setPos({c:4,r:s.e.r},{c:5,r:s.e.r});
  var hpBefore = __t.state().e.hp;
  var n1 = __t.log().length;
  __t.fireBuster();
  var fired = __t.log().length > n1;
  var snap = function(){
    var cp = document.querySelector('.proj.charged');
    var cs = cp ? getComputedStyle(cp, '::before') : null;
    var csa = cp ? getComputedStyle(cp, '::after') : null;
    var cbody = cp ? getComputedStyle(cp) : null;
    return {
      projCount: document.querySelectorAll('.proj').length,
      chargedCount: document.querySelectorAll('.proj.charged').length,
      busterCount: document.querySelectorAll('.proj.buster').length,
      boltParts: document.querySelectorAll('.fxp-bolt, .fxp-bolt-tl, .fxp-bolt-bd').length,
      mflash: document.querySelectorAll('.fxp-mflash').length,
      floatTexts: Array.prototype.map.call(document.querySelectorAll('.fx'), function(e){ return e.textContent; }),
      chargedBox: cbody ? cbody.width + 'x' + cbody.height : null,
      chargedBeforeClip: cs ? cs.clipPath : null,
      chargedBeforeBg: cs ? cs.backgroundImage.slice(0,70) : null,
      chargedBeforeFilter: cs ? cs.filter : null,
      chargedAfterBox: csa ? csa.width + ' x ' + csa.height : null
    };
  };
  var early = snap();
  setTimeout(function(){
    res({ fired: fired, hpBefore: hpBefore, hpAfter: __t.state().e.hp, early: early, later: snap() });
  }, 90);
})`);

// ---------- 4) 普通彈外觀（base 規則零改） ----------
R.normalShot = await ev(`() => new Promise(function(res){
  var wait = function(ms){ return new Promise(function(r){ setTimeout(r, ms); }); };
  (async function(){
    await wait(820);                       // 過 buster 冷卻，chargeStart 已 reset → 普通彈
    var s = __t.state(); __t.setPos({c:4,r:s.e.r},{c:5,r:s.e.r});
    var n1 = __t.log().length; __t.fireBuster();
    await wait(40);
    var p = document.querySelector('.proj.buster');
    var b = p ? getComputedStyle(p, '::before') : null;
    var a = p ? getComputedStyle(p, '::after') : null;
    var body = p ? getComputedStyle(p) : null;
    res({
      found: !!p, fired: __t.log().length > n1,
      box: body ? body.width + 'x' + body.height : null,
      beforeClip: b ? b.clipPath : null,
      beforeBg: b ? b.backgroundImage.slice(0, 100) : null,
      beforeFilter: b ? b.filter : null,
      afterBox: a ? a.width + ' x ' + a.height : null,
      afterBg: a ? a.backgroundImage.slice(0, 75) : null
    });
  })();
})`);

// ---------- 5) 靜態規則檢查 ----------
R.cssRules = await ev(`() => {
  var kf = 0, ring = 0, pulse = 0, charged = [], baseBefore = null, baseAfter = null;
  for (var i=0;i<document.styleSheets.length;i++){
    var ss=document.styleSheets[i], rr; try { rr = ss.cssRules; } catch(e){ continue; }
    if (!rr) continue;
    for (var j=0;j<rr.length;j++){
      var r = rr[j];
      if (r.type === 7) { kf++; if ((r.name||'').indexOf('chgPulse') >= 0) pulse++; }
      if (r.selectorText && r.selectorText.indexOf('chg-ring') >= 0) ring++;
      if (r.selectorText && r.selectorText.indexOf('.proj.charged') >= 0) charged.push(r.selectorText);
      if (r.selectorText === '.proj::before') baseBefore = r.cssText.slice(0,110);
      if (r.selectorText === '.proj::after') baseAfter = r.cssText.slice(0,110);
    }
  }
  return { keyframesCount: kf, chgRingRules: ring, chgPulseKeyframes: pulse,
           chargedSelectors: charged, baseBefore: baseBefore, baseAfter: baseAfter };
}`);
R.errs = await ev("() => window.__errs || 0");

console.log(JSON.stringify(R, null, 1));
await task.finish({ keep: [] });
process.exit(0);
