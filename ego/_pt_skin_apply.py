# -*- coding: utf-8 -*-
import io, os, sys
P = r"C:/Users/kwoky/Temp/rockman45/prototype/index.html"
raw = open(P, 'rb').read()
bom = raw.startswith(b'\xef\xbb\xbf')
txt = raw.decode('utf-8-sig')
lines = txt.split('\r\n')
assert lines[5].startswith('<title>'), lines[5][:60]
assert lines[378] == '</style>', lines[378]
assert lines[380] == '<body>', lines[380]

HEAD_LINKS = [
 '<link rel="preconnect" href="https://fonts.googleapis.com">',
 '<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>',
 '<link href="https://fonts.googleapis.com/css2?family=Chakra+Petch:wght@500;600;700&family=Noto+Sans+TC:wght@400;500;700&display=swap" rel="stylesheet">',
]

CSS = r"""
  /* ===================== PT SKIN LAYER (visual only) =====================
     來源：design/petos-teacher-reference.html ＋ Qwen 重寫稿視覺層
     原則：原版 :root 零覆蓋；新色值全部 --pt-* 前綴；
           只有 homeview 及共用組件用新色；deck/map/shop 只加切角／inset 高光。
     ===================================================================== */
  :root {
    --pt-bg0: #04070f; --pt-bg1: #070d1c;
    --pt-panel: #0c1a30; --pt-panel2: #081222;
    --pt-line: #16385c; --pt-line2: #1e4468;
    --pt-cyan: #28e0ff; --pt-blue: #2e7bff;
    --pt-amber: #ffb627; --pt-magenta: #ff3d7e;
    --pt-green: #3cf08c; --pt-violet: #9a6bff; --pt-red: #ff4757;
    --pt-ink: #e8f3ff; --pt-dim: #9fb4d0; --pt-mute: #63799a;
    --pt-cut: 12px; --pt-cut-s: 8px;
    --pt-fd: "Chakra Petch", "Noto Sans TC", "Microsoft JhengHei", "PingFang TC", sans-serif;
    --pt-fb: "Noto Sans TC", "Microsoft JhengHei", "PingFang TC", sans-serif;
    --pt-sh: polygon(var(--pt-cut) 0, 100% 0, 100% calc(100% - var(--pt-cut)),
      calc(100% - var(--pt-cut)) 100%, 0 100%, 0 var(--pt-cut));
    --pt-sh-s: polygon(var(--pt-cut-s) 0, 100% 0, 100% calc(100% - var(--pt-cut-s)),
      calc(100% - var(--pt-cut-s)) 100%, 0 100%, 0 var(--pt-cut-s));
  }

  /* ---- CRT：靜態掃描線 ＋ 邊緣暗角（唔動 layout，pointer-events:none）---- */
  #pt-crt {
    position: fixed; inset: 0; z-index: 300; pointer-events: none;
    background:
      repeating-linear-gradient(0deg,
        rgba(2, 10, 24, .22) 0 1px, rgba(0, 0, 0, 0) 1px 3px),
      radial-gradient(122% 94% at 50% 42%,
        rgba(0, 0, 0, 0) 44%, rgba(1, 5, 12, .42) 100%);
    opacity: .8;
  }
  #pt-crt::after {
    content: ""; position: absolute; inset: 0;
    background-image: radial-gradient(rgba(40, 224, 255, .07) 1px, transparent 1px);
    background-size: 3px 3px; opacity: .5;
  }

  /* ---- 主頁頂欄：琥珀貨幣發光 ---- */
  #homeview .hv-cur {
    color: var(--pt-amber);
    text-shadow: 0 0 10px rgba(255, 182, 39, .55);
  }
  #homeview .hv-sys {
    font-family: var(--pt-fd); height: 16px; line-height: 16px;
    color: var(--pt-cyan);
    text-shadow: 0 0 8px rgba(40, 224, 255, .65);
  }

  /* ---- 立繪舞台：全息光錐 ＋ 底座光環 ＋ 標籤（靜態，無新動畫）---- */
  #homeview .hv-cone {
    position: absolute; left: 50%; bottom: 0; width: 80%; height: 94%;
    transform: translateX(-50%); z-index: 0; pointer-events: none;
    clip-path: polygon(39% 0, 61% 0, 100% 100%, 0 100%);
    background: linear-gradient(180deg, rgba(40, 224, 255, .02), rgba(40, 224, 255, .17));
  }
  #homeview .hv-base {
    position: absolute; left: 50%; bottom: 2px; width: 68%; height: 22px;
    transform: translateX(-50%); z-index: 0; pointer-events: none;
    border-radius: 50%;
    background: radial-gradient(50% 50% at 50% 50%,
      rgba(40, 224, 255, .55), rgba(40, 224, 255, .12) 58%, rgba(40, 224, 255, 0) 78%);
  }
  #homeview .hv-char { z-index: 2; }
  #homeview .hv-holo-tag {
    position: absolute; left: 10px; top: 8px; z-index: 3; pointer-events: none;
    display: flex; flex-direction: column; gap: 2px;
    font-family: var(--pt-fd); font-size: 9px; line-height: 13px;
    letter-spacing: .26em; color: #9fe9ff;
    text-shadow: 0 0 8px rgba(40, 224, 255, .7);
  }

  /* ---- 數值卡：統一 12px 45° 切角 ＋ 靜態 bloom ＋ inset 高光 ---- */
  #homeview .hv-card {
    clip-path: var(--pt-sh);
    border-color: var(--pt-cyan);
    background: linear-gradient(180deg, rgba(13, 27, 49, .96), rgba(8, 18, 34, .98));
    box-shadow:
      0 0 20px rgba(40, 224, 255, .22),
      0 12px 30px rgba(0, 0, 0, .45),
      inset 0 0 34px rgba(20, 60, 110, .28);
  }
  #homeview .hv-card::before {
    content: ""; position: absolute; left: 10px; right: 10px; top: 0; height: 1px;
    pointer-events: none;
    background: linear-gradient(90deg, transparent, rgba(170, 240, 255, .8), transparent);
  }
  #homeview .hv-nm {
    font-family: var(--pt-fd); line-height: 24px;
    color: var(--pt-cyan);
    text-shadow: 0 0 10px rgba(40, 224, 255, .6);
  }
  #homeview .hv-hpbar { border-color: rgba(40, 224, 255, .45); }
  #homeview .hv-hpfill {
    background: linear-gradient(90deg, var(--pt-cyan), var(--pt-green));
  }
  #homeview .hv-badge {
    height: 26px; box-sizing: border-box;
    clip-path: var(--pt-sh-s);
    border-color: rgba(40, 224, 255, .5);
    background: rgba(40, 224, 255, .07);
    box-shadow: 0 0 10px rgba(40, 224, 255, .18), inset 0 1px 0 rgba(160, 235, 255, .22);
  }
  #homeview .hv-badge svg {
    width: 12px; height: 12px; flex: none;
    fill: var(--pt-cyan);
    filter: drop-shadow(0 0 3px rgba(40, 224, 255, .7));
  }
  #homeview .hv-badge .hv-bi {
    font-family: var(--pt-fd); line-height: 14px; color: var(--pt-cyan);
  }
  #homeview .hv-badge .hv-bv {
    font-family: var(--pt-fd); line-height: 14px; color: #fff;
    text-shadow: 0 0 6px rgba(255, 255, 255, .35);
  }
  #homeview .hv-meta { line-height: 14px; }
  #homeview .hv-meta b { color: var(--pt-amber); text-shadow: 0 0 8px rgba(255, 182, 39, .45); }

  /* ---- 快速鍵：8px 切角 ＋ 內發光 ＋ 靜態陰影 ---- */
  #homeview .hv-btn {
    font-family: var(--pt-fd); letter-spacing: .06em;
    clip-path: var(--pt-sh-s);
    border-color: rgba(40, 224, 255, .55);
    background: linear-gradient(180deg, rgba(16, 38, 64, .94), rgba(6, 16, 30, .96));
    color: var(--pt-ink);
    box-shadow: 0 0 12px rgba(40, 224, 255, .12), inset 0 0 10px rgba(40, 224, 255, .10);
  }
  #homeview .hv-btn:not(.primary) svg {
    fill: var(--pt-cyan);
    filter: drop-shadow(0 0 4px rgba(40, 224, 255, .65));
  }

  /* ---- 共用組件：只加 45° 硬切（唔變色唔變位）---- */
  .hp-block, .status, .chip, #overlay, #ov-home,
  #deckview .dv-btn, #deckview .dv-step, #deckview .dv-star,
  #oppview .ov-btn, #mapview .mp-btn, #shopview .sh-btn {
    clip-path: var(--pt-sh-s);
  }

  /* ---- 組牌頁：Navi 頭像框 ＋ chip icon ＋ inset 高光 ---- */
  #deckview .dv-navi {
    flex: none; width: 44px; height: 44px; display: flex;
    align-items: center; justify-content: center;
    border: 1px solid var(--pt-cyan);
    background: radial-gradient(circle at 50% 28%, rgba(40, 224, 255, .22), rgba(4, 16, 32, .92));
    clip-path: polygon(10px 0, 100% 0, 100% calc(100% - 10px), calc(100% - 10px) 100%, 0 100%, 0 10px);
    box-shadow: 0 0 14px rgba(40, 224, 255, .35), inset 0 0 12px rgba(40, 224, 255, .18);
  }
  #deckview .dv-navi svg {
    width: 24px; height: 24px; fill: var(--pt-cyan);
    filter: drop-shadow(0 0 5px rgba(40, 224, 255, .8));
  }
  #deckview .dv-row {
    position: relative;
    clip-path: polygon(8px 0, 100% 0, 100% calc(100% - 8px), calc(100% - 8px) 100%, 0 100%, 0 8px);
    box-shadow: inset 0 1px 0 rgba(160, 220, 255, .14), inset 0 -12px 20px rgba(0, 0, 0, .28);
  }
  #deckview .dv-row::before {
    content: ""; position: absolute; left: 0; top: 0; bottom: 0; width: 3px;
    background: var(--pt-cyan); opacity: .5;
    box-shadow: 0 0 10px rgba(40, 224, 255, .8);
    pointer-events: none;
  }
"""

