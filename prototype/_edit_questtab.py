#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""questtab：任務／商店同一 view 但 hv-quest / hv-shop 零反應（第二根因）→ tab 狀態＋捲位＋標題。
binary 讀寫保 CRLF，只動商店導航段。"""
P = r"C:/Users/kwoky/Temp/rockman45/prototype/src/game.js"
d = open(P, "rb").read()
orig = d

HELPER = (
    '  // 任務／商店係同一個 view（#sh-quests 只係 shopview 入面一段）：用 shopTab 分開語意。\r\n'
    '  // 原本 hv-quest 只係 openShop() 別名、hv-shop 又早退，所以兩粒掣喺頁內完全等價、撳落去零反應。\r\n'
    '  var shopTab = "shop";\r\n'
    '  function shopSelectTab(tab) {\r\n'
    '    shopTab = (tab === "quest") ? "quest" : "shop";\r\n'
    '    var sv = $("shopview");\r\n'
    '    if (sv) sv.setAttribute("data-tab", shopTab); // 驗收用：矩陣可讀實際落喺邊個 tab\r\n'
    '    var tt = document.querySelector("#shopview .sh-title");\r\n'
    '    if (tt) tt.textContent = shopTab === "quest" ? "\\uD83D\\uDCCB 任務" : "\\uD83D\\uDED2 商店";\r\n'
    '    if (!sv) return;\r\n'
    '    var qb = $("sh-quests");\r\n'
    '    if (shopTab === "quest") { if (qb && qb.scrollIntoView) qb.scrollIntoView({ block: "start" }); }\r\n'
    '    else { sv.scrollTop = 0; }\r\n'
    '  }\r\n'
    '\r\n'
).encode("utf-8")

OLD_OPEN = '  function openShop() {\r\n'.encode("utf-8")
NEW_OPEN = HELPER + '  function openShop(tab) {\r\n'.encode("utf-8")

OLD_END = (
    '    $("shopview").classList.add("open");\r\n'
    '    staggerIn($("shopview"));\r\n'
    '  }\r\n'
).encode("utf-8")
NEW_END = (
    '    $("shopview").classList.add("open");\r\n'
    '    staggerIn($("shopview"));\r\n'
    '    shopSelectTab(tab); // 預設 shop；hv-quest 傳 "quest" 直入任務段\r\n'
    '  }\r\n'
).encode("utf-8")

OLD_SHOP_L = '  $("hv-shop").addEventListener("click", function (e) { e.preventDefault(); if (shopOpen) return; dropViewForNav(); openShop(); });\r\n'.encode("utf-8")
NEW_SHOP_L = '  $("hv-shop").addEventListener("click", function (e) { e.preventDefault(); if (shopOpen) { shopSelectTab("shop"); return; } dropViewForNav(); openShop("shop"); });\r\n'.encode("utf-8")

OLD_QUEST_L = '  $("hv-quest").addEventListener("click", function (e) { e.preventDefault(); if (shopOpen) return; dropViewForNav(); openShop(); }); // 任務卡喺商店頁\r\n'.encode("utf-8")
NEW_QUEST_L = '  $("hv-quest").addEventListener("click", function (e) { e.preventDefault(); if (shopOpen) { shopSelectTab("quest"); return; } dropViewForNav(); openShop("quest"); }); // 任務卡喺商店頁：同 view，用 tab 分語意\r\n'.encode("utf-8")

for old, new in ((OLD_OPEN, NEW_OPEN), (OLD_END, NEW_END), (OLD_SHOP_L, NEW_SHOP_L), (OLD_QUEST_L, NEW_QUEST_L)):
    n = d.count(old)
    if n != 1:
        raise SystemExit("ERROR: 片段出現 %d 次：%r" % (n, old[:70]))
    d = d.replace(old, new)

assert d != orig
crlf = d.count(b"\r\n"); bare = d.count(b"\n") - crlf
if bare != 0: raise SystemExit("ERROR bare LF=%d" % bare)
if d[:3] == b"\xef\xbb\xbf": raise SystemExit("ERROR BOM")
open(P, "wb").write(d)
print("OK bytes %d -> %d (+%d) crlf=%d bare=%d" % (len(orig), len(d), len(d) - len(orig), crlf, bare))
