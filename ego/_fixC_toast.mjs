const task = await taskSpace("toast-" + Date.now());
const page = task.page("p1");
await page.goto("http://localhost:8000/");
await page.waitForTimeout(600);
const r = await page.evaluate(`(() => {
  var box = document.getElementById('toast-stack');
  if (!box) { box = document.createElement('div'); box.id='toast-stack'; document.body.appendChild(box); }
  var el = document.createElement('div'); el.className='toast'; el.textContent='測試 Toast';
  box.appendChild(el);
  var cs = getComputedStyle(el);
  return JSON.stringify({
    filter: cs.filter,
    boxShadow: cs.boxShadow,
    clipPath: cs.clipPath.slice(0,30),
    hasDrop: cs.filter.indexOf('drop-shadow') >= 0,
    boxShadowNone: cs.boxShadow === 'none'
  });
})()`);
console.log(r);
process.exit(0);
