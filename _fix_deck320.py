# -*- coding: utf-8 -*-
# 320px deck 行溢出修正（視覺 v1 驗收 FAIL deck_320_no_hscroll）
import os
B = r"C:\Users\kwoky\Temp\rockman45\prototype"
p = os.path.join(B, "src", "style.css")

b = open(p, "rb").read()
bom = b.startswith(b"\xef\xbb\xbf")
t = b.decode("utf-8-sig" if bom else "utf-8")
assert t.count("\n") == t.count("\r\n"), "lone LF present"
t = t.replace("\r\n", "\n")

# 1) 基礎規則：flex 子項可縮（否則 longest-word 撐爆 320px）
old1 = "  #deckview .dv-info { flex: 1; font-size: 12px; line-height: 1.35; color: #8fa0bd; }\n"
new1 = ("  #deckview .dv-info { flex: 1; min-width: 0; font-size: 12px; line-height: 1.35;\n"
        "    color: #8fa0bd; overflow-wrap: break-word; }\n")
assert t.count(old1) == 1, ("anchor1", t.count(old1))
t = t.replace(old1, new1)

# 2) 窄屏（<=380px）行內壓縮，保證 320px 無橫向捲動、行高 <=110
old2 = """  @media (max-width: 380px) {
    #deckview .dv-thumb { height: 52px; }
    #deckview .dv-nm { width: 58px; }
    #deckview .dv-owned { display: none; }
  }
"""
new2 = """  @media (max-width: 380px) {
    #deckview .dv-row { gap: 5px; padding: 6px 7px; }
    #deckview .dv-thumb { height: 52px; }
    #deckview .dv-nm { width: 50px; font-size: 12px; }
    #deckview .dv-owned { display: none; }
    #deckview .dv-info { font-size: 11px; line-height: 1.3; }
    #deckview .dv-star { width: 26px; min-height: 30px; font-size: 14px; }
    #deckview .dv-ctrl { gap: 3px; }
    #deckview .dv-step { width: 26px; min-height: 30px; font-size: 15px; }
    #deckview .dv-num { width: 16px; font-size: 13px; }
  }
"""
assert t.count(old2) == 1, ("anchor2", t.count(old2))
t = t.replace(old2, new2)

open(p + ".bak-v1b", "wb").write(b)  # 本輪改前快照
d = t.replace("\n", "\r\n").encode("utf-8")
if bom:
    d = b"\xef\xbb\xbf" + d
open(p, "wb").write(d)
print("style.css patched", len(d), "bytes bom=", bom)
