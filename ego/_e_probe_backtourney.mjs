// 臨時診斷：返回比賽態 click hv-battle 之後究竟發生咩事（唔改 index.html）
const task = await taskSpace("probe-backtourney-" + Date.now());
const page = task.page("p1");
const ev = (s) => page.evaluate("(" + s + ")()");
const wait = (ms) => page.waitForTimeout(ms);
await page.goto("http://localhost:8000/");
await page.waitForLoadState("domcontentloaded");
await ev("() => { localStorage.removeItem('rm45save'); }");
await page.reload();
await page.waitForLoadState("domcontentloaded");
await wait(250);
await ev("() => __t.joinTournament('bronze')");
await ev("() => __t.openTournament()");
await wait(120);
await ev("() => { var b = document.getElementById('tv-home'); if (b) b.click(); }");
await wait(120);
const before = await ev("() => ({txt: document.getElementById('hv-battle').textContent.trim(), tvOpen: document.getElementById('tournamentview').classList.contains('open'), homeHidden: getComputedStyle(document.getElementById('homeview')).display})");
await ev("() => { document.getElementById('hv-battle').click(); }");
await wait(400);
const after = await ev(`() => ({
  tvOpen: document.getElementById('tournamentview').classList.contains('open'),
  battleOpen: document.getElementById('battleview') ? getComputedStyle(document.getElementById('battleview')).display : 'noel',
  homeDisplay: getComputedStyle(document.getElementById('homeview')).display,
  txt: document.getElementById('hv-battle').textContent.trim(),
  save: (localStorage.getItem('rm45save')||'').slice(0,200)
})`);
console.log(JSON.stringify({ before, after }, null, 1));
process.exit(0);
