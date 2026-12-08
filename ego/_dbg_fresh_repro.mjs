// 用 raw CDP 完全複製 shim 嘅 page.reload（250ms + waitForLoadState），連續 4 次，睇導航次數＋startBattle 是否被 boot 尾段抹掉
const BASE = "http://127.0.0.1:9222";
const list = await (await fetch(BASE + "/json/list")).json();
const t = list.find((x) => x.type === "page");
const ws = new WebSocket(t.webSocketDebuggerUrl);
await new Promise((r) => (ws.onopen = r));
let id = 0; const pend = new Map();
ws.onmessage = (m) => {
  const msg = JSON.parse(m.data);
  if (msg.id && pend.has(msg.id)) { pend.get(msg.id)(msg.result); pend.delete(msg.id); return; }
  if (msg.method === "Page.frameNavigated" && !msg.params.frame.parentId) console.log("   [nav] t=" + Date.now());
  if (msg.method === "Page.loadEventFired") console.log("   [load] t=" + Date.now());
};
const send = (method, params) => new Promise((res) => { const i = ++id; pend.set(i, res); ws.send(JSON.stringify({ id: i, method, params: params || {} })); });
const ev = async (expr) => {
  const r = await send("Runtime.evaluate", { expression: expr, returnByValue: true, awaitPromise: true });
  if (r && r.exceptionDetails) return "EXC:" + String((r.exceptionDetails.exception && r.exceptionDetails.exception.description) || r.exceptionDetails.text).split("\n")[0];
  return r && r.result ? r.result.value : undefined;
};
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const waitForLoadState = async (state) => {
  const want = state === "complete" ? "complete" : "interactive";
  for (let i = 0; i < 160; i++) {
    try { const rs = await ev("document.readyState"); if (rs === "complete" || (want === "interactive" && rs !== "loading")) return; } catch (e) {}
    await sleep(100);
  }
};
const reloadShim = async () => { await send("Page.reload", { ignoreCache: false }); await sleep(250); await waitForLoadState("domcontentloaded"); };
await send("Page.enable"); await send("Runtime.enable");

for (let n = 1; n <= 4; n++) {
  console.log("== fresh #" + n + " @t=" + Date.now());
  await ev("() => { try { localStorage.removeItem('rm45save'); localStorage.removeItem('rm45log'); } catch(e){} }");
  await reloadShim();
  const a = await ev("({to:Math.round(performance.timeOrigin),rs:document.readyState})");
  const sb = await ev("__t.startBattle()");
  const b = await ev("({to:Math.round(performance.timeOrigin),rs:document.readyState,st:__t.state().battle,home:__t.homeOpen()})");
  console.log("   after reload:", JSON.stringify(a), " startBattle:", sb, " => ", JSON.stringify(b));
  await sleep(400);
  const c = await ev("({to:Math.round(performance.timeOrigin),st:__t.state().battle,home:__t.homeOpen()})");
  console.log("   +400ms:", JSON.stringify(c));
}
ws.close();
