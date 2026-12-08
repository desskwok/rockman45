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
    await this.waitForLoadState("complete"); // FLAKY-FIX：等 window.load（＝script 全部執行完），唔係淨係 DOM parse 完
  }
  async reload() {
    // FLAKY-FIX：舊做法 = 固定 sleep 250ms + 等 domcontentloaded，CPU 忙時會喺「舊頁/載入中」就返
    // → test 隨即 evaluate __t.startBattle() 撞 "not defined" / getElementById null → 偶發 fail。
    // 改：喺舊頁落一個 nonce 標記，等標記消失（＝新頁已 commit）→ 再等 readyState=complete（script 執行完）。
    const nonce = "n" + Date.now() + "_" + Math.random().toString(36).slice(2);
    // 挑刺#2 修正：nonce 寫入必須驗證成功，否則「讀到 undefined ≠ nonce」會誤判 commit
    const wrote = await this.evaluate("window.__navNonce = " + JSON.stringify(nonce) + "; window.__navNonce").catch(() => null);
    if (wrote !== nonce) throw new Error("reload: nonce 寫入舊頁失敗（前一導航未穩）— " + String(wrote));
    try {
      await this.sess.send("Page.reload", { ignoreCache: false });
    } catch (e) {
      throw new Error("reload: Page.reload 發送失敗 — " + String(e));
    }
    let committed = false;
    for (let i = 0; i < 200; i++) {
      try {
        const r = await this.evaluate("window.__navNonce");
        if (r !== nonce) { committed = true; break; } // 標記唔見咗 / 變咗 = 新頁已 commit
      } catch (e) { /* 舊頁卸載中/暫時性錯誤 → 下一個 tick 再試 */ }
      await new Promise((r) => setTimeout(r, 15));
    }
    if (!committed) throw new Error("reload: 3 秒內新頁未 commit（nonce 冇消失）— 可能被 beforeunload 攔截或導航失敗");
    await this.waitForLoadState("complete");
    await new Promise((r) => setTimeout(r, 120));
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
