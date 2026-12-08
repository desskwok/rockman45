// ego/audit_views.mjs — READ-ONLY style audit: screenshots + computed styles per view
import fs from "node:fs";
import path from "node:path";

const OUT = "C:/Users/kwoky/Temp/rockman45/ego/audit_out";
fs.mkdirSync(OUT, { recursive: true });

const task = await taskSpace("audit-" + Date.now());
const page = task.page("p1");
const wait = (ms) => page.waitForTimeout(ms);
const ev = (expr) => page.evaluate(expr);

const STYLE_KEYS = [
  "backgroundColor", "backgroundImage", "color", "boxShadow", "clipPath",
  "fontSize", "fontFamily", "fontWeight", "letterSpacing",
  "borderTopWidth", "borderTopStyle", "borderTopColor",
  "borderTopLeftRadius", "borderTopRightRadius", "borderBottomLeftRadius", "borderBottomRightRadius",
  "paddingTop", "paddingRight", "paddingBottom", "paddingLeft", "gap", "minHeight", "opacity"
];

// JS function (string) that measures a list of selectors. Scope = document by default.
function measureExpr(sels, scopeSel) {
  const keys = JSON.stringify(STYLE_KEYS);
  const selList = JSON.stringify(sels);
  const scope = scopeSel ? JSON.stringify(scopeSel) : "null";
  return `(() => {
    const KEYS = ${keys};
    const SELS = ${selList};
    const SCOPE = ${scope};
    const root = SCOPE ? document.querySelector(SCOPE) : document;
    function fmt(v){ return v == null ? "" : String(v); }
    const out = [];
    for (const sel of SELS) {
      let el = null;
      try { el = (root||document).querySelector(sel); } catch(e) {}
      if (!el) { out.push({ sel: sel, missing: true }); continue; }
      const cs = getComputedStyle(el);
      const o = { sel: sel };
      for (const k of KEYS) o[k] = fmt(cs[k]);
      const r = el.getBoundingClientRect();
      o.rect = [Math.round(r.x), Math.round(r.y), Math.round(r.width), Math.round(r.height)];
      o.visible = (cs.display !== "none" && cs.visibility !== "hidden" && r.width > 0 && r.height > 0);
      // first-line text
      o.text = (el.textContent || "").trim().slice(0, 30);
      out.push(o);
    }
    return JSON.stringify(out);
  })()`;
}

async function measure(sels, scopeSel) {
  const raw = await ev(measureExpr(sels, scopeSel));
  try { return JSON.parse(raw); } catch (e) { return [{ error: String(e), raw: raw }]; }
}

async function shot(name) {
  const r = await page.cdp("Page.captureScreenshot", { format: "png", captureBeyondViewport: false });
  const p = path.join(OUT, name);
  fs.writeFileSync(p, Buffer.from(r.data, "base64"));
  return p;
}

async function boot() {
  await page.goto("http://localhost:8000/");
  await page.waitForLoadState("domcontentloaded");
  await wait(350);
}

const result = { screenshots: [], elements: {}, errors: [] };

// ---------- HOME ----------
await boot();
await ev("(() => { try{ __t.closeOpp&&__t.closeOpp(); }catch(e){} return true; })()");
await wait(250);
result.screenshots.push(await shot("view_home.png"));
result.elements.home = await measure([
  "#hv-battle",            // primary CTA button
  "#hv-map",               // secondary nav button
  "#hv-deck",
  "#homeview .hv-card",    // navi card
  "#homeview .hv-badge",   // badge
  "#appbar .hv-topbar",   // top bar panel (moved to fixed appbar)
], null);
result.elements.home_global = await measure([
  "#hv-battle", "#hv-map"
]);

// ---------- DECK ----------
await boot();
const deckOpen = await ev("(() => __t.openDeck(true))()");
await wait(250);
result.screenshots.push(await shot("view_deck.png"));
result.elements.deck = await measure([
  "#dv-save",              // header button
  "#dv-back",
  "#dv-home",
  "#dv-list .dv-row",      // deck row
  "#dv-list .dv-row .dv-nm",
  "#dv-list .dv-row .dv-step",
  "#dv-list .dv-row .dv-num",
], "#deckview");
result._deckOpen = deckOpen;

// ---------- SHOP ----------
await boot();
const shopOpen = await ev("(() => __t.openShop(true))()");
await wait(250);
result.screenshots.push(await shot("view_shop.png"));
result.elements.shop = await measure([
  "#sh-back",              // header button
  "#sh-home",
  "#shopview .sh-row",     // shop row
  "#shopview .sh-row .sh-nm",
  "#shopview .sh-act",     // action button ("buy")
  "#shopview .sh-h",       // section header
], "#shopview");
result._shopOpen = shopOpen;

// ---------- TOURNAMENT ----------
await boot();
const tourneyOpen = await ev("(() => __t.openTournament(true))()");
await wait(250);
result.screenshots.push(await shot("view_tournament.png"));
result.elements.tournament = await measure([
  "#tournamentview .hv-btn",        // back button (hv-btn but view-scoped)
  "#tv-body .tv-act button",        // action button (join)
  "#tv-body .tv-act button.primary",
  "#tv-body .tv-route",
], "#tournamentview");
result._tourneyOpen = tourneyOpen;

// ---------- BATTLE ----------
await boot();
const started = await ev("(() => __t.startBattle())()");
await wait(300);
try { await ev("(() => __t.setHand(['cannon','wide','bomb','recover','widesword']))()"); } catch (e) { result.errors.push("setHand: " + e); }
await wait(500);
result.screenshots.push(await shot("view_battle.png"));
result.elements.battle = await measure([
  ".hp-block",             // HP block (player)
  ".hp-bar",
  ".hp-fill",
  ".chip",                 // hand chip/card
  ".chip .nm",
  ".status",               // status panel
  ".gauge",
  ".wave-tag",             // badge (wave)
]);
result._started = started;

fs.writeFileSync(path.join(OUT, "raw_measure.json"), JSON.stringify(result, null, 2));
console.log("DONE");
console.log(JSON.stringify({
  shots: result.screenshots,
  deckOpen: result._deckOpen, shopOpen: result._shopOpen, tourneyOpen: result._tourneyOpen, started: result._started,
  errors: result.errors
}, null, 2));
process.exit(0);
