import io, sys, re

SRC = "C:/Users/kwoky/Temp/rockman45/prototype/src/"
def rd(p):
    with open(SRC+p, "r", encoding="utf-8", newline="") as f:
        return f.read()
def wr(p, s):
    with open(SRC+p, "w", encoding="utf-8", newline="") as f:
        f.write(s)
def rep(txt, old, new, tag):
    assert "\r\n" in txt
    old = old.replace("\n", "\r\n"); new = new.replace("\n", "\r\n")
    n = txt.count(old)
    if n != 1:
        print("FAIL[%s] count=%d" % (tag, n)); sys.exit(1)
    print("OK[%s] count=1" % tag)
    return txt.replace(old, new)

js = rd("game.js")
css = rd("style.css")

# ---------- game.js ----------
# A6: chg-ring element creation
js = rep(js,
'''    if (!$("chg-ring")) {
      var ring = document.createElement("div");
      ring.id = "chg-ring";
      $("grid-wrap").appendChild(ring);
    }
''', "", "js-A6-ring-create")

# A5: chg-ring per-frame update block
m = re.search(r'    var _ring = \$\(\"chg-ring\"\);\r\n    if \(_ring\) \{\r\n(?:.*\r\n)*?    \}\r\n(?=    fxChargeUpdate\()', js)
assert m, "A5 anchor not found"
block = m.group(0)
assert '--chg-pct' in block and 'classList.add("on")' in block and block.count("\r\n") == 10, block.count("\r\n")
js = js.replace(block, "", 1)
print("OK[js-A5-ring-update] removed 11 lines")

# A2: spawnChargeBolt whole block (comment + vars + function) up to next comment
start = '  /* 集氣炮發射：錐形大彈＋槍口對位 */\r\n'
i = js.find(start)
assert i >= 0 and js.count(start) == 1
end_anchor = '  /* 回血：腳底綠光＋+ 號＋10 粒上升粒子 */\r\n'
j = js.find(end_anchor, i)
assert j > i
frag = js[i:j]
assert frag.count("spawnChargeBolt") == 1 and "BOLT_MAX" in frag and "fxp-bolt" in frag and frag.rstrip().endswith("}")
print("OK[js-A2-bolt-func] %d chars, %d lines" % (len(frag), frag.count("\r\n")))
js = js[:i] + js[j:]

# A1: charged fire line
js = rep(js,
'''    if (useCharged) { fx("集氣!", player.c + 0.7, player.r, "#ffd94a"); spawnChargeBolt(player.c, player.r); }
    else fx("射擊", player.c + 0.7, player.r, "#ffe27a");
''',
'''    if (!useCharged) fx("射擊", player.c + 0.7, player.r, "#ffe27a");
''', "js-A1-fire-line")

wr("game.js", js)

# ---------- style.css ----------
# 1) charged body colours
css = rep(css,
'''  .proj.charged { width: 26px; height: 26px; --pc: #fff3a0; --tc: #ffd94a; }
''',
'''  .proj.charged { width: 26px; height: 26px; --pc: #bfefff; --tc: #8fe4ff; }
''', "css-charged-body")

# 2) tail  (gallery .bolt .tl)
css = rep(css,
'''  .proj.charged::after { width: 54px; height: 46%; }
''',
'''  /* 集氣彈拖尾＝樣板 .bolt .tl（藍白能量尾，54px 硬上限，唔超一格） */
  .proj.charged::after { width: 54px; height: 46%; transform: translateY(-50%);
    background: linear-gradient(90deg, rgba(30,140,255,0), rgba(60,180,255,.30) 42%, rgba(140,230,255,.66) 80%, rgba(225,250,255,.9));
    clip-path: polygon(0 40%, 100% 4%, 100% 96%, 0 60%); filter: blur(.7px); opacity: .95; }
''', "css-charged-tail")

