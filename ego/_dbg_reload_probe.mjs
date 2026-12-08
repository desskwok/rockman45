// 探測：一次 Page.reload 期間到底有幾次 navigated？timeOrigin/readyState 時序？
const BASE = "http://127.0.0.1:9222";
const list = await (await fetch(BASE + "/json/list")).json();
const t = list.find((x) => x.type === "page");
const ws = new WebSocket(t.webSocketDebuggerUrl);
await new Promise((r) => (ws.onopen = r));
let id = 0; const pend = new Map();
ws.onmessage = (m) => {
  const msg = JSON.parse(m.data);
  if (msg.id && pend.has(msg.id)) { pend.get(msg.id)(msg.result); pend.delete(msg.id); return; }
  if (msg.method === "Page.frameNavigated" && !msg.params.frame.parentId) console.log("  [nav] " + msg.params.frame.url + " t=" + Date.now());
  if (msg.method === "Page.loadEventFired") console.log("  [load] t=" + Date.now());
};
const send = (method, params) => new Promise((res) => { const i = ++id; pend.set(i, res); ws.send(JSON.stringify({ id: i, method, params: params || {} })); });
const ev = async (expr) => {
  const r = await send("Runtime.evaluate", { expression: expr, returnByValue: true, awaitPromise: true });
  if (r && r.exceptionDetails) return "EXC:" + (r.exceptionDetails.exception && r.exceptionDetails.exception.description || r.exceptionDetails.text).split("\n")[0];
  return r && r.result ? r.result.value : undefined;
};
await send("Page.enable"); await send("Runtime.enable");
console.log("before reload:", await ev("({to:Math.round(performance.timeOrigin),rs:document.readyState,has:typeof __t,st:typeof __t!=='undefined'?__t.state().battle:null})"));

console.log("--- 發 Page.reload ---");
const tStart = Date.now();
await send("Page.reload", { ignoreCache: false });
for (let i = 0; i < 30; i++) {
  await new Promise((r) => setTimeout(r, 50));
  const v = await ev("({to:Math.round(performance.timeOrigin),rs:document.readyState,has:typeof __t,st:(typeof __t!=='undefined'?__t.state().battle:null),home:(typeof __t!=='undefined'?__t.homeOpen():null)})");
  console.log("  +" + (Date.now() - tStart) + "ms", JSON.stringify(v));
}
console.log("--- 之後 __t.startBattle() ---");
console.log("  startBattle ->", JSON.stringify(await ev("({ok:__t.startBattle(),st:__t.state().battle,home:__t.homeOpen()})")));
await new Promise((r) => setTimeout(r, 400));
console.log("  +400ms", JSON.stringify(await ev("({to:Math.round(performance.timeOrigin),rs:document.readyState,st:__t.state().battle,home:__t.homeOpen()})")));
ws.close();
