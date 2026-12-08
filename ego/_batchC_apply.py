# -*- coding: utf-8 -*-
import io, sys

P = r"C:\Users\kwoky\Temp\rockman45\prototype\index.html"
src = io.open(P, encoding="utf-8-sig").read()  # universal newline -> 

orig = src
reps = []

def rep(old, new, tag):
    reps.append((old, new, tag))

# ---------------- CSS 1: hv-dot 閃爍改 opacity transition ----------------
rep(
"""  #homeview .hv-sys .hv-dot { width: 6px; height: 6px; border-radius: 50%; background: #00f0ff;
    filter: drop-shadow(0 0 4px #00f0ff); animation: hv-blink 1.4s steps(2) infinite; }""",
"""  /* 批 C：hv-blink keyframes 已刪，綠點改 opacity transition 閃爍（JS 每 700ms 切 .dim）*/
  #homeview .hv-sys .hv-dot { width: 6px; height: 6px; border-radius: 50%; background: #00f0ff;
    filter: drop-shadow(0 0 4px #00f0ff); opacity: 1;
    transition: opacity .55s ease-in-out; }
  #homeview .hv-sys .hv-dot.dim { opacity: .2; }""",
"hv-dot")

# ---------------- CSS 2: hv-fill::before hv-charge -> hv-pulse ----------------
rep(
"""    background: #00f0ff; transform-origin: left; animation: hv-charge 3s ease-in-out infinite; }""",
"""    background: #00f0ff; transform-origin: center; animation: hv-pulse 3s ease-in-out infinite alternate; }""",
"hv-fill")

# ---------------- CSS 3: hv-char 加 hv-float ----------------
rep(
"""    filter: drop-shadow(0 0 10px rgba(0,240,255,.35)); }""",
"""    filter: drop-shadow(0 0 10px rgba(0,240,255,.35));
    animation: hv-float 4.2s ease-in-out infinite alternate; }   /* 批 C：立繪微動（只 transform／opacity）*/""",
"hv-char")

# ---------------- CSS 4: 頂欄 border-image 5 停漸變 ----------------
rep(
"""    gap: 8px; padding: 6px 2px 10px; border-bottom: 1px solid rgba(0,240,255,.28);
    margin-bottom: 10px; }""",
"""    gap: 8px; padding: 6px 2px 10px; margin-bottom: 10px;
    /* 批 C：頂欄 5 停漸變 border-image（左右淡出，中央亮青）*/
    border: 0 solid transparent; border-bottom-width: 1px;
    border-image: linear-gradient(90deg,
      rgba(0,240,255,0) 0%, rgba(0,240,255,.85) 22%, #7df9ff 50%,
      rgba(0,240,255,.85) 78%, rgba(0,240,255,0) 100%) 1; }""",
"topbar-border")

# ---------------- CSS 5: keyframes 一換二 ----------------
rep(
"""  @keyframes hv-blink { 50% { opacity: .2; } }
  @keyframes hv-charge { from { transform: scaleX(.3); } to { transform: scaleX(1); } }""",
"""  @keyframes hv-pulse { from { opacity: .72; transform: scale(1); } to { opacity: 1; transform: scale(1.03); } }
  @keyframes hv-float { from { transform: translate(-50%, 0); } to { transform: translate(-50%, -8px); } }""",
"keyframes")

