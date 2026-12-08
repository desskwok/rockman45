// 臨時功能驗 chk-btn.mjs：主頁出戰鈕 4 條（骨架同 round-10 一致）
// P7c 改版：出戰鈕文字改為 SVG icon＋span（同步 innerHTML），
//  ---- 原因：批1 用 inline SVG sprite 取代 emoji，syncHomeBattleBtn 改寫 innerHTML。
//  ---- 故四條斷言由「全等 ⚔ 出戰」改為「endsWith(出戰/返回比賽) 且 querySelector('svg') 存在」，
//  ---- 兩態共用同一 helper，仍能分辨出戰 vs 返回比賽態。
const task = await taskSpace("chk-btn-" + Date.now());
const page = task.page("p1");
const R = {};
const ok = (n, c, extra) => { R[n] = { ok: !!c, extra: extra === undefined ? "" : extra }; };
const ev = (s) => page.evaluate("(" + s + ")()");
const wait = (ms) => page.waitForTimeout(ms);
const boot = async (setup) => {
  await page.goto("http://localhost:8000/");
  await page.waitForLoadState("domcontentloaded");
  await ev("() => { localStorage.removeItem('rm45save'); }");
  await page.reload();
  await page.waitForLoadState("domcontentloaded");
  await wait(250);
  if (setup) await ev(setup);
};
// 回傳 {txt, svg}；txt 為 span 文字（出戰／返回比賽）
const btnState = "() => { var b = document.getElementById('hv-battle'); return { txt: (b.textContent || '').trim(), svg: !!b.querySelector('svg') }; }";
const isOut = (s) => s.txt.endsWith("出戰") && s.svg;      // 出戰態
const isBack = (s) => s.txt.endsWith("返回比賽") && s.svg; // 返回比賽態

// 1. boot 後鈕 = 出戰態（文字 endsWith 出戰＋有 svg）
await boot();
const s0 = await ev(btnState);
ok("1_boot_text", isOut(s0), JSON.stringify(s0));

// 2. joinTournament('bronze') + close（經 tvHomeBtn 返主頁）→ 返回比賽態；點鈕 → tournamentview open
await ev("() => __t.joinTournament('bronze')");
await ev("() => __t.openTournament()");
await wait(120);
await ev("() => { var b = document.getElementById('tv-home'); if (b) b.click(); }");
await wait(120);
const s2 = await ev(btnState);
const r2 = await ev("() => { document.getElementById('hv-battle').click(); return __t.state && document.getElementById('tournamentview').classList.contains('open'); }");
ok("2_join_text_open", isBack(s2) && r2 === true, JSON.stringify({ txt: s2.txt, svg: s2.svg, open: r2 }));

// 3. abandonTournament 後（返主頁）→ 出戰態
await ev("() => { __t.closeTournament(); __t.abandonTournament(); }");
await ev("() => { var b = document.getElementById('tv-home'); if (b) b.click(); }");
await wait(120);
const s3 = await ev(btnState);
ok("3_abandon_text", isOut(s3), JSON.stringify(s3));

// 4. setTourneyIdx 到 route.length 後 → 出戰態（G10 防軟鎖）
await ev("() => __t.joinTournament('bronze')");
const r4a = await ev("() => { var t = __t.tourney(); return __t.setTourneyIdx(t.active.route.length); }");
await ev("() => { __t.openTournament(); var b = document.getElementById('tv-home'); if (b) b.click(); }");
await wait(150);
const s4 = await ev(btnState);
ok("4_g10_text", r4a === true && isOut(s4), JSON.stringify({ set: r4a, txt: s4.txt, svg: s4.svg }));

const pass = Object.keys(R).filter((k) => R[k].ok).length;
const total = Object.keys(R).length;
console.log(JSON.stringify({ pass: pass, total: total, R: R }, null, 1));
process.exit(pass === total ? 0 : 1); // F3：fail 要 exit 1
