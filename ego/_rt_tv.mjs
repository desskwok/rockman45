const task = await taskSpace("tv-" + Date.now());
const page = task.page("p1");
const ev = (s) => page.evaluate("(" + s + ")()");
const wait = (ms) => page.waitForTimeout(ms);
const R = [];
const ok = (n, c, x) => R.push({ n, p: !!c, x });
const S = async () => JSON.parse(await ev("() => localStorage.getItem('rm45save') || '{}'"));

await page.cdp("Emulation.setDeviceMetricsOverride", { width: 390, height: 780, deviceScaleFactor: 1, mobile: true });
await page.goto("http://localhost:8000/");
await page.waitForLoadState("domcontentloaded"); await wait(300);
await ev("() => localStorage.removeItem('rm45save')");
await page.reload(); await wait(600);

const j = await ev("() => ({ j: __t.joinTournament('bronze'), l: __t.launchTournament(), b: __t.state().battle, act: !!__t.activeMatch() })");
ok("T1 比賽開到仗", j.j && j.l && j.b && j.act, j);

const s0 = await S();
const a0 = s0.tournament || {};
const i0 = a0.active || {};
const hist0 = JSON.stringify(i0.history || []);
const w0 = await ev("() => __t.counts().wins");

// 撤退
await ev("() => document.getElementById('tb-retreat').click()"); await wait(120);
await ev("() => document.getElementById('rt-ok').click()"); await wait(500);

const s1 = await S();
const i1 = (s1.tournament || {}).active || {};
const w1 = await ev("() => __t.counts().wins");
ok("T2 撤退後 tournament.active 保留（可再戰）", !!i1 && typeof i1 === "object", i1.level);
ok("T3 撤退唔推進 idx（當負，唔晉級）", i1.idx === i0.idx, [i0.idx, i1.idx]);
ok("T4 撤退唔記入 won", JSON.stringify(i1.won || []) === JSON.stringify(i0.won || []), [i0.won, i1.won]);
ok("T5 撤退唔寫 history（當負）", JSON.stringify(i1.history || []) === hist0, [hist0, JSON.stringify(i1.history || [])]);
ok("T6 撤退唔加勝場", w0 === w1, [w0, w1]);
ok("T7 撤退後 tourneyMatch 已清（無 dangling）", (await ev("() => !!__t.activeMatch()")) === false, true);
ok("T8 撤退後返主頁", (await ev("() => ({ b: __t.state().battle, h: __t.homeOpen() })")).h === true, true);

// 再戰贏 → idx 前進 1
const r2 = await ev("() => ({ l: __t.launchTournament(), b: __t.state().battle })");
await ev("() => __t.killEnemy()"); await wait(700);
const s2 = await S();
const i2 = (s2.tournament || {}).active || {};
ok("T9 撤退後再戰贏照晉級 idx+1", r2.l === true && i2.idx === (i0.idx || 0) + 1, [r2, i0.idx, i2.idx]);
ok("T10 贏波記入 won", (i2.won || []).length === (i0.won || []).length + 1, [(i0.won || []).length, (i2.won || []).length]);
await ev("() => document.getElementById('ov-home').click()"); await wait(300);
await ev("() => __t.abandonTournament()");

const pass = R.filter(x => x.p).length;
console.log(JSON.stringify({ pass, total: R.length, fails: R.filter(x => !x.p), all: R.map(x => (x.p ? "OK " : "NG ") + x.n) }, null, 1));
task.finish();