# ---------------- CSS 6: 批 C 新規則（角括號 / 光錐掃光 / grain / stagger / toast）----------------
BATCH_C_CSS = """  /* ===== 批 C：面板角括號（14×14 / 2px 青；只落無 ::before／::after 佔用嘅面板）=====
     ::before 用 4 條漸變拼 4 個角，::after 保持空閒；hv-card／dv-row／hv-scene／hv-btn.primary 已佔用，唔搶 */
  #homeview .hv-topbar, #shopview .sh-row, #oppview .ov-card { position: relative; }
  #homeview .hv-topbar::before, #shopview .sh-row::before, #oppview .ov-card::before {
    content: ""; position: absolute; inset: 0; pointer-events: none; opacity: .8;
    background-image:
      linear-gradient(#00f0ff, #00f0ff), linear-gradient(#00f0ff, #00f0ff),
      linear-gradient(#00f0ff, #00f0ff), linear-gradient(#00f0ff, #00f0ff),
      linear-gradient(#00f0ff, #00f0ff), linear-gradient(#00f0ff, #00f0ff),
      linear-gradient(#00f0ff, #00f0ff), linear-gradient(#00f0ff, #00f0ff);
    background-repeat: no-repeat;
    background-size: 14px 2px, 2px 14px, 14px 2px, 2px 14px,
                     14px 2px, 2px 14px, 14px 2px, 2px 14px;
    background-position: left top, left top, right top, right top,
                         left bottom, left bottom, right bottom, right bottom;
  }

  /* 批 C：立繪掃光帶（復用 hv-sweep，加一個 div，pointer-events:none）*/
  #homeview .hv-sheen { position: absolute; left: 0; right: 0; top: 0; height: 30%;
    pointer-events: none; z-index: 1;
    background: linear-gradient(180deg,
      rgba(150,246,255,0), rgba(150,246,255,.20), rgba(150,246,255,0));
    animation: hv-sweep 4.6s linear infinite; }

  /* 批 C：#grain 靜態材質（feTurbulence 一次性 rasterize；無動畫、無 transition；純裝飾）*/
  #grain { position: fixed; inset: 0; z-index: 290; pointer-events: none;
    opacity: .05; mix-blend-mode: overlay;
    background-image: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='140' height='140'%3E%3Cfilter id='n'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='.85' numOctaves='2' stitchTiles='stitch'/%3E%3C/filter%3E%3Crect width='100%25' height='100%25' filter='url(%23n)'/%3E%3C/svg%3E");
    background-size: 140px 140px; }

  /* 批 C：入場 stagger（初始 opacity:0 只活喺 .view.active 容器內；延遲 :nth-child 硬編）*/
  .view.active > * { opacity: 0; transform: translateY(6px);
    transition: opacity .36s cubic-bezier(.2,.8,.2,1), transform .36s cubic-bezier(.2,.8,.2,1);
    transition-delay: var(--d, 0s); }
  .view.active > *.in { opacity: 1; transform: none; }
  .view.active > *:nth-child(1) { --d: 0s; }
  .view.active > *:nth-child(2) { --d: .06s; }
  .view.active > *:nth-child(3) { --d: .12s; }
  .view.active > *:nth-child(4) { --d: .18s; }
  .view.active > *:nth-child(5) { --d: .24s; }
  .view.active > *:nth-child(6) { --d: .30s; }
  .view.active > *:nth-child(n+7) { --d: .36s; }

  /* 批 C：Toast 滑入（translateX(120%) → 0，.35s；容器 pointer-events:none）*/
  #toast-stack { position: fixed; left: 50%; bottom: 24px; transform: translateX(-50%);
    z-index: 250; display: flex; flex-direction: column; gap: 8px; align-items: center;
    pointer-events: none; }
  #toast-stack .toast { transform: translateX(120%); opacity: 0;
    transition: transform .35s cubic-bezier(.2,.8,.2,1), opacity .35s ease;
    max-width: 84vw; padding: 9px 16px; font-size: 13px; font-weight: 700;
    color: #d8f6ff; background: rgba(10, 26, 44, .96);
    border: 1px solid rgba(0, 240, 255, .6);
    box-shadow: 0 0 16px rgba(0, 240, 255, .25);
    clip-path: polygon(8px 0, 100% 0, 100% calc(100% - 8px), calc(100% - 8px) 100%, 0 100%, 0 8px); }
  #toast-stack .toast.in { transform: translateX(0); opacity: 1; }
  #toast-stack .toast.err { border-color: rgba(255, 107, 122, .75); color: #ffd7dc; }

"""
rep("</style>", BATCH_C_CSS + "</style>", "css-append")

# ---------------- HTML: grain + sheen ----------------
rep("""<div id="pt-crt" aria-hidden="true"></div>""",
    """<div id="pt-crt" aria-hidden="true"></div>
<div id="grain" aria-hidden="true"></div>""",
    "html-grain")

rep("""      <div class="hv-holo-tag" aria-hidden="true"><span>HOLO-PROJECTION</span><span>// 實體投影</span></div>""",
    """      <div class="hv-holo-tag" aria-hidden="true"><span>HOLO-PROJECTION</span><span>// 實體投影</span></div>
      <div class="hv-sheen" aria-hidden="true"></div>""",
    "html-sheen")

