// 監聽 CDP 事件 8 秒，睇有冇「外部」導航／reload（唔做任何動作）
const BASE = "http://127.0.0.1:9222";
const list = await (await fetch(BASE + "/json/list")).json();
const t = list.find((x) => x.type === "page");
console.log("target:", t.url, t.id);
const ws = new WebSocket(t.webSocketDebuggerUrl);
await new Promise((r) => (ws.onopen = r));
let id = 0;
const send = (method, params) => ws.send(JSON.stringify({ id: ++id, method, params: params || {} }));
const T0 = Date.now();
ws.onmessage = (m) => {
  const msg = JSON.parse(m.data);
  if (msg.method && /frameNavigated|loadEventFired|executionContextCreated|executionContextDestroyed|frameStartedLoading|frameStoppedLoading/.test(msg.method)) {
    const p = msg.params || {};
    let info = "";
    if (msg.method === "Page.frameNavigated") info = " url=" + p.frame.url + (p.frame.parentId ? " (iframe)" : " (main)");
    if (msg.method === "Runtime.executionContextCreated") info = " ctx=" + p.context.id + " name=" + (p.context.auxData && p.context.auxData.isDefault ? "default" : "aux");
    if (msg.method === "Runtime.executionContextDestroyed") info = " ctx=" + p.executionContextId;
    console.log("+" + (Date.now() - T0) + "ms " + msg.method + info);
  }
};
send("Page.enable");
send("Runtime.enable");
await new Promise((r) => setTimeout(r, 8000));
console.log("done. (監聽期間假如冇任何 frameNavigated，即係冇外人 reload)");
ws.close();
