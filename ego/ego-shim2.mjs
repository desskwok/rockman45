// ego-shim.mjs —— 用 CDP 直連真 Chromium，提供 taskSpace/page 最小 API
// 只為喺 ego lite CLI 連唔到 bootstrap 時，原封不動跑 round-06/07/08/09.mjs
const CDP_PORT = process.env.EGO_CDP_PORT || 9222;
const BASE = `http://127.0.0.1:${CDP_PORT}`;

async function newTarget() {
  const r = await fetch(`${BASE}/json/new?about:blank`, { method: "PUT" });
  if (!r.ok) throw new Error("json/new failed " + r.status);
  return r.json();
}

class Session {
  constructor(ws) { this.ws = ws; this.id = 0; this.pending = new Map(); this.closed = false; }
  static async connect(wsUrl) {
    const ws = new WebSocket(wsUrl);
    await new Promise((res, rej) => { ws.onopen = res; ws.onerror = (e) => rej(new Error("ws error")); });
    const s = new Session(ws);
    ws.onmessage = (m) => {
      let msg; try { msg = JSON.parse(m.data); } catch (e) { return; }
      if (msg.id && s.pending.has(msg.id)) {
        const { res, rej } = s.pending.get(msg.id); s.pending.delete(msg.id);
        if (msg.error) rej(new Error(msg.error.message || JSON.stringify(msg.error))); else res(msg.result);
      }
    };
    return s;
  }
  send(method, params) {
    const id = ++this.id;
    return new Promise((res, rej) => {
      this.pending.set(id, { res, rej });
      this.ws.send(JSON.stringify({ id, method, params: params || {} }));
    });
  }
}

class Page {
  constructor(sess, label) { this.sess = sess; this.label = label; this._closed = false; }
  async cdp(method, params) { return this.sess.send(method, params || {}); }
  async evaluate(expr) {
    if (typeof expr === "function") expr = `(${expr.toString()})()`;
    const r = await this.sess.send("Runtime.evaluate", {
      expression: expr, returnByValue: true, awaitPromise: true, userGesture: true
    });
    if (r.exceptionDetails) {
      const d = r.exceptionDetails;
      throw new Error("evaluate exception: " + (d.exception && d.exception.description || d.text));
    }
    return r.result ? r.result.value : undefined;
  }
  async title() { return this.evaluate("document.title"); }
  async goto(url) {
    const l = this.sess.send("Page.loadEventFired").catch(() => {});
    await this.sess.send("Page.navigate", { url });
    await Promise.race([l, new Promise((r) => setTimeout(r, 8000))]);
    await this.waitForLoadState("domcontentloaded");
  }
  async reload() {
    await this.sess.send("Page.reload", { ignoreCache: false });
    await new Promise((r) => setTimeout(r, 250));
    await this.waitForLoadState("domcontentloaded");
  }
  async waitForLoadState(state) {
    const want = state === "complete" ? "complete" : "interactive";
    for (let i = 0; i < 160; i++) {
      try {
        const rs = await this.evaluate("document.readyState");
        if (rs === "complete" || (want === "interactive" && rs !== "loading")) return;
      } catch (e) {}
      await new Promise((r) => setTimeout(r, 100));
    }
  }
  async waitForTimeout(ms) { await new Promise((r) => setTimeout(r, ms)); }
}

const _pages = new Map();
let _target = null;

globalThis.taskSpace = async function (name) {
  if (!_target) {
    // 重用現有 about:blank target；冇就開新
    const list = await (await fetch(`${BASE}/json/list`)).json();
    let t = list.find((x) => x.type === "page");
    if (!t) t = await newTarget();
    _target = t;
    const sess = await Session.connect(t.webSocketDebuggerUrl);
    sess.send("Page.enable").catch(() => {});
    sess.send("Runtime.enable").catch(() => {});
    sess.send("Emulation.setDeviceMetricsOverride", { width: 1200, height: 900, deviceScaleFactor: 1, mobile: false }).catch(() => {});
    globalThis.__egoSession = sess;
    globalThis.__egoTarget = t;
  }
  const task = {
    spaceId: "shim-" + name,
    name: name,
    page: (label) => {
      const lb = label || "p1";
      if (!_pages.has(lb)) _pages.set(lb, new Page(globalThis.__egoSession, lb));
      return _pages.get(lb);
    },
    finish: async () => ({ ok: true })
  };
  return task;
};