SYMBOLS = r"""  <symbol id="ic-coin" viewBox="0 0 24 24"><path d="M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20zm1 15.5v1.5h-2v-1.53a5 5 0 0 1-3.1-1.9l1.7-1.2c.5.7 1.15 1.1 2 1.1.75 0 1.2-.3 1.2-.85 0-.5-.35-.75-1.3-1.05l-.9-.27c-1.6-.48-2.55-1.28-2.55-2.8 0-1.4.95-2.4 2.35-2.72V6.5h2v1.28c.95.2 1.7.7 2.2 1.5l-1.6 1.2c-.45-.55-.95-.85-1.6-.85-.7 0-1.1.3-1.1.8 0 .46.35.7 1.25 1l.9.27c1.7.5 2.6 1.3 2.6 2.9 0 1.45-1 2.45-2.45 2.8z"/></symbol>
  <symbol id="ic-gem" viewBox="0 0 24 24"><path d="M7 3h10l4 6-9 12L3 9z"/></symbol>
  <symbol id="ic-bolt" viewBox="0 0 24 24"><path d="M13 2 4 14h6l-1 8 9-12h-6z"/></symbol>
  <symbol id="ic-shield" viewBox="0 0 24 24"><path d="M12 2 4 5v7c0 5 3.4 8.6 8 10 4.6-1.4 8-5 8-10V5z"/></symbol>
  <symbol id="ic-wave" viewBox="0 0 24 24"><path d="M2 12h3l2-6 3 12 3-16 3 20 2-10h4v2h-2.6L18 22h-2l-3-15-2.6 13H8L6 12H2z"/></symbol>
  <symbol id="ic-star" viewBox="0 0 24 24"><path d="m12 2 3.1 6.3 6.9 1-5 4.9 1.2 6.8L12 17.8 5.8 21l1.2-6.8-5-4.9 6.9-1z"/></symbol>
  <symbol id="ic-home" viewBox="0 0 24 24"><path d="M12 3 2 12h3v9h6v-6h2v6h6v-9h3z"/></symbol>
  <symbol id="ic-cart" viewBox="0 0 24 24"><path d="M2 3h3l3.6 11h9.8l2.6-8H7.2L6.4 3zm5 15a2 2 0 1 0 0 4 2 2 0 0 0 0-4zm10 0a2 2 0 1 0 0 4 2 2 0 0 0 0-4z"/></symbol>
  <symbol id="ic-gear" viewBox="0 0 24 24"><path d="m21 13-2-.3a7 7 0 0 0-.8-2l1.2-1.7-2.4-2.4-1.7 1.2a7 7 0 0 0-2-.8L13 5h-2l-.3 2a7 7 0 0 0-2 .8L7 6.6 4.6 9l1.2 1.7a7 7 0 0 0-.8 2L3 13v2l2 .3c.2.7.4 1.4.8 2L4.6 19 7 21.4l1.7-1.2c.6.4 1.3.6 2 .8l.3 2h2l.3-2c.7-.2 1.4-.4 2-.8l1.7 1.2 2.4-2.4-1.2-1.7c.4-.6.6-1.3.8-2l2-.3zM12 15.5a3.5 3.5 0 1 1 0-7 3.5 3.5 0 0 1 0 7z"/></symbol>
  <symbol id="ic-chip" viewBox="0 0 24 24"><path d="M6 6h12v12H6zM9 9v6h6V9zM2 8h3v2H2zm0 6h3v2H2zm17-6h3v2h-3zm0 6h3v2h-3zM8 2h2v3H8zm6 0h2v3h-2zM8 19h2v3H8zm6 0h2v3h-2z"/></symbol>
  <symbol id="ic-lock" viewBox="0 0 24 24"><path d="M7 10V7a5 5 0 0 1 10 0v3h2v12H5V10zm2 0h6V7a3 3 0 1 0-6 0z"/></symbol>
  <symbol id="ic-play" viewBox="0 0 24 24"><path d="M6 3v18l15-9z"/></symbol>
"""

