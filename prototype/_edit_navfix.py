#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""navfix：deck/shop 開住撳頂欄導航 → 直接收頁轉頁（只動導航段，binary 讀寫保 CRLF）"""
import io, sys

P = r"C:/Users/kwoky/Temp/rockman45/prototype/src/game.js"
d = open(P, "rb").read()
orig = d

NEWFN = (
    '\r\n'
    '  // 導航直轉（deck/shop 修正）：組牌／商店開住撳 hv-* → 直接收頁，唔再撞「請先關閉目前頁面」。\r\n'
    '  // 只做該頁 close 原有嘅狀態清理（跳過 closeX 入面嘅 showHome，免閃格／背景重入）；battleActive 照舊擋。\r\n'
    '  function dropViewForNav() {\r\n'
    '    if (battleActive) return; // A.4：戰鬥中一律唔收頁（擋嘅 toast 由 openX 出）\r\n'
    '    if (deckOpen) { // 同 closeDeck 清理：草稿／cache／corrupt／停頓時鐘\r\n'
    '      deckOpen = false; deckDraft = null; ownedCache = null; deckCorrupt = false; shiftCharge();\r\n'
    '      var dv = $("deckview"); if (dv) dv.classList.remove("open");\r\n'
    '    }\r\n'
    '    if (shopOpen) {\r\n'
    '      shopOpen = false;\r\n'
    '      var shv = $("shopview"); if (shv) shv.classList.remove("open");\r\n'
    '    }\r\n'
    '    dropMapForNav();\r\n'
    '  }\r\n'
).encode("utf-8")

OLD_TAIL = (
    '    var el = $("mapview"); if (el) el.classList.remove("open");\r\n'
    '  }\r\n'
).encode("utf-8")

reps = []

reps.append((OLD_TAIL, OLD_TAIL + NEWFN))

reps.append((
    '    dropMapForNav(); // 地圖開住撳出戰：先收圖（同 H1 restart 補移除同一類修）\r\n'.encode("utf-8"),
    '    dropViewForNav(); // 地圖／組牌／商店開住撳出戰：先收頁（同 H1 restart 補移除同一類修）\r\n'.encode("utf-8"),
))

reps.append((
    '  $("hv-map").addEventListener("click", function (e) { e.preventDefault(); if (mapOpen) return; openMap(); }); // 例外：已開唔重入（唔重畫／scroll 不變）\r\n'.encode("utf-8"),
    '  $("hv-map").addEventListener("click", function (e) { e.preventDefault(); if (mapOpen) return; dropViewForNav(); openMap(); }); // 例外：已開唔重入（唔重畫／scroll 不變）\r\n'.encode("utf-8"),
))

reps.append((
    '  $("hv-deck").addEventListener("click", function (e) { e.preventDefault(); dropMapForNav(); openDeck(); });\r\n'.encode("utf-8"),
    '  $("hv-deck").addEventListener("click", function (e) { e.preventDefault(); if (deckOpen) return; dropViewForNav(); openDeck(); }); // 已開唔重入（保留草稿）\r\n'.encode("utf-8"),
))

reps.append((
    '  $("hv-shop").addEventListener("click", function (e) { e.preventDefault(); dropMapForNav(); openShop(); });\r\n'.encode("utf-8"),
    '  $("hv-shop").addEventListener("click", function (e) { e.preventDefault(); if (shopOpen) return; dropViewForNav(); openShop(); });\r\n'.encode("utf-8"),
))

reps.append((
    '  $("hv-quest").addEventListener("click", function (e) { e.preventDefault(); dropMapForNav(); openShop(); }); // 任務卡喺商店頁\r\n'.encode("utf-8"),
    '  $("hv-quest").addEventListener("click", function (e) { e.preventDefault(); if (shopOpen) return; dropViewForNav(); openShop(); }); // 任務卡喺商店頁\r\n'.encode("utf-8"),
))

reps.append((
    '  $("hv-tourney").addEventListener("click", function (e) { e.preventDefault(); dropMapForNav(); openTournament(); });\r\n'.encode("utf-8"),
    '  $("hv-tourney").addEventListener("click", function (e) { e.preventDefault(); dropViewForNav(); openTournament(); });\r\n'.encode("utf-8"),
))

for old, new in reps:
    n = d.count(old)
    if n != 1:
        raise SystemExit("ERROR: 目標片段出現 %d 次（要 1 次）：%r" % (n, old[:80]))
    d = d.replace(old, new)

assert d != orig
# CRLF / BOM 自檢
crlf = d.count(b"\r\n")
bare = d.count(b"\n") - crlf
if bare != 0:
    raise SystemExit("ERROR: bare LF=%d" % bare)
if d[:3] == b"\xef\xbb\xbf":
    raise SystemExit("ERROR: game.js 唔准有 BOM")

open(P, "wb").write(d)
print("OK bytes %d -> %d (+%d) crlf=%d bare=%d" % (len(orig), len(d), len(d) - len(orig), crlf, bare))
