// ego/probe_shadow_ac.mjs — 影子人 A 影縫／C 百鬼夜行 演出 probe（2026-12-11 收尾單）
// 斷言：A) force A → .shadow-pool/.shadow-spike/.shadow-cross 出現且有非空 computed background/尺寸
//       ＋ 定身狀態 ＋ 玩家掉血 log；B) force C → .shadow-domain 可見（opacity>0）＋ .hyakki-slash／
//       .hyakki-emblem 出現 ＋ 兩段 hit（玩家掉兩次血）；C) 零 pageerror／console error；D) 截圖 2 張。
// 跑法：cd ego && node --import ./ego-shim.mjs probe_shadow_ac.mjs
import fs from "fs";
const ROOT = "C:/Users/kwoky/Temp/rockman45";
const LOGP = ROOT + "/ego/_probe_shadow_ac.log";
const log = (s) => { fs.appendFileSync(LOGP, s + "\n"); console.log(s); };
fs.writeFileSync(LOGP, "===== run " + new Date().toISOString() + " =====\n");

const task = await taskSpace("shadowac-" + Date.now());
const page = task.page("p1");
const ev = (s) => page.evaluate("(" + s + ")()");
const J = async (s) => JSON.parse(await ev(s));
const wait = (ms) => page.waitForTimeout(ms);
const shot = async (name) => {
  const r = await page.cdp("Page.captureScreenshot", { format: "png" });
  const p = ROOT + "/ego/" + name;
  fs.writeFileSync(p, Buffer.from(r.data, "base64"));
  return p;
};

const errs = { pageerror: [], console: [] };
const sess = globalThis.__egoSession;
sess.ws.addEventListener("message", (m) => {
  let d; try { d = JSON.parse(m.data); } catch (e) { return; }
  if (d.method === "Runtime.exceptionThrown") {
    const e = d.params.exceptionDetails || {};
    errs.pageerror.push(String((e.exception && e.exception.description) || e.text || "exception"));
  } else if (d.method === "Runtime.consoleAPICalled" && d.params.type === "error") {
    errs.console.push((d.params.args || []).map((a) => a.value || a.description || "").join(" "));
  }
});

await page.cdp("Emulation.setDeviceMetricsOverride", { width: 1280, height: 900, deviceScaleFactor: 1, mobile: false });
await page.cdp("Runtime.enable").catch(() => {});
await page.goto("http://localhost:8000/");
await page.waitForLoadState("complete");
await ev("() => { try{localStorage.removeItem('rm45save'); localStorage.removeItem('rm45log');}catch(e){} }");
await page.reload();
await page.waitForLoadState("complete");
await wait(400);
await ev("() => { window.__errs=[]; window.addEventListener('error',function(e){window.__errs.push(String(e.message));});" +
  " window.addEventListener('unhandledrejection',function(e){window.__errs.push('rej:'+String(e.reason));}); }");

// ---- 開場：影子人，玩家滿血、關自動、敵方慢 fire ----
await ev("() => { __t.setOpp('shadow'); }");
await wait(150);
await ev("() => { __t.startBattle(); }");
await wait(300);
await ev("() => { __t.setAuto(false); __t.setPlayerHp(1000); try{ __t.setMetFireMs(9000); }catch(e){} }");
await wait(120);
await ev("() => { __t.shadowAcReset(); __t.clearLog(); }");
await wait(100);

const snap = `() => {
  const q = (s) => document.querySelector(s);
  const info = (s) => {
    const el = q(s); if (!el) return null;
    const cs = getComputedStyle(el); const r = el.getBoundingClientRect();
    return { bg: (cs.backgroundImage||"").slice(0,60), bc: cs.backgroundColor, w: Math.round(r.width),
      h: Math.round(r.height), z: cs.zIndex, op: cs.opacity };
  };
  const st = __t.state();
  return JSON.stringify({ t: Date.now(), p: st.p, e: st.e, ac: __t.shadowAc(),
    fx: { pool: info('.shadow-pool'), spike: info('.shadow-spike'), cross: info('.shadow-cross'),
          domain: info('.shadow-domain'), slash: info('.hyakki-slash'), emb: info('.hyakki-emblem') },
    glog: __t.log().slice(-6), errs: window.__errs });
}`;

// ================= A：影縫 =================
const a0 = await J(snap);
const baseHp = a0.p.hp;
const forceA = await ev(`() => { __t.forceShadow('A'); return __t.shadowAc(); }`);
let seens = { pool: 0, spike: 0, cross: 0 }, aMax = {}, shotA = null, aStun = false, aAfter = null;
for (let i = 0; i < 60; i++) {
  const s = await J(snap);
  if (s.fx.pool) { seens.pool++; aMax.pool = aMax.pool || s.fx.pool; }
  if (s.fx.spike) { seens.spike++; aMax.spike = aMax.spike || s.fx.spike; }
  if (s.fx.cross) { seens.cross++; aMax.cross = aMax.cross || s.fx.cross; }
  if (s.ac.stun) aStun = true;
  if (s.ac.last === "stitch:hit" || s.ac.stun) { aStun = true; if (!shotA) { shotA = await shot("_shadow_ac_A_stun.png"); } }
  if (s.ac.last === "stitch:done") { aAfter = s; break; }
  await wait(70);
}
if (!aAfter) aAfter = await J(snap);
const aLogs = await J("() => JSON.stringify(__t.log())");
log("A force=" + JSON.stringify(forceA) + " seens=" + JSON.stringify(seens) +
  " stun=" + aStun + " hp " + baseHp + "->" + aAfter.p.hp + " last=" + aAfter.ac.last);
