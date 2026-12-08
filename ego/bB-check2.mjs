// 批 B 實測 v2：chip hover（先 scrollIntoView）、fx 同格疊字（經 __t 兩次 killEnemy）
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
await ev("() => __t.startBattle()");
await wait(350);

// chip hover：先捲入視窗，再真 mouseMoved
const rectOf = (sel) => ev(`() => { const e=document.querySelector('${sel}'); if(!e) return null;
  e.scrollIntoView({block:'center'}); const r=e.getBoundingClientRect();
  return {x:r.left+r.width/2, y:r.top+r.height/2, w:r.width, h:r.height}; }`);
const p = await rectOf("#hand .chip:not(.empty)");
await wait(120);
const p2 = await rectOf("#hand .chip:not(.empty)");
await page.cdp("Input.dispatchMouseEvent", { type: "mouseMoved", x: Math.round(p2.x), y: Math.round(p2.y), buttons: 0 });
await wait(300);
const mChip = await ev("() => getComputedStyle(document.querySelector('#hand .chip:not(.empty)')).transform");
ok("5_hand_chip_hover_minus5", /matrix\(1, 0, 0, 1, 0, -5\)/.test(mChip), JSON.stringify({ m: mChip, p: p2 }));

// fx 同格疊字：兩次 killEnemy（同一敵格、800ms 內）→ top 差 18px
const fxo = await ev(`() => {
  const lastTop = () => { const a=[...document.querySelectorAll('#grid-wrap .fx')]; return a.length? a[a.length-1].style.top : null; };
  __t.startBattle(); __t.killEnemy();
  const t1 = lastTop(), c1 = __t.state().e;
  __t.startBattle(); __t.killEnemy();
  const t2 = lastTop(), c2 = __t.state().e;
  return { t1: t1, t2: t2, c1: c1, c2: c2, sameCell: !!(c1&&c2&&c1.c===c2.c&&c1.r===c2.r),
           delta: (t1&&t2) ? parseFloat(t1)-parseFloat(t2) : null };
}`);
ok("9_fx_same_cell_offset_18", !!(fxo && fxo.sameCell && fxo.delta === 18), JSON.stringify(fxo));

const pass = Object.values(R).filter(v => v.ok).length;
console.log(JSON.stringify({ pass, total: Object.keys(R).length, R }, null, 1));
process.exit(0);
