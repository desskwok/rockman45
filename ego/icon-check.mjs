// icon-check.mjs —— icon 字典逐個抽查：每個 <symbol> 幾何實測
// 判準（24x24 viewBox 用戶單位）：getBBox 非空、大細 >0、唔爆框(-0.5..24.5)、fill 有效
const task = await taskSpace("icon-" + Date.now());
const page = task.page("p1");
const ev = (s) => page.evaluate("(" + s + ")()");

await page.goto("http://localhost:8000/");
await page.waitForTimeout(600);

const res = await ev(`() => {
  const ids = [...document.querySelectorAll('svg defs symbol')].map(s => s.id);
  const out = [];
  const host = document.createElementNS('http://www.w3.org/2000/svg','svg');
  host.setAttribute('width','96'); host.setAttribute('height','96');
  host.setAttribute('viewBox','0 0 24 24');
  host.style.cssText = 'position:absolute;left:-9999px;top:0';
  document.body.appendChild(host);
  for (const id of ids) {
    host.innerHTML = '<use href="#' + id + '"/>';
    const use = host.querySelector('use');
    let bb = null, err = '';
    try { bb = use.getBBox(); } catch (e) { err = String(e.message || e); }
    const path = document.querySelector('#' + id + ' path');
    const cs = path ? getComputedStyle(path) : null;
    out.push({
      id,
      w: bb ? +bb.width.toFixed(2) : -1,
      h: bb ? +bb.height.toFixed(2) : -1,
      x: bb ? +bb.x.toFixed(2) : -1,
      y: bb ? +bb.y.toFixed(2) : -1,
      fill: cs ? cs.fill : null,
      err
    });
  }
  host.remove();
  const usage = [...document.querySelectorAll('use')].map(u => (u.getAttribute('href') || '').slice(1));
  const missing = [...new Set(usage)].filter(id => !document.getElementById(id));
  return { icons: out, missing, homeSvgUse: document.querySelectorAll('#homeview svg use').length };
}`);

const bad = res.icons.filter(i => i.err || i.w <= 0 || i.h <= 0 || i.x < -0.5 || i.y < -0.5 || i.x + i.w > 24.5 || i.y + i.h > 24.5 || !i.fill || i.fill === 'none');
console.log(JSON.stringify({
  total: res.icons.length, pass: res.icons.length - bad.length,
  bad: bad.map(b => b.id), missing: res.missing, homeSvgUse: res.homeSvgUse,
  icons: res.icons.map(i => i.id + ':' + i.w + 'x' + i.h + '@' + i.x + ',' + i.y)
}, null, 1));
