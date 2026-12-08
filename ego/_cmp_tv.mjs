const task = await taskSpace("cmp-" + Date.now());
const page = task.page("p1");
const ev = (s) => page.evaluate("(" + s + ")()");
for (const u of ["http://localhost:8000/_bak_layout.html", "http://localhost:8000/"]) {
  await page.goto(u); await page.waitForLoadState("domcontentloaded"); await page.waitForTimeout(300);
  await ev("() => __t.joinTournament('bronze')");
  await ev("() => __t.openTournament()");
  await page.waitForTimeout(200);
  const r = await ev("() => { var b = document.getElementById('tv-home'); var cs = getComputedStyle(b); return { h: b.offsetHeight, font: cs.fontSize, ff: cs.fontFamily, lh: cs.lineHeight, pad: cs.padding, minH: cs.minHeight, display: cs.display }; }");
  console.log(u, JSON.stringify(r));
}
console.log("DONE");
process.exit(0);
