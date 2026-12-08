// 證明「單一 client 都會中」嘅 race：boot 尾段(battleActive=false; showHome())會抹掉提早落嘅 startBattle
const BASE = "http://127.0.0.1:9222";
const list = await (await fetch(BASE + "/json/list")).json();
const t = list.find((x) => x.type === "page");
const ws = new WebSocket(t.webSocketDebuggerUrl);
await new Promise((r) => (ws.onopen = r));
let id = 0; const pend = new Map();
ws.onmessage = (m) => { const msg = JSON.parse(m.data); if (msg.id && pend.has(msg.id)) { pend.get(msg.id)(msg.result); pend.delete(msg.id); } };
const send = (m, p) => new Promise((res) => { const i = ++id; pend.set(i, res); ws.send(JSON.stringify({ id: i, method: m, params: p || {} })); });
const ev = async (e) => { const r = await send("Runtime.evaluate", { expression: e, returnByValue: true, awaitPromise: true }); if (r && r.exceptionDetails) return "EXC:" + String((r.exceptionDetails.exception && r.exceptionDetails.exception.description) || r.exceptionDetails.text).split("\n")[0]; return r && r.result ? r.result.value : undefined; };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
await send("Page.enable"); await send("Runtime.enable");

// 場景：Page.reload 後「即刻」（未等 boot 尾段）就 __t.startBattle()，等 1 秒再驗
console.log("A) reload 後即刻 startBattle（模擬 fresh() 早返）");
await send("Page.reload", { ignoreCache: false });
for (let i = 0; i < 60; i++) {
  const v = await ev("(typeof __t!=='undefined') ? (function(){ try { return {r:__t.startBattle(), st:__t.state().battle, home:__t.homeOpen(), rs:document.readyState}; } catch(e){ return 'EXC:'+e.message; } })() : 'no __t'");
  if (v !== "no __t" && typeof v === "object") { console.log("   第一次見 __t @+" + (i * 20) + "ms ->", JSON.stringify(v)); break; }
  await sleep(20);
}
await sleep(1000);
console.log("   +1000ms ->", JSON.stringify(await ev("({st:__t.state().battle, home:__t.homeOpen(), errs:window.__errs||0})")));
await sleep(800);
console.log("   +1800ms ->", JSON.stringify(await ev("({st:__t.state().battle, home:__t.homeOpen()})")));
ws.close();
