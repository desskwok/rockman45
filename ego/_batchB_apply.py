import io, sys, os
p = r"C:\Users\kwoky\Temp\rockman45\prototype\index.html"
t = open(p, encoding="utf-8-sig", newline="").read()

def S(x): return x.replace("\n", "\r\n")

def rep(old, new, n=1):
    global t
    o = S(old)
    c = t.count(o)
    assert c == n, "anchor count %d != %d for %r" % (c, n, old[:70])
    t = t.replace(o, S(new))

# ---------- 6. 全站 hover / active CSS ----------
css_block = """
  /* ===== 批 B：全站 hover／active（通用選擇器；只過渡 transform／opacity，
     box-shadow 即時切換唔入 transition；批 C 新 button／.hv 元素自動涵蓋）===== */
  button, .chip, .hv-card, .hv {
    transition: transform .18s, opacity .18s;
  }
  button:hover, .chip:hover, .hv-card:hover, .hv:hover { transform: translateY(-2px); }
  .hv-card:hover { transform: translateY(-3px); }
  #hand .chip:hover { transform: translateY(-5px); }
  button:active, .chip:active, .hv:active { transform: scale(.96); }
  button[disabled]:hover, button[disabled]:active { transform: none; }

  /* ===== 批 B：受擊白閃 overlay（同 .navi 尺寸，WAAPI 驅動，0 新 keyframes）===== */
  .hit-flash { position: absolute; left: 0; top: 0; width: 0; height: 0;
    border-radius: 4px; background: #fff; opacity: 0;
    pointer-events: none; z-index: 4; }
  /* ===== 批 B：玩家受擊全屏紅暈（pointer-events:none，唔截 click；只過渡 opacity）===== */
  #hit-vignette { position: fixed; inset: 0; pointer-events: none; z-index: 8;
    opacity: 0;
    background: radial-gradient(circle at 50% 50%, rgba(255,30,60,0) 30%, rgba(255,18,48,.75) 100%); }
  /* ===== 批 B：擊破粒子（位置只寫 transform:translate3d）===== */
  .brk { position: absolute; left: 0; top: 0; width: 5px; height: 5px;
    margin: -2.5px 0 0 -2.5px; border-radius: 1px; background: var(--e);
    pointer-events: none; z-index: 6; opacity: 0; will-change: transform, opacity; }
"""

rep("\n</style>", css_block + "\n</style>")

# :active 統一 .96（原本 #homeview 特異度會蓋過通用規則）
rep("  #homeview .hv-btn:active { transform: scale(.97); }",
    "  #homeview .hv-btn:active { transform: scale(.96); }")

