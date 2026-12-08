// P6 accept 快照 shim 驗證：base 存在、counts 升→prog 升、claim→done、舊檔字串 active 唔 crash
const task = await taskSpace("p6-base-" + Date.now());
const page = task.page("p1");
const ev = (s) => page.evaluate("(" + s + ")()");
const reload = async () => { await page.reload(); await page.waitForLoadState("domcontentloaded"); await page.waitForTimeout(300); };
const fresh = async () => { await ev("() => { localStorage.removeItem('rm45save'); localStorage.removeItem('rm45log'); }"); await reload(); };
const q = () => ev("() => { var s=__t.load(), p=s.progress.quests; return {active:p.active.slice(), done:p.done.slice(), bases:p.bases, wins:s.progress.counts.wins}; }");
const row = (title) => ev("() => { var r=[].slice.call(document.querySelectorAll('#sh-quests .sh-row')).filter(function(x){return x.querySelector('.sh-nm').textContent==='" + title + "';})[0]; if(!r) return null; var b=r.querySelector('button'); return {prog:r.querySelector('.sh-prog').textContent, btn:b?b.textContent.trim():'', dis:b?!!b.disabled:null}; }");
const results = [];
const ok = (n, c, x) => results.push({ n, ok: !!c, x: JSON.stringify(x) });

await page.goto("http://localhost:8000/");
await page.waitForLoadState("domcontentloaded");
await page.waitForTimeout(300);

// A：開局 q1 自動接 → 有 base
await fresh();
const a = await q();
ok("A_q1自動接有base", a.active.indexOf("q1") >= 0 && !!a.bases && !!a.bases.q1, a);

// B：未接 q2，wins=3 → 顯示 0/3；接取 → base.wins=3、0/3、領獎 disabled
await ev("() => __t.grantWins(3)");
await ev("() => __t.openShop()");
await page.waitForTimeout(120);
const b0 = await row("三勝");
const acc = await ev("() => __t.accept('q2')");
const b1 = await q();
const b1r = await row("三勝");
ok("B_接取快照", b0.prog.trim() === "0 / 3" && acc === true && b1.bases.q2.wins === 3 && b1r.prog.trim() === "0 / 3" && b1r.dis === true, { b0, acc, b1, b1r });

// C：接後 counts 再升 → prog 跟升；到 3 可領；claim 後 done
await ev("() => { __t.grantWins(1); __t.closeShop(); __t.openShop(); }");
await page.waitForTimeout(100);
const c1 = await row("三勝");
await ev("() => { __t.grantWins(2); __t.closeShop(); __t.openShop(); }");
await page.waitForTimeout(100);
const c2 = await row("三勝");
const cl = await ev("() => __t.claim('q2')");
const c3 = await q();
const c3r = await row("三勝");
ok("C_升進度至領獎", c1.prog.trim() === "1 / 3" && c1.dis === true && c2.prog.trim() === "3 / 3" && c2.dis === false && cl === true && c3.done.indexOf("q2") >= 0 && c3.active.indexOf("q2") < 0 && c3r.prog === "已領取", { c1, c2, cl, active: c3.active, done: c3.done, c3r });

// D：舊存檔 active 字串、冇 bases → 唔 crash，照 counts 起
await ev("() => { var s=__t.load(); s.progress.quests={active:['q1'],done:[]}; delete s.progress.quests.bases; s.progress.counts.wins=2; __t.save(s); }");
await reload();
let crash = ""; try {
  await ev("() => __t.openShop()"); await page.waitForTimeout(100);
} catch (e) { crash = String(e).slice(0, 120); }
const dq = await q();
const drow = await row("首勝");
ok("D_舊檔無base唔crash", !crash && dq.active.indexOf("q1") >= 0 && !!drow, { crash, dq, drow });

const pass = results.filter(r => r.ok).length;
console.error(JSON.stringify({ pass, total: results.length, results }, null, 1));
await task.finish({ keep: [] });
