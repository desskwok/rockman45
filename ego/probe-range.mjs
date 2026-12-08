// 射程 v3：玩家 setPos 去敵行（r=2），敵 c=5 最尾格，發炮睇中唔中
const task = await taskSpace("range-probe4");
const page = task.page("p1");
const ev = s => page.evaluate("(" + s + ")()");
await page.goto("http://localhost:8000/");
await new Promise(r => setTimeout(r, 800));
const R = {};

// 等敵去最尾格+玩家同敵行：直接 setPos 玩家 r=2（敵行），c=0
R.set = await ev(() => { window.__t.setPos(0, 2); return JSON.stringify(window.__t.state()); });
// 快速重設敵位置冇鉤——用 state 睇敵 c；如果敵唔喺 c=5 就等/重試最多 6 次
for (let i = 0; i < 6; i++) {
  const s = await ev(() => JSON.parse(JSON.stringify(window.__t.state())));
  if (s.e.c === 5 && s.e.r === 2 && s.p.r === 2) { R.locked = "try" + i; break; }
  R["try" + i] = `e:c${s.e.c},r${s.e.r} p:r${s.p.r}`;
  await ev((c, r) => { window.__t.setPos(c, r); }, 0, 2);
  await new Promise(r => setTimeout(r, 700));
}
R.before = await ev(() => JSON.stringify(window.__t.state()));
// 發炮
R.click = await ev(() => { const b = [...document.querySelectorAll("#touchbar button")].find(x => x.textContent.includes("Buster")); if (!b) return "NO"; b.click(); return "OK"; });
// 等彈飛（0→4.35格 @5.5/s ≈ 0.8s；等 2s 足夠）
await new Promise(r => setTimeout(r, 2000));
R.after = await ev(() => JSON.stringify(window.__t.state()));
R.log = await ev(() => JSON.stringify(window.__t.log().slice(-4)));
console.log(JSON.stringify(R, null, 1));
await task.finish({ keep: [] });