# 3) core/body  (gallery .bolt .bd + .cr)
css = rep(css,
'''  .proj.charged::before { filter: drop-shadow(0 0 12px #ffd94a) drop-shadow(0 0 6px #fff); }
''',
'''  /* 集氣彈本體＝樣板 .bolt .bd（藍白錐形）＋ .cr（白熱核心）併入 radial */
  .proj.charged::before { filter: drop-shadow(0 0 4px rgba(120,225,255,.85)) drop-shadow(0 0 11px rgba(40,150,255,.5));
    clip-path: polygon(0 50%, 14% 16%, 62% 0, 100% 50%, 62% 100%, 14% 84%);
    background:
      radial-gradient(58% 42% at 62% 50%, #fff 0%, #fff 34%, rgba(255,255,255,.45) 66%, rgba(255,255,255,0) 100%),
      radial-gradient(90% 58% at 68% 50%, #fff 0%, #eefcff 22%, rgba(150,235,255,.85) 44%, rgba(50,170,255,.35) 66%, rgba(20,90,200,0) 86%),
      linear-gradient(90deg, rgba(20,90,200,0) 0%, rgba(45,150,255,.5) 26%, rgba(120,220,255,.85) 62%, #f4feff 92%); }
''', "css-charged-core")

# 4) .cell.charge animation -> keep class only
css = rep(css,
'''  /* charge 放最後：animation 嘅 box-shadow 贏一般宣告（唔用 !important），
     令集氣 pulse 喺 shielded／pv 格都見到 */
  .cell.charge { animation: chgPulse .45s infinite alternate; }
  /* 集氣環：只讀 chargeStart／CHARGE_MS，conic-gradient 畫進度 */
''',
'''  /* .cell.charge class 由 JS toggle 保留（round-07 斷言用），黃光脈動已刪：
     集氣視覺一律交 fxpack 藍粒子＋ready 光核 */
''', "css-cell-charge")

# 5) #chg-ring block
css = rep(css,
'''  #chg-ring { position: absolute; left: 0; top: 0; width: calc(var(--cell) * .92);
    height: calc(var(--cell) * .92); transform: translate(-50%, -50%);
    border-radius: 50%; pointer-events: none; z-index: 3; display: none; }
  #chg-ring.on { display: block; }
  #chg-ring::after { content: ""; position: absolute; inset: 0; border-radius: 50%;
    background: conic-gradient(from -90deg, var(--chg-col, #35d6ff) calc(var(--chg-pct, 0) * 1%), rgba(53, 214, 255, .13) 0);
    -webkit-mask: radial-gradient(farthest-side, transparent calc(100% - 5px), #000 calc(100% - 4px));
    mask: radial-gradient(farthest-side, transparent calc(100% - 5px), #000 calc(100% - 4px));
    filter: drop-shadow(0 0 6px var(--chg-col, #35d6ff)); }
''', "", "css-chg-ring")

# 6) @keyframes chgPulse
css = rep(css,
'''  @keyframes chgPulse { from { box-shadow: inset 0 0 4px #ffd94a; }
    to { box-shadow: inset 0 0 18px #ffd94a; } }
''', "", "css-chgPulse")

# 7) .fxp-mflash + .fxp-bolt trio
css = rep(css,
'''  .fxp-mflash { position: absolute; left: 0; top: 0; width: 30px; height: 30px; margin: -15px 0 0 -15px;
    border-radius: 50%; pointer-events: none; z-index: 7;
    background: radial-gradient(circle,#fff 0%,rgba(255,243,160,.9) 45%,rgba(255,200,90,0) 100%); }
  .fxp-bolt { position: absolute; left: 0; top: 0; transform: translate(-50%,-50%); pointer-events: none; z-index: 7;
    will-change: transform, opacity; }
  .fxp-bolt-tl { position: absolute; left: -80%; top: 50%; width: 92%; height: 60%; transform: translateY(-50%);
    background: linear-gradient(90deg,rgba(30,140,255,0),rgba(60,180,255,.30) 42%,rgba(140,230,255,.66) 80%,rgba(225,250,255,.9));
    clip-path: polygon(0 40%,100% 4%,100% 96%,0 60%); filter: blur(.7px); }
  .fxp-bolt-bd { position: absolute; inset: 0;
    clip-path: polygon(0 50%,14% 16%,62% 0,100% 50%,62% 100%,14% 84%);
    background: linear-gradient(90deg,rgba(255,246,180,.4),#fff3a0 40%,#fff 62%,rgba(255,214,90,0) 100%);
    box-shadow: 0 0 16px rgba(255,214,90,.8); }
''', "", "css-fxp-bolt-mflash")

wr("style.css", css)
print("ALL EDITS DONE")