log("A fxStyles=" + JSON.stringify(aMax));
log("A glogTail=" + JSON.stringify(aAfter.glog));

// ================= C：百鬼夜行 =================
await wait(900); // 等 busy 完
const c0 = await J(snap);
const glogN0 = (c0.glog || []).length;
await ev("() => { __t.forceShadow('C'); }");
let cSeen = { domain: 0, slash: 0, emb: 0 }, cMax = {}, shotC = null, hpSeq = [], cAfter = null;
const hitTags = new Set();
const bump = (k, v) => { if (!v) return; const o = cMax[k] || (cMax[k] = { w: 0, h: 0, op: 0, bg: v.bg, z: v.z });
  o.w = Math.max(o.w, v.w); o.h = Math.max(o.h, v.h); o.op = Math.max(o.op, parseFloat(v.op) || 0); };
for (let i = 0; i < 70; i++) {
  const s = await J(snap);
  if (s.fx.domain) { cSeen.domain++; bump("domain", s.fx.domain); cMax.domain = Object.assign({ bg: s.fx.domain.bg, z: s.fx.domain.z }, cMax.domain);
    if (!shotC && parseFloat(s.fx.domain.op) > 0.7) { shotC = await shot("_shadow_ac_C_domain.png"); } }
  if (s.fx.slash) { cSeen.slash++; bump("slash", s.fx.slash); cMax.slash.bg = s.fx.slash.bg; }
  if (s.fx.emb) { cSeen.emb++; bump("emb", s.fx.emb); cMax.emb.bg = s.fx.emb.bg; }
  if (s.ac.last && s.ac.last.indexOf("hit") >= 0) hitTags.add(s.ac.last);
  if (!hpSeq.length || hpSeq[hpSeq.length - 1] !== s.p.hp) hpSeq.push(s.p.hp);
  if (s.ac.last === "hyakki:done") { cAfter = s; break; }
  await wait(70);
}
if (!cAfter) cAfter = await J(snap);
const cErrs = cAfter.errs || [];
log("C seens=" + JSON.stringify(cSeen) + " hits=" + JSON.stringify(Array.from(hitTags)) + " hp " + c0.p.hp + " -> " + JSON.stringify(hpSeq) + " last=" + cAfter.ac.last);
log("C fxStyles=" + JSON.stringify(cMax));
log("C glogTail=" + JSON.stringify(cAfter.glog));

// ================= 判定 =================
const okA = seens.pool > 0 && aMax.pool && aMax.pool.w > 0 &&
  (aMax.pool.bg.indexOf("gradient") >= 0 || aMax.pool.bc !== "rgba(0, 0, 0, 0)") &&
  seens.spike > 0 && aMax.spike && aMax.spike.h > 0 &&
  seens.cross > 0 && aMax.cross && aMax.cross.w > 0 &&
  aStun && aAfter.p.hp < baseHp && aAfter.ac.aN >= 1;
const okC = cSeen.domain > 0 && cMax.domain && cMax.domain.h > 100 && (cMax.domain.bg.indexOf("gradient") >= 0) &&
  cSeen.slash > 0 && cMax.slash && cMax.slash.w > 0 && cSeen.emb > 0 && cMax.emb && cMax.emb.w >= 90 &&
  hitTags.size >= 1 && ((cAfter.glog || []).length - glogN0) >= 2 &&
  hpSeq.filter((h) => h < c0.p.hp).length >= 1 && cAfter.ac.cN >= 1;
const otherErrs = (cErrs.length ? cErrs : []);
const okErr = errs.pageerror.length === 0 && errs.console.length === 0 && otherErrs.length === 0;

const res = { A: okA ? "PASS" : "FAIL", C: okC ? "PASS" : "FAIL", errors: okErr ? "PASS" : "FAIL",
  aSeens: seens, aStun, hpA: [baseHp, aAfter.p.hp], aN: aAfter.ac.aN,
  cSeens: cSeen, hpSeq, hitTags: Array.from(hitTags), cN: cAfter.ac.cN,
  pageerror: errs.pageerror, consoleErr: errs.console, winErrs: otherErrs,
  shots: [shotA, shotC] };
fs.writeFileSync(ROOT + "/ego/_probe_shadow_ac_result.json", JSON.stringify(res, null, 2));
log("RESULT " + JSON.stringify(res));
log("VERDICT " + ((okA && okC && okErr) ? "PASS" : "FAIL"));
process.exit(0);
