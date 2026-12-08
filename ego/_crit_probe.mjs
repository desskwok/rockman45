// cdpprobe.mjs — load page and report console/runtime errors
const PORT = process.env.EGO_CDP_PORT || 9222;
const BASE = `http://127.0.0.1:${PORT}`;
const list = await (await fetch(`${BASE}/json/list`)).json();
let t = list.find(x => x.type === "page" && x.url.startsWith("http://localhost:8000"));
if (!t) { const r = await fetch(`${BASE}/json/new?about:blank`, { method: "PUT" }); t = await r.json(); }
const ws = new WebSocket(t.webSocketDebuggerUrl);
let id = 0; const pend = new Map(); const errs = []; const cons = [];
ws.onmessage = (m) => {
  const msg = JSON.parse(m.data);
  if (msg.id && pend.has(msg.id)) { const p = pend.get(msg.id); pend.delete(msg.id); msg.error ? p.rej(new Error(JSON.stringify(msg.error))) : p.res(msg.result); return; }
  if (msg.method === "Runtime.exceptionThrown") errs.push((msg.params.exceptionDetails.exception && msg.params.exceptionDetails.exception.description) || msg.params.exceptionDetails.text);
  if (msg.method === "Runtime.consoleAPICalled") cons.push(msg.params.args.map(a => a.value || a.description || "").join(" "));
};
const send = (method, params = {}) => new Promise((res, rej) => { const i = ++id; pend.set(i, { res, rej }); ws.send(JSON.stringify({ id: i, method, params })); });
await new Promise((r, j) => { ws.onopen = r; ws.onerror = j; });
await send("Runtime.enable"); await send("Page.enable");
await send("Page.navigate", { url: "about:blank" });
await new Promise(r => setTimeout(r, 4000));
const ev = async (expr) => { const r = await send("Runtime.evaluate", { expression: expr, returnByValue: true, awaitPromise: true }); return r.exceptionDetails ? "EXC: " + (r.exceptionDetails.exception && r.exceptionDetails.exception.description) : JSON.stringify(r.result.value); };
console.log("typeof __t =", await ev("typeof __t"));
console.log("title =", await ev("document.title"));
console.log("scriptErr count =", await ev("(window.__errCount||0)"));
console.log("errors:", JSON.stringify(errs.slice(0, 5), null, 1));
console.log("console:", JSON.stringify(cons.slice(0, 8), null, 1));
console.log("state:", await ev("(function(){try{return JSON.stringify(__t.state()).slice(0,200)}catch(e){return String(e)}})()"));
ws.close(); process.exit(0);
