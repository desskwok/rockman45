const task = await taskSpace("bbd2-" + Date.now());
const page = task.page("p1");
const ev = (s) => page.evaluate("(" + s + ")()");
const wait = (ms) => page.waitForTimeout(ms);
await page.goto("http://localhost:8000/");
await page.waitForLoadState("domcontentloaded");
await wait(300);
await ev("() => __t.startBattle()");
await wait(350);
const p = await ev(`() => { const e=document.querySelector('#hand .chip:not(.empty)'); const r=e.getBoundingClientRect(); return {x:Math.round(r.left+r.width/2), y:Math.round(r.top+r.height/2)}; }`);
await page.cdp("Input.dispatchMouseEvent", { type: "mouseMoved", x: p.x, y: p.y, buttons: 0 });
for (const ms of [0, 60, 200, 600]) {
  await wait(ms);
  const v = await ev(`() => { const e=document.querySelector('#hand .chip:not(.empty)');
    return { tf: getComputedStyle(e).transform, hover: e.matches(':hover'), n: document.querySelectorAll('#hand .chip').length }; }`);
  console.log(ms, JSON.stringify(v));
}
// 試 #hand:hover .chip
await ev("() => { const st=document.createElement('style'); st.id='probe'; st.textContent='#hand:hover .chip{transform:translateY(-5px)}'; document.head.appendChild(st); }");
await wait(300);
console.log("handHover", JSON.stringify(await ev(`() => { const e=document.querySelector('#hand .chip:not(.empty)');
  return { tf: getComputedStyle(e).transform, handHover: document.getElementById('hand').matches(':hover') }; }`)));
process.exit(0);