# ---------------- JS 1: cellXY + placeProj ----------------
rep("""  function placeProj(o) {
    var s = cellSize();
    o.el.style.left = (o.c * s.w + s.w / 2) + "px";
    o.el.style.top = (o.r * s.h + s.h / 2) + "px";
  }""",
"""  /* 批 C：cell 中心相對 #grid-wrap 嘅座標（cell rect 減 wrap rect；同批 B 白閃／粒子同一套修法）*/
  function cellXY(c, r) {
    var gw = $("grid-wrap"), cellEl = cells[r] && cells[r][c];
    if (gw && cellEl) {
      var cRect = cellEl.getBoundingClientRect(), gRect = gw.getBoundingClientRect();
      if (cRect.width) {
        return { x: cRect.left - gRect.left + cRect.width / 2,
                 y: cRect.top - gRect.top + cRect.height / 2 };
      }
    }
    // 退化路徑（格未 render／隱藏）：沿用舊公式
    var s = cellSize();
    return { x: c * s.w + s.w / 2, y: r * s.h + s.h / 2 };
  }

  function placeProj(o) {
    var q = cellXY(o.c, o.r);
    o.el.style.left = q.x + "px";
    o.el.style.top = q.y + "px";
  }""",
    "placeProj")

# ---------------- JS 2: fx 座標 ----------------
rep("""    var s = cellSize();
    var _fk = c + "," + r, _fn""",
"""    var _fk = c + "," + r, _fn""",
    "fx-drop-s")

rep("""    el.style.left = (c * s.w + s.w / 2) + "px";
    el.style.top = (r * s.h + s.h / 2 - _yOff) + "px";""",
"""    var _q = cellXY(c, r);
    el.style.left = _q.x + "px";
    el.style.top = (_q.y - _yOff) + "px";""",
    "fx-pos")

# ---------------- JS 3: staggerIn + toast + tweenNum ----------------
rep("""  // 主頁顯示：四 view 全收、主頁出（戰鬥中唔准中途返，避免誤觸中斷）
  function showHome() {""",
"""  /* ===== 批 C：展示層小工具（stagger／toast／tweenNum）===== */
  // 入場 stagger：容器加 .view.active，子女先清 .in → reflow → 再加 .in
  // 同 frame 加 class 唔會觸發 transition，所以一定要 void offsetWidth 迫一次 reflow
  function staggerIn(host) {
    if (!host) return;
    host.classList.add("view");
    host.classList.add("active");
    var kids = host.children, i;
    for (i = 0; i < kids.length; i++) kids[i].classList.remove("in");
    void host.offsetWidth;
    for (i = 0; i < kids.length; i++) kids[i].classList.add("in");
    if (host.__stgT) clearTimeout(host.__stgT);
    host.__stgT = setTimeout(function () {
      host.classList.remove("active");   // 收工後放返正常 style，唔阻 :hover
      host.__stgT = 0;
    }, 900);
  }

  // Toast：translateX(120%) → 0，.35s；同時最多疊幾條，2.2s 後自動走
  function toast(msg, err) {
    if (!msg) return;
    var box = $("toast-stack");
    if (!box) {
      box = document.createElement("div");
      box.id = "toast-stack";
      box.setAttribute("aria-live", "polite");
      document.body.appendChild(box);
    }
    var el = document.createElement("div");
    el.className = "toast" + (err ? " err" : "");
    el.textContent = msg;
    box.appendChild(el);
    void el.offsetWidth;                 // 先 reflow，令 translateX(120%) 生效
    el.classList.add("in");
    setTimeout(function () {
      el.classList.remove("in");
      setTimeout(function () { if (el.parentNode) el.parentNode.removeChild(el); }, 380);
    }, 2200);
  }

  // 數字滾動：380ms easeOutCubic（只寫 textContent，唔碰遊戲數值）
  function tweenNum(el, to, ms, fmt) {
    if (!el || typeof to !== "number" || !isFinite(to)) return;
    var f = fmt || function (v) { return String(Math.round(v)); };
    var from = parseFloat(String(el.textContent).replace(/[^\\d.-]/g, ""));
    if (!isFinite(from) || from === to) { el.textContent = f(to); return; }
    var t0 = (window.performance && performance.now) ? performance.now() : Date.now();
    var dur = ms || 380;
    if (el.__twRaf) { cancelAnimationFrame(el.__twRaf); el.__twRaf = 0; }
    function step(ts) {
      var k = Math.min(1, (ts - t0) / dur);
      var e = 1 - Math.pow(1 - k, 3);
      if (k < 1) { el.textContent = f(from + (to - from) * e); el.__twRaf = requestAnimationFrame(step); }
      else { el.__twRaf = 0; el.textContent = f(to); }
    }
    step(t0);
  }

  // 主頁顯示：四 view 全收、主頁出（戰鬥中唔准中途返，避免誤觸中斷）
  function showHome() {""",
    "helpers")

