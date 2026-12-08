const task = await taskSpace("bbd-" + Date.now());
const page = task.page("p1");
const ev = (s) => page.evaluate("(" + s + ")()");
const wait = (ms) => page.waitForTimeout(ms);
await page.goto("http://localhost:8000/");
await page.waitForLoadState("domcontentloaded");
await wait(300);
await ev("() => __t.startBattle()");
await wait(350);
const info = await ev(`() => {
  const e = document.querySelector('#hand .chip:not(.empty)');
  const r = e.getBoundingClientRect();
  const x = r.left + r.width/2, y = r.top + r.height/2;
  e.scrollIntoView({block:'center'});
  const r2 = e.getBoundingClientRect();
  const top = document.elementFromPoint(r2.left+r2.width/2, r2.top+r2.height/2);
  return { rect: [r.left, r.top, r.width, r.height], rect2: [r2.left, r2.top],
    topEl: top ? top.className + '|' + top.id : null,
    same: top === e || e.contains(top),
    pe: getComputedStyle(e).pointerEvents,
    handPE: getComputedStyle(document.getElementById('hand')).pointerEvents,
    html: e.outerHTML.slice(0, 120) };
}`);
console.log(JSON.stringify(info, null, 1));
const p = await ev(`() => { const e=document.querySelector('#hand .chip:not(.empty)'); const r=e.getBoundingClientRect(); return {x:Math.round(r.left+r.width/2), y:Math.round(r.top+r.height/2)}; }`);
await page.cdp("Input.dispatchMouseEvent", { type: "mouseMoved", x: p.x, y: p.y, buttons: 0 });
await wait(300);
const post = await ev(`() => { const e=document.querySelector('#hand .chip:not(.empty)');
  return { hover: e.matches(':hover'), tf: getComputedStyle(e).transform,
    rules: [...document.styleSheets].flatMap(s=>{try{return [...s.cssRules]}catch(e){return []}})
      .filter(r=>r.selectorText && r.selectorText.indexOf('chip')>=0).map(r=>r.selectorText) }; }`);
console.log(JSON.stringify({ p, post }, null, 1));
process.exit(0);
