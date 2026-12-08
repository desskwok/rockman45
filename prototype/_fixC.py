# -*- coding: utf-8 -*-
import io

P = r"C:\Users\kwoky\Temp\rockman45\prototype\index.html"
raw = open(P, "rb").read()
assert raw[:3] == b"\xef\xbb\xbf", "no BOM"
text = raw.decode("utf-8-sig").replace("\r\n", "\n")

def rep(old, new, label):
    global text
    n = text.count(old)
    assert n == 1, f"{label}: expected 1 match, got {n}"
    text = text.replace(old, new)
    print("OK", label)

# ---- Fix 1a: cache var declaration ----
rep(
"  var cells = [];\n  var lastCC = -1, lastSC = -1;",
"  var cells = [];\n  var _cellXYCache = null; // 批 C 修：格中心相對 #grid-wrap 快取（入戰/resize 建一次，避每幀 getBoundingClientRect）\n  var lastCC = -1, lastSC = -1;",
"1a cache var")

# ---- Fix 1b: replace cellXY block with cache builder + rounded/clamped lookup ----
old_xy = """  /* 批 C：cell 中心相對 #grid-wrap 嘅座標（cell rect 減 wrap rect；同批 B 白閃／粒子同一套修法）*/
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
  }"""
new_xy = """  /* 批 C 修：入戰／resize 時量一次，記低每格中心相對 #grid-wrap 嘅座標；之後純算術，唔再每幀 getBoundingClientRect */
  function buildCellXYCache() {
    var gw = $("grid-wrap"), r, c;
    _cellXYCache = null;
    if (!gw) return;
    var gRect = gw.getBoundingClientRect(), arr = [], ok = true;
    for (r = 0; r < ROWS; r++) {
      arr[r] = [];
      for (c = 0; c < COLS; c++) {
        var el = cells[r] && cells[r][c];
        if (!el) { ok = false; arr[r][c] = null; continue; }
        var cr = el.getBoundingClientRect();
        if (!cr.width) { ok = false; arr[r][c] = null; continue; }
        arr[r][c] = { x: cr.left - gRect.left + cr.width / 2, y: cr.top - gRect.top + cr.height / 2 };
      }
    }
    _cellXYCache = ok ? arr : null; // 有任何格未 render → 整份 cache 作廢，行退化公式
  }
  function cellXY(c, r) {
    // 彈幕 p.c 係浮點（如 2.37），p.r 亦可能浮點：先取整並 clamp 到合法格，免 cells[r][2.37] === undefined
    r = Math.round(r); c = Math.round(c);
    if (r < 0) r = 0; else if (r > ROWS - 1) r = ROWS - 1;
    if (c < 0) c = 0; else if (c > COLS - 1) c = COLS - 1;
    if (_cellXYCache && _cellXYCache[r] && _cellXYCache[r][c]) return _cellXYCache[r][c];
    // 退化路徑（cache 未建／格未 render／隱藏）：沿用舊公式
    var s = cellSize();
    return { x: c * s.w + s.w / 2, y: r * s.h + s.h / 2 };
  }"""
rep(old_xy, new_xy, "1b cellXY rewrite")

# ---- Fix 1c: build cache on entering battle (after render in restart) ----
rep(
"    render();\n\n    startTimers(oppDef);",
"    render();\n    buildCellXYCache(); // 批 C 修：入戰量一次格座標（此後彈幕／fx 純算術，零 rect 讀取）\n\n    startTimers(oppDef);",
"1c cache on battle enter")

# ---- Fix 1d: rebuild on resize ----
rep(
'  window.addEventListener("resize", syncTbarPad);',
'  window.addEventListener("resize", function () { syncTbarPad(); buildCellXYCache(); });',
"1d cache on resize")

# ---- Fix 2: toast box-shadow -> filter drop-shadow (clip-path 會裁走 box-shadow) ----
rep(
"    border: 1px solid rgba(0, 240, 255, .6);\n    box-shadow: 0 0 16px rgba(0, 240, 255, .25);\n    clip-path: polygon(8px 0, 100% 0, 100% calc(100% - 8px), calc(100% - 8px) 100%, 0 100%, 0 8px); }",
"    border: 1px solid rgba(0, 240, 255, .6);\n    filter: drop-shadow(0 0 7px rgba(0, 240, 255, .55)); /* 批 C 修：clip-path 會裁走 box-shadow，改 drop-shadow（clip 後仍生效）*/\n    clip-path: polygon(8px 0, 100% 0, 100% calc(100% - 8px), calc(100% - 8px) 100%, 0 100%, 0 8px); }",
"2 toast drop-shadow")

out = text.replace("\n", "\r\n")
open(P, "wb").write(b"\xef\xbb\xbf" + out.encode("utf-8"))
print("WROTE", P)
