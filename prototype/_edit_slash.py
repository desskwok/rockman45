# -*- coding: utf-8 -*-
import io, sys

def insert_after_anchor(path, anchor_sub, block, tag):
    with open(path, 'r', encoding='utf-8', newline='') as f:
        text = f.read()
    lines = text.splitlines(keepends=True)
    # find line(s) containing anchor_sub
    idxs = [i for i, ln in enumerate(lines) if anchor_sub in ln]
    if len(idxs) != 1:
        print("ABORT[%s]: anchor '%s' matched %d lines" % (tag, anchor_sub, len(idxs)))
        sys.exit(2)
    idx = idxs[0]
    # ensure original line ends with CRLF
    if not lines[idx].endswith('\r\n'):
        print("ABORT[%s]: anchor line not CRLF" % tag); sys.exit(2)
    # normalize block to CRLF
    block_crlf = block.replace('\r\n', '\n').replace('\n', '\r\n')
    if not block_crlf.endswith('\r\n'):
        block_crlf += '\r\n'
    lines.insert(idx + 1, block_crlf)
    out = ''.join(lines)
    # sanity: no bare LF, no BOM
    assert out.count('\n') - out.count('\r\n') == 0, "bare LF introduced!"
    with open(path, 'w', encoding='utf-8', newline='') as f:
        f.write(out)
    print("OK[%s]: inserted after line %d" % (tag, idx + 1))


game_slash = '''  /* ===== 斬擊視覺：近戰刀斬弧光（向寬劍判定格掃一刀；WAAPI、per-element timer、0 新 keyframes）===== */
  function spawnSlash() {
    var gw = $("grid-wrap");
    if (!gw) return;
    var list = chipCells("widesword"), i;
    if (!list.length) return;
    var s = cellSize();
    if (!s.w || !s.h) return;
    var minR = 99, maxR = -1, minC = 99, maxC = -1;
    for (i = 0; i < list.length; i++) {
      if (list[i].r < minR) minR = list[i].r;
      if (list[i].r > maxR) maxR = list[i].r;
      if (list[i].c < minC) minC = list[i].c;
      if (list[i].c > maxC) maxC = list[i].c;
    }
    var q0 = cellXY(minC, minR), q1 = cellXY(maxC, maxR);
    var left = q0.x - s.w / 2, top = q0.y - s.h / 2;
    var w = (q1.x + s.w / 2) - left, h = (q1.y + s.h / 2) - top;

    var el = document.createElement("div"); el.className = "slash";
    el.style.left = left + "px";
    el.style.top = top + "px";
    el.style.width = w + "px";
    el.style.height = h + "px";
    gw.appendChild(el);
    if (el.animate) {
      try {
        el.animate([
          { opacity: 0, transform: "translate(-22%, 5%) rotate(-20deg) scale(.84, 1.05)" },
          { opacity: 1, transform: "translate(0%, 0%) rotate(-20deg) scale(1, 1)", offset: .34 },
          { opacity: .8, transform: "translate(9%, -3%) rotate(-20deg) scale(1.04, 1)", offset: .6 },
          { opacity: 0, transform: "translate(24%, -8%) rotate(-20deg) scale(1.08, 1)" }
        ], { duration: 300, easing: "cubic-bezier(.22,.7,.18,1)", fill: "forwards" });
      } catch (e) {}
    }
    if (el._slashT) clearTimeout(el._slashT);
    el._slashT = setTimeout(function () { if (el.parentNode) el.parentNode.removeChild(el); }, 340);
  }
'''

css_slash = '''  /* ===== 斬擊視覺：近戰刀斬弧光（A+C 風格：clip-path 刀弧＋radial 光核；WAAPI 驅動，0 新 keyframes）===== */
  .slash { position: absolute; pointer-events: none; z-index: 6; opacity: 0;
    transform-origin: 62% 50%; will-change: transform, opacity; }
  .slash::before { content: ""; position: absolute; inset: -12% -8%;
    background:
      radial-gradient(ellipse 34% 72% at 70% 44%, rgba(255,255,255,.98) 0%, rgba(190,246,255,.85) 22%, rgba(90,220,255,.35) 48%, rgba(90,220,255,0) 66%),
      linear-gradient(116deg, rgba(120,235,255,0) 22%, rgba(255,255,255,.96) 45%, rgba(180,244,255,.9) 54%, rgba(120,235,255,0) 74%);
    clip-path: polygon(0% 100%, 26% 66%, 46% 46%, 66% 22%, 100% 0%, 90% 24%, 72% 48%, 50% 74%, 24% 100%);
    filter: drop-shadow(0 0 6px rgba(120,235,255,.75)); }
  .slash::after { content: ""; position: absolute; inset: 4% 2%;
    background: linear-gradient(116deg, rgba(255,255,255,0) 30%, rgba(255,255,255,.55) 50%, rgba(255,255,255,0) 70%);
    clip-path: polygon(6% 96%, 30% 68%, 50% 48%, 70% 24%, 98% 4%, 86% 20%, 68% 44%, 46% 70%, 20% 98%);
    mix-blend-mode: screen; opacity: .9; }
'''

insert_after_anchor('src/game.js', 'spawnMuzzle 已刪：無 call site', game_slash, 'game.js')
insert_after_anchor('src/style.css', 'spawnMuzzle 無 call site', css_slash, 'style.css')
print("DONE")
