import io, sys

P = r"C:\Users\kwoky\Temp\rockman45\prototype\index.html"
src = io.open(P, encoding="utf-8-sig", newline="").read()
orig = src
edits = []

edits.append(("flash-head",
"""    var cellEl = cells[enemy.r] && cells[enemy.r][enemy.c];
    if (!cellEl) return;
    var s = cellSize();
    if (!s || !s.w) return;""",
"""    var cellEl = cells[enemy.r] && cells[enemy.r][enemy.c];
    var gwR = $("grid-wrap");
    if (!cellEl || !gwR) return;
    var cRect = cellEl.getBoundingClientRect(), gRect = gwR.getBoundingClientRect();
    if (!cRect.width) return;"""))

edits.append(("flash-body",
"""    var w = s.w * 0.6, h = s.h * 0.6;                 // 同 .navi（60%）一致
    _flashEl.style.width = w + "px";
    _flashEl.style.height = h + "px";
    _flashEl.style.left = (enemy.c * s.w + s.w / 2 - w / 2) + "px";
    _flashEl.style.top = (enemy.r * s.h + s.h / 2 - h / 2) + "px";""",
"""    var w = cRect.width * 0.6, h = cRect.height * 0.6;  // 同 .navi（60%）一致
    _flashEl.style.width = w + "px";
    _flashEl.style.height = h + "px";
    // 相對 grid-wrap 定位：cell rect 減 wrap rect（flex 置中／震屏 translate 都一併抵銷）
    _flashEl.style.left = (cRect.left - gRect.left + cRect.width / 2 - w / 2) + "px";
    _flashEl.style.top = (cRect.top - gRect.top + cRect.height / 2 - h / 2) + "px";"""))

edits.append(("spawn-head",
"""  function spawnBreak(c, r) {
    var s = cellSize(), gw = $("grid-wrap");
    if (!gw || !s || !s.w) return;
    var cx = c * s.w + s.w / 2, cy = r * s.h + s.h / 2;  // 同 fx() 同一套 cellSize 定位來源""",
"""  function spawnBreak(c, r) {
    var gw = $("grid-wrap"), cellEl = cells[r] && cells[r][c];
    if (!gw || !cellEl) return;
    // spawn 時取一次相對座標（cell rect 減 grid-wrap rect），粒子飛行期間唔再重算
    var cRect = cellEl.getBoundingClientRect(), gRect = gw.getBoundingClientRect();
    var cx = cRect.left - gRect.left + cRect.width / 2, cy = cRect.top - gRect.top + cRect.height / 2;"""))

edits.append(("fx-stack",
"""    var _fk = c + "," + r, _fn = (window.performance && performance.now) ? performance.now() : Date.now();
    var _fs = _fxStack[_fk];
    if (_fs && _fn - _fs.t < 800) { _fs.n = Math.min(_fs.n + 1, 4); _fs.t = _fn; }
    else { _fxStack[_fk] = { t: _fn, n: 1 }; _fs = _fxStack[_fk]; }
    var _yOff = (_fs.n - 1) * 18;   // 第 2 個上移 18px、第 3 個 36px…""",
"""    var _fk = c + "," + r, _fn = (window.performance && performance.now) ? performance.now() : Date.now();
    var _isDmg = /^[+-]\\d+$/.test(text);  // 只有傷害／治療數字疊位；BARRIER!/SLOW!/麻痺! 等狀態字零偏移
    var _yOff = 0;
    if (_isDmg) {
      var _fs = _fxStack[_fk];   // 同格 800ms 窗口：逾時重置 n=1，否則 +1，上限 3（-36px 唔跨格）
      if (_fs && _fn - _fs.t <= 800) { _fs.n = Math.min(_fs.n + 1, 3); _fs.t = _fn; }
      else { _fxStack[_fk] = { t: _fn, n: 1 }; _fs = _fxStack[_fk]; }
      _yOff = (_fs.n - 1) * 18;  // 第 2 個上移 18px、第 3 個 36px
    }"""))

edits.append(("restart-brk",
"""    projs = [];
    booms.length = 0;""",
"""    projs = [];
    booms.length = 0;
    // 批 B：回收本場殘粒回 brkPool，新一場開頭零殘粒
    for (i = 0; i < brkActive.length; i++) brkRetire(brkActive[i]);
    brkActive.length = 0;
    if (brkRaf) { cancelAnimationFrame(brkRaf); brkRaf = 0; }
    brkLast = 0;"""))

CRLF = "\r\n" if "\r\n" in src else "\n"
edits = [(a, b.replace("\n", CRLF), c.replace("\n", CRLF)) for a, b, c in edits]

for name, old, new in edits:
    n = src.count(old)
    if n != 1:
        print("ABORT %s count=%d" % (name, n))
        sys.exit(1)
    src = src.replace(old, new)
    print("OK %s" % name)

io.open(P, "w", encoding="utf-8-sig", newline="").write(src)
print("WROTE %d -> %d bytes" % (len(orig), len(src)))
