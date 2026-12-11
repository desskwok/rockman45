// A 層驗證（ego-browser nodejs）：84 張存在／kind／dmg／info／name／mb、商店買卡、入 deck、出招傷害。
const task = await taskSpace("a-layer-verify-" + Date.now());
const page = task.page("p1");
const wait = (ms) => page.waitForTimeout(ms);
const ev = (s) => page.evaluate("(" + s + ")()");
const R = {};
const ok = (n, c, extra) => { R[n] = { ok: !!c, extra: extra === undefined ? "" : String(extra) }; };

await page.goto("http://localhost:8000/?v=alayer" + Date.now());
await wait(400);
await ev("() => localStorage.removeItem('rm45save')");
await page.reload();
await wait(500);

const KINDS = ["shot", "spread", "bomb", "melee", "homing", "shield", "heal", "panelgrab", "panelout", "panelcrack"];
const cd = await ev("() => __t.chipDefs()");
ok("count_95", cd.count === 95, "count=" + cd.count);
ok("new_84", cd.newIds.length === 84, "new=" + cd.newIds.length);

let bad = [];
for (const id of cd.newIds) {
  const d = cd.defs[id];
  if (!d) { bad.push(id + ":missing"); continue; }
  if (KINDS.indexOf(d.kind) < 0) bad.push(id + ":kind=" + d.kind);
  if (!(Number.isInteger(d.dmg) && d.dmg > 0)) bad.push(id + ":dmg=" + d.dmg);
  if (!(typeof d.name === "string" && d.name.length > 0)) bad.push(id + ":name");
  if (!(typeof d.info === "string" && d.info.length > 0)) bad.push(id + ":info");
  if (!(Number.isInteger(d.mb) && d.mb >= 1 && d.mb <= 30)) bad.push(id + ":mb=" + d.mb);
}
ok("new_fields_ok", bad.length === 0, bad.slice(0, 8).join(","));

// 剔走清單：GunDelS / SumnBlk 唔應該存在
const noSkip = cd.newIds.every((id) => !/^gundels/.test(id) && !/^sumnblk/.test(id));
ok("skip_absent", noSkip, "");

// 商店：Z 購買
await ev("() => __t.grantEco(100000, 0)");
await ev("() => __t.openShop(true)");
const shopRows = await ev("() => document.querySelectorAll('#sh-exchange [data-cbuy]').length");
ok("shop_rows_84", shopRows === 84, "rows=" + shopRows);
const before = await ev("() => __t.load().collection.owned['vulcan1'] || 0");
const price = await ev("() => __t.chipPrice('vulcan1')");
const bought = await ev("() => __t.buyCard('vulcan1')");
const after = await ev("() => __t.load().collection.owned['vulcan1'] || 0");
ok("shop_buy", bought === true && after === before + 1 && price >= 200, JSON.stringify({ bought, before, after, price }));
await ev("() => __t.closeShop()");

// 卡面 fallback 非空白
await ev("() => { __t.startBattle(); __t.addCard('vulcan1', 3); __t.setHand(['vulcan1']); }");
const bg = await ev("() => { var el = document.querySelector('#hand .chip'); return el ? el.style.backgroundImage : 'NONE'; }");
ok("card_face", /gradient/.test(bg), bg.slice(0, 80));

async function fireOne(id, cb) {
  await ev("() => { __t.startBattle(); __t.addCard('" + id + "', 5); __t.setHand(['" + id + "']); __t.setPos({r:1,c:1},{r:1,c:3}); }");
  const hp0 = await ev("() => __t.state().e.hp");
  await page.keyboard.press("1");
  await page.keyboard.press("x");
  await wait(1300);
  const hp1 = await ev("() => __t.state().e.hp");
  const st = await ev("() => __t.state()");
  return { hp0, hp1, shield: st.shield, cb };
}

const rShot = await fireOne("cornsht1");
ok("fire_shot", rShot.hp1 < rShot.hp0, JSON.stringify(rShot));
const rSpread = await fireOne("vulcan1");
ok("fire_spread", rSpread.hp1 < rSpread.hp0, JSON.stringify(rSpread));
const rBomb = await fireOne("firebrn1");
ok("fire_bomb", rBomb.hp1 < rBomb.hp0, JSON.stringify(rBomb));
const rMelee = await fireOne("firehit1");
ok("fire_melee", rMelee.hp1 < rMelee.hp0, JSON.stringify(rMelee));
const rHoming = await fireOne("aquandl1");
ok("fire_homing", rHoming.hp1 < rHoming.hp0, JSON.stringify(rHoming));
const rShield = await fireOne("rflectr1");
ok("fire_shield", rShield.shield === true, JSON.stringify(rShield));

// 入 deck：真實 save 後 deck 可含新卡
await ev("() => { var s = __t.load(); s.collection.deck = []; for (var i=0;i<36;i++) s.collection.deck.push('vulcan1'); __t.save(s); }");
const deckOk = await ev("() => { var d = __t.load().collection.deck; return d.length === 36 && d.every(function(x){return x==='vulcan1';}); }");
ok("deck_accepts_new", deckOk === true, "");

const pass = Object.keys(R).filter((k) => R[k].ok).length;
const total = Object.keys(R).length;
console.log(JSON.stringify({ pass, total, R }, null, 1));
await task.finish({ keep: "all" });
process.exit(pass === total ? 0 : 1);