out = []
for i, ln in enumerate(lines):
    if i == 6:
        out.extend(HEAD_LINKS)
    if i == 378:
        out.extend(CSS.split('\n'))
    if i == 380:
        out.append(ln)
        out.append('<div id="pt-crt" aria-hidden="true"></div>')
        continue
    out.append(ln)

txt2 = '\r\n'.join(out)

# markup: scene decorations
old_scene = ('    <div class="hv-scene" role="img" aria-label="領航員">\r\n'
             '      <img class="hv-char" src="assets/navi_char.png" alt="">\r\n'
             '      <div class="hv-stream"></div>')
new_scene = ('    <div class="hv-scene" role="img" aria-label="領航員">\r\n'
             '      <div class="hv-cone" aria-hidden="true"></div>\r\n'
             '      <div class="hv-base" aria-hidden="true"></div>\r\n'
             '      <img class="hv-char" src="assets/navi_char.png" alt="">\r\n'
             '      <div class="hv-holo-tag" aria-hidden="true"><span>HOLO-PROJECTION</span><span>// 實體投影</span></div>\r\n'
             '      <div class="hv-stream"></div>')
assert txt2.count(old_scene) == 1
txt2 = txt2.replace(old_scene, new_scene)

# badges: add icons
badge_old = ('        <div class="hv-badge"><span class="hv-bi">HP</span><span class="hv-bv" data-k="hp">Lv0</span></div>\r\n'
             '        <div class="hv-badge"><span class="hv-bi">ATK</span><span class="hv-bv" data-k="atk">Lv0</span></div>\r\n'
             '        <div class="hv-badge"><span class="hv-bi">SPD</span><span class="hv-bv" data-k="spd">Lv0</span></div>')
