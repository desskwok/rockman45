const task = await taskSpace("bc-" + Date.now());
const page = task.page("p1");
const ev = (s) => page.evaluate("(" + s + ")()");
const wait = (ms) => page.waitForTimeout(ms);
await page.goto("http://localhost:8000/");
await page.waitForLoadState("domcontentloaded");
await wait(700);

const out = {};
out.grain = await ev(`() => { const g = document.getElementById('grain'); if (!g) return null; const cs = getComputedStyle(g); return { opacity: cs.opacity, blend: cs.mixBlendMode, pe: cs.pointerEvents, z: cs.zIndex, bg: cs.backgroundImage.slice(0,40), anims: g.getAnimations().length, trans: cs.transitionProperty }; }`);
out.sheen = await ev(`() => { const s = document.querySelector('#homeview .hv-sheen'); if (!s) return null; const cs = getComputedStyle(s); return { anim: cs.animationName, dur: cs.animationDuration, pe: cs.pointerEvents, z: cs.zIndex }; }`);
out.anim = await ev(`() => { const g = (s,p) => { const e=document.querySelector(s); if(!e) return null; const cs=getComputedStyle(e,p); return { name: cs.animationName, dur: cs.animationDuration }; };
  return { dot: g('#homeview .hv-sys .hv-dot'), fill: g('#homeview .hv-sys .hv-fill','::before'), badge: g('#homeview .hv-badge'), shards: g('#hv-shards'), char: g('#homeview .hv-char') }; }`);
out.corner = await ev(`() => { const r = (s) => { const e=document.querySelector(s); if(!e) return null; const cs=getComputedStyle(e,'::before'); return { content: cs.content, size: cs.backgroundSize.slice(0,60), pos: cs.backgroundPosition.slice(0,60), pos_panel: getComputedStyle(e).position }; };
  return { topbar: r('#homeview .hv-topbar'), hpblock: r('#app .hp-block'), hvcard: r('#homeview .hv-card') }; }`);
out.topbarBorder = await ev(`() => { const cs = getComputedStyle(document.querySelector('#homeview .hv-topbar')); return { bw: cs.borderBottomWidth, bi: cs.borderImageSource.slice(0,90) }; }`);
out.stagger = await ev(`() => { const w = document.querySelector('#homeview .hv-wrap'); return { cls: w.className, kids: [...w.children].map(k => k.className + '|' + k.classList.contains('in')) }; }`);
out.tween = await ev(`() => { const m = document.getElementById('hv-max'); const before = m.textContent; return new Promise(res => { __t.showHome(); requestAnimationFrame(() => { const mid = m.textContent; setTimeout(() => res({ before, mid, after: m.textContent }), 600); }); }); }`);
out.toast = await ev(`() => { toast('測試訊息', false); var t = document.querySelector('#toast-stack .toast'); if (!t) return null; var r = { cls: t.className, tf: getComputedStyle(t).transform, trans: getComputedStyle(t).transitionProperty, z: getComputedStyle(document.getElementById('toast-stack')).zIndex, pe: getComputedStyle(document.getElementById('toast-stack')).pointerEvents }; return new Promise(res => setTimeout(() => { r.tf2 = getComputedStyle(t).transform; res(r); }, 500)); }`);

// 座標：舊公式 vs 新 cellXY（視窗 900 寬）
out.coords = await (async () => {
  await ev("() => __t.startBattle()");
  await wait(400);
  const r = await ev(`() => {
    const gw = document.getElementById('grid-wrap');
    const gRect = gw.getBoundingClientRect();
    const g = document.getElementById('grid');
    const cs = getComputedStyle(g);
    const w = g.clientWidth / 6, h = g.clientHeight / 3;
    const rows = [];
    for (let c = 0; c < 6; c++) {
      const cell = document.querySelectorAll('#grid .cell')[c];
      const cr = cell.getBoundingClientRect();
      const truth = cr.left - gRect.left + cr.width / 2;
      const old = c * w + w / 2;
      const neu = cellXY(c, 0);
      rows.push({ c, truth: Math.round(truth), old: Math.round(old), neu: Math.round(neu.x), oldErr: Math.round(old - truth), newErr: Math.round(neu.x - truth) });
    }
    return rows;
  }`);
  return r;
})();

console.log(JSON.stringify(out, null, 1));
process.exit(0);
