const task = await taskSpace("deckprobe-" + Date.now());
const page = task.page("d1");
const ev = (s) => page.evaluate("(" + s + ")()");
const wait = (ms) => page.waitForTimeout(ms);
await page.cdp("Emulation.setDeviceMetricsOverride", { width: 320, height: 640, deviceScaleFactor: 1, mobile: false });
await page.goto("http://localhost:8000/?v=" + Date.now());
await page.waitForLoadState("domcontentloaded");
await wait(500);
const r = await ev(`() => {
  __t.openDeck(true);
  const row = document.querySelector('#dv-list .dv-row');
  const list = document.getElementById('dv-list');
  const cs = getComputedStyle(row);
  const kids = [...row.children].map(k => { const c = getComputedStyle(k); return { cls: k.className, w: Math.round(k.getBoundingClientRect().width), h: Math.round(k.getBoundingClientRect().height), flex: c.flex, fs: c.fontSize }; });
  return { listW: list.clientWidth, listScrollW: list.scrollWidth, rowW: row.scrollWidth, rowH: row.offsetHeight,
    gap: cs.gap, pad: cs.padding, mq380: matchMedia('(max-width:380px)').matches, kids };
}`);
console.log(JSON.stringify(r));
process.exit(0);
