const task = await taskSpace("visprobe-" + Date.now());
const page = task.page("p1");
const ev = (s) => page.evaluate("(" + s + ")()");
const wait = (ms) => page.waitForTimeout(ms);
await page.goto("http://localhost:8000/");
await page.waitForLoadState("domcontentloaded");
await wait(600);
await ev("() => __t.startBattle()");
await wait(100);
const info = await ev(`() => {
  const im = document.getElementById('playerPose');
  let kf = 0; const names = [];
  for (const sh of document.styleSheets) { try { for (const r of sh.cssRules) if (r.type === CSSRule.KEYFRAMES_RULE) { kf++; names.push(r.name); } } catch (e) {} }
  return { pose: im ? { tag: im.tagName, src: im.getAttribute('src'), pe: getComputedStyle(im).pointerEvents, h: im.offsetHeight, w: im.offsetWidth } : null,
    kf, names, ci: !!document.getElementById('chipInfo') };
}`);
console.log(JSON.stringify(info));
const deck = await ev(`() => { __t.openDeck(true); const rows=[...document.querySelectorAll('#dv-list .dv-row')]; return { rows: rows.length, thumbs: document.querySelectorAll('#dv-list .dv-thumb').length, srcs: [...document.querySelectorAll('#dv-list .dv-thumb')].map(i=>i.getAttribute('src')), rowH: rows[0] && rows[0].offsetHeight }; }`);
console.log(JSON.stringify(deck));
await ev("() => document.getElementById('dv-back').click()");
await wait(200);
const hand = await ev(`() => { __t.startBattle(); __t.setHand(['cannon']); const c=document.querySelector('#hand .chip'); return { bg: getComputedStyle(c).backgroundImage.slice(0,180), name: c.textContent.trim().slice(0,60), sh: getComputedStyle(c.querySelector('.nm')).textShadow }; }`);
console.log(JSON.stringify(hand));
const modal = await ev(`() => { const c=document.querySelector('#hand .chip'); c.dispatchEvent(new MouseEvent('dblclick',{bubbles:true})); const m=document.getElementById('chipInfo'); const i=document.getElementById('ci-img'); return { show: m.classList.contains('show'), img: i.getAttribute('src'), nm: document.getElementById('ci-nm').textContent }; }`);
console.log(JSON.stringify(modal));
process.exit(0);