# ---------- 4 / 5 受擊白閃 + 紅暈 + 粒子 ----------
js_block = """
  /* ===== 批 B：受擊白閃（敵人 .navi 級白 overlay；WAAPI 120ms，0 新 keyframes）===== */
  var _flashEl = null;
  function enemyWhiteFlash() {
    if (typeof enemy === "undefined" || !enemy || !cells || !cells.length) return;
    var cellEl = cells[enemy.r] && cells[enemy.r][enemy.c];
    if (!cellEl) return;
    var s = cellSize();
    if (!s || !s.w) return;
    if (!_flashEl) {
      _flashEl = document.createElement("div");
      _flashEl.className = "hit-flash";
      $("grid-wrap").appendChild(_flashEl);
    }
    var w = s.w * 0.6, h = s.h * 0.6;                 // 同 .navi（60%）一致
    _flashEl.style.width = w + "px";
    _flashEl.style.height = h + "px";
    _flashEl.style.left = (enemy.c * s.w + s.w / 2 - w / 2) + "px";
    _flashEl.style.top = (enemy.r * s.h + s.h / 2 - h / 2) + "px";
    if (!_flashEl.animate) return;
    try {
      if (_flashEl.getAnimations) {
        var olds = _flashEl.getAnimations();
        for (var oi = 0; oi < olds.length; oi++) olds[oi].cancel();
      }
      _flashEl.animate([
        { opacity: 1, transform: "scale(1)" },
        { opacity: .6, transform: "scale(1.12)", offset: .5 },
        { opacity: 0, transform: "scale(1)" }
      ], { duration: 120, easing: "ease-out" });
    } catch (e) {}
  }

  /* ===== 批 B：玩家受擊全屏紅暈（單一節點重用，只動 opacity）===== */
  var _vigEl = null;
  function playerHitVignette() {
    if (!_vigEl) {
      _vigEl = document.createElement("div");
      _vigEl.id = "hit-vignette";
      _vigEl.setAttribute("aria-hidden", "true");
      document.body.appendChild(_vigEl);
    }
    if (!_vigEl.animate) return;
    try {
      if (_vigEl.getAnimations) {
        var ov = _vigEl.getAnimations();
        for (var vi = 0; vi < ov.length; vi++) ov[vi].cancel();
      }
      _vigEl.animate([
        { opacity: 0 },
        { opacity: .8, offset: .22 },
        { opacity: 0 }
      ], { duration: 340, easing: "ease-out" });
    } catch (e) {}
  }

  /* ===== 批 B：擊破粒子（DOM 節點池重用；同步上限 40，超限 drop 最舊；
     grav 340、life .3-.7s、位置只用 transform:translate3d）===== */
  var BRK_MAX = 40, brkActive = [], brkPool = [], brkRaf = 0, brkLast = 0;
  function brkNode() {
    var el = brkPool.pop();
    if (!el) { el = document.createElement("div"); el.className = "brk"; }
    return el;
  }
  function brkRetire(q) {
    if (q.el.parentNode) q.el.parentNode.removeChild(q.el);
    q.el.style.opacity = "0";
    if (brkPool.length < BRK_MAX) brkPool.push(q.el);
  }
  function brkStep(ts) {
    if (!brkLast) brkLast = ts;
    var dt = Math.min(0.05, (ts - brkLast) / 1000);
    brkLast = ts;
    for (var i = brkActive.length - 1; i >= 0; i--) {
      var q = brkActive[i];
      q.vy += 340 * dt;
      q.x += q.vx * dt;
      q.y += q.vy * dt;
      var k = (ts - q.t0) / q.life;
      if (k >= 1) { brkActive.splice(i, 1); brkRetire(q); continue; }
      q.el.style.transform = "translate3d(" + q.x.toFixed(1) + "px," + q.y.toFixed(1) + "px,0)";
      q.el.style.opacity = (1 - k * k).toFixed(3);
    }
    if (brkActive.length) { brkRaf = requestAnimationFrame(brkStep); }
    else { brkRaf = 0; brkLast = 0; }
  }
  function spawnBreak(c, r) {
    var s = cellSize(), gw = $("grid-wrap");
    if (!gw || !s || !s.w) return;
    var cx = c * s.w + s.w / 2, cy = r * s.h + s.h / 2;  // 同 fx() 同一套 cellSize 定位來源
    var n = 18 + Math.floor(Math.random() * 5);          // 18-22 粒
    var now = (window.performance && performance.now) ? performance.now() : Date.now();
    for (var i = 0; i < n; i++) {
      while (brkActive.length >= BRK_MAX) { brkRetire(brkActive.shift()); } // 超限 drop 最舊
      var el = brkNode();
      var ang = Math.random() * Math.PI * 2, spd = 60 + Math.random() * 190;
      var q = {
        el: el, x: cx, y: cy,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd - 120,
        life: 300 + Math.random() * 400,
        t0: now
      };
      el.style.opacity = "1";
      el.style.transform = "translate3d(" + cx.toFixed(1) + "px," + cy.toFixed(1) + "px,0)";
      gw.appendChild(el);
      brkActive.push(q);
    }
    if (!brkRaf) { brkLast = 0; brkRaf = requestAnimationFrame(brkStep); }
  }
"""

rep("""  }

  /* ===== 批 A：WebAudio 即時合成（beep／noise 兩 primitive，hit／phit／boom 三配方）===== */""",
    """  }
""" + js_block + """
  /* ===== 批 A：WebAudio 即時合成（beep／noise 兩 primitive，hit／phit／boom 三配方）===== */""")

# ---------- 7. sfx 節流 ----------
rep("""  var AC = null, sfxN = 0, _noiseBuf = null;""",
    """  var AC = null, sfxN = 0, _noiseBuf = null, _sfxLast = {};""")