# ---------------- JS 4: stagger calls ----------------
rep("""    var hv = $("homeview"); if (hv) hv.classList.add("open");
    syncViewHomes();""",
"""    var hv = $("homeview"); if (hv) hv.classList.add("open");
    staggerIn(document.querySelector("#homeview .hv-wrap"));
    syncViewHomes();""",
    "stagger-home")

rep("""    var el = $("tournamentview"); if (el) el.classList.add("open");
    renderTournament();""",
"""    var el = $("tournamentview"); if (el) el.classList.add("open");
    renderTournament();
    staggerIn(document.querySelector("#tournamentview .hv-wrap"));""",
    "stagger-tourney")

rep("""    $("oppview").classList.add("open");
  }""",
"""    $("oppview").classList.add("open");
    staggerIn($("oppview"));
  }""",
    "stagger-opp")

rep("""    $("shopview").classList.add("open");
  }""",
"""    $("shopview").classList.add("open");
    staggerIn($("shopview"));
  }""",
    "stagger-shop")

rep("""    $("mapview").classList.add("open");
  }""",
"""    $("mapview").classList.add("open");
    staggerIn($("mapview"));
  }""",
    "stagger-map")

rep("""    $("deckview").classList.add("open");
    renderDeck();""",
"""    $("deckview").classList.add("open");
    renderDeck();
    staggerIn($("deckview"));""",
    "stagger-deck")

# ---------------- JS 5: shopMsg -> toast ----------------
rep("""    m.textContent = t || "";
    m.className = "sh-msg" + (err ? " err" : "");
  }""",
"""    m.textContent = t || "";
    m.className = "sh-msg" + (err ? " err" : "");
    if (t) toast(t, err);            // 批 C：同一句同步彈 Toast（滑入）
  }""",
    "shop-msg")

# ---------------- JS 6: tweenNum 用喺 #hv-max ＋ 三圍 badge ----------------
rep("""    if (eMax) eMax.textContent = String(maxHp);""",
"""    if (eMax) tweenNum(eMax, maxHp, 380);   // 批 C：數值滾動 380ms easeOutCubic""",
    "tween-max")

rep("""      bvs[0].textContent = "Lv" + lvHp;
      bvs[1].textContent = "Lv" + lvAtk;
      bvs[2].textContent = "Lv" + lvSpd;""",
"""      var _lf = function (v) { return "Lv" + Math.round(v); };
      tweenNum(bvs[0], lvHp, 380, _lf);
      tweenNum(bvs[1], lvAtk, 380, _lf);
      tweenNum(bvs[2], lvSpd, 380, _lf);""",
    "tween-badges")

# ---------------- JS 7: 綠點定時切 .dim ----------------
rep("""  function $(id) { return document.getElementById(id); }""",
"""  function $(id) { return document.getElementById(id); }

  // 批 C：綠點閃爍（opacity transition ＋ 定時切 .dim；主頁唔開就唔動）
  (function dotBlink() {
    var dot = document.querySelector("#homeview .hv-sys .hv-dot");
    if (!dot) return;
    setInterval(function () {
      var hv = $("homeview");
      if (!hv || !hv.classList.contains("open")) { dot.classList.remove("dim"); return; }
      dot.classList.toggle("dim");
    }, 700);
  })();""",
    "dot-blink")

for old, new, tag in reps:
    n = src.count(old)
    if n != 1:
        sys.exit("ANCHOR FAIL %s count=%d" % (tag, n))
    src = src.replace(old, new, 1)

io.open(P, "w", encoding="utf-8-sig", newline=chr(13)+chr(10)).write(src)
print("OK bytes", len(orig.encode('utf-8')), "->", len(src.encode('utf-8')))