assert txt2.count(badge_old) == 1
badge_new = ('        <div class="hv-badge"><svg viewBox="0 0 24 24" aria-hidden="true"><use href="#ic-shield"/></svg><span class="hv-bi">HP</span><span class="hv-bv" data-k="hp">Lv0</span></div>\r\n'
             '        <div class="hv-badge"><svg viewBox="0 0 24 24" aria-hidden="true"><use href="#ic-bolt"/></svg><span class="hv-bi">ATK</span><span class="hv-bv" data-k="atk">Lv0</span></div>\r\n'
             '        <div class="hv-badge"><svg viewBox="0 0 24 24" aria-hidden="true"><use href="#ic-wave"/></svg><span class="hv-bi">SPD</span><span class="hv-bv" data-k="spd">Lv0</span></div>')
txt2 = txt2.replace(badge_old, badge_new)

# deck navi avatar
deck_old = '  <div class="dv-head">\r\n    <span class="dv-title">組牌</span>'
new_deck = ('  <div class="dv-head">\r\n'
            '    <span class="dv-navi" aria-hidden="true"><svg viewBox="0 0 24 24"><use href="#ic-chip"/></svg></span>\r\n'
            '    <span class="dv-title">組牌</span>')
assert txt2.count(deck_old) == 1
txt2 = txt2.replace(deck_old, new_deck)

# sprite symbols
assert txt2.count('\r\n</defs>') == 1
txt2 = txt2.replace('\r\n</defs>', '\r\n' + SYMBOLS.replace('\n', '\r\n') + '</defs>')

data = (b'\xef\xbb\xbf' if bom else b'') + txt2.encode('utf-8')
open(P, 'wb').write(data)
d = open(P, 'rb').read()
print('BOM', d[:3] == b'\xef\xbb\xbf', 'lines', d.count(b'\r\n'), 'bareLF', d.count(b'\n') - d.count(b'\r\n'))