rep("""  function sfx(name) {
    var a = ac(); if (!a || a.state !== "running") return; // suspended 時唔排隊
    sfxN += 1;""",
    """  function sfx(name) {
    var a = ac(); if (!a || a.state !== "running") return; // suspended 時唔排隊
    // 批 B：同名音效 40ms 最小間隔，防多彈幕同一 frame 疊音削波
    var now = (window.performance && performance.now) ? performance.now() : Date.now();
    if (_sfxLast[name] && now - _sfxLast[name] < 40) return;
    _sfxLast[name] = now;
    sfxN += 1;""")

# ---------- 8. 第四配方 shield ----------
rep("""    } else if (name === "boom") {
      sBeep({ type: "sine", f0: 170, f1: 38, dur: 0.34, vol: 0.085 });
      sNoise({ filter: "lowpass", f0: 2000, f1: 120, dur: 0.32, vol: 0.1 });
    }""",
    """    } else if (name === "boom") {
      sBeep({ type: "sine", f0: 170, f1: 38, dur: 0.34, vol: 0.085 });
      sNoise({ filter: "lowpass", f0: 2000, f1: 120, dur: 0.32, vol: 0.1 });
    } else if (name === "shield") {
      // 批 B：護盾吸收 —— 高頻短 ping（1200Hz、0.08s、低增益）
      sBeep({ type: "sine", f0: 1200, f1: 1500, dur: 0.08, vol: 0.03 });
    }""")

# ---------- 9. fx 同格疊字 y 偏移 ----------
rep("""  function fx(text, c, r, color) {
    var el = document.createElement("div");""",
    """  var _fxStack = {}; // 批 B：per-cell 上次傷害數字時間，800ms 內重複就上移防疊字
  function fx(text, c, r, color) {
    var el = document.createElement("div");""")

rep("""    var s = cellSize();
    el.style.left = (c * s.w + s.w / 2) + "px";
    el.style.top = (r * s.h + s.h / 2) + "px";
    $("grid-wrap").appendChild(el);""",
    """    var s = cellSize();
    var _fk = c + "," + r, _fn = (window.performance && performance.now) ? performance.now() : Date.now();
    var _fs = _fxStack[_fk];
    if (_fs && _fn - _fs.t < 800) { _fs.n = Math.min(_fs.n + 1, 4); _fs.t = _fn; }
    else { _fxStack[_fk] = { t: _fn, n: 1 }; _fs = _fxStack[_fk]; }
    var _yOff = (_fs.n - 1) * 18;   // 第 2 個上移 18px、第 3 個 36px…
    el.style.left = (c * s.w + s.w / 2) + "px";
    el.style.top = (r * s.h + s.h / 2 - _yOff) + "px";
    $("grid-wrap").appendChild(el);""")

# ---------- 觸發點：hurtEnemy / hurtPlayer 各自獨立，只加行 ----------
rep("""    if (enemy.hp <= 0) { sfx("boom"); kickShake(isBossFight() ? 14 : 10); }
    else { sfx("hit"); kickShake(8); }""",
    """    if (enemy.hp <= 0) { sfx("boom"); kickShake(isBossFight() ? 14 : 10); }
    else { sfx("hit"); kickShake(8); }
    enemyWhiteFlash();                                    // 批 B：敵人受擊白閃
    if (enemy.hp <= 0) spawnBreak(enemy.c, enemy.r);      // 批 B：擊破粒子""")

rep("""      fx("BARRIER!", player.c, player.r, "#6ec1ff");
      sfx("hit"); kickShake(8);""",
    """      fx("BARRIER!", player.c, player.r, "#6ec1ff");
      sfx("shield"); kickShake(8);""")

rep("""    fx("-" + dmg, player.c, player.r, "#ffda7a");
    sfx("phit"); kickShake(8);""",
    """    fx("-" + dmg, player.c, player.r, "#ffda7a");
    sfx("phit"); kickShake(8);
    playerHitVignette();                                  // 批 B：玩家受擊紅暈""")

open(p, "w", encoding="utf-8-sig", newline="").write(t)
print("written", len(t))
