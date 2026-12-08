# -*- coding: utf-8 -*-
import json, os

OUT = r"C:\Users\kwoky\Temp\rockman45\ego\audit_out"
tok = json.load(open(os.path.join(OUT, "tokens_raw.json"), encoding="utf-8"))
rm = json.load(open(os.path.join(OUT, "raw_measure.json"), encoding="utf-8"))
rx = json.load(open(os.path.join(OUT, "raw_extra.json"), encoding="utf-8"))

def vals(lst):
    seen = []; out = []
    for x in lst:
        v = x["value"] if isinstance(x, dict) else x
        if v not in seen:
            seen.append(v); out.append(v)
    return out

colors = [x["value"] for x in tok["colors_hex"]] + [x["value"] for x in tok["colors_func"]]
tokens = {
    "colors": vals([{"value": c} for c in colors]),
    "shadows": vals(tok["shadows"]),
    "clips": vals(tok["clips"]),
    "radii": vals(tok["radii"]),
    "fonts": vals(tok["fonts"]),
    "sizes": vals(tok["sizes"]),
    "keyframes": tok["keyframes"],
    "animations": vals(tok["animations"]),
    "paddings": vals(tok["paddings"]),
    "gaps": vals(tok["gaps"]),
}

def compact(e):
    if e.get("missing") or e.get("error"):
        return {"sel": e.get("sel"), "missing": True}
    bgimg = e.get("backgroundImage", "none")
    bgcol = e.get("backgroundColor", "")
    bg = bgimg if bgimg and bgimg != "none" else bgcol
    border = "%s %s %s" % (e.get("borderTopWidth"), e.get("borderTopStyle"), e.get("borderTopColor"))
    radius = "%s %s %s %s" % (e.get("borderTopLeftRadius"), e.get("borderTopRightRadius"),
                              e.get("borderBottomRightRadius"), e.get("borderBottomLeftRadius"))
    pad = "%s %s %s %s" % (e.get("paddingTop"), e.get("paddingRight"), e.get("paddingBottom"), e.get("paddingLeft"))
    return {
        "sel": e["sel"],
        "bg": bg,
        "color": e.get("color"),
        "shadow": e.get("boxShadow"),
        "clip": e.get("clipPath"),
        "fs": e.get("fontSize"),
        "ff": e.get("fontFamily"),
        "border": border,
        "radius": radius,
        "pad": pad,
        "gap": e.get("gap"),
        "minH": e.get("minHeight"),
        "opacity": e.get("opacity"),
        "rect": e.get("rect"),
    }

elements = {}
for view, arr in rm["elements"].items():
    elements[view] = [compact(e) for e in arr]

# merge extra views (opp, map)
for view, arr in rx["elements"].items():
    elements[view] = [compact(e) for e in arr]

screenshots = rm["screenshots"] + rx["shots"]

inconsistencies = [
    {
        "area": "建設性：主要導航/返回按鈕（home 主選單 hv-btn vs 各子頁 dv/ov/mp/sh-btn）",
        "expect": "同一『導航按鈕』語彙：home .hv-btn = clip 8px、border rgba(40,224,255,.55)、box-shadow 0 0 12px cyan + inset、背景深navy漸變、Chakra Petch、fs11",
        "actual": "子頁按鈕 = 平面 bg #232a38、border #4a5165、無陰影、Arial、fs14；home 用霓虹 cyan 系統，子頁用舊平面系統，兩套並存",
        "where": "#homeview .hv-btn index.html:582-588（#hv-map/#hv-deck 實測） vs #deckview .dv-btn:195 / #oppview .ov-btn:232 / #mapview .mp-btn:264 / #shopview .sh-btn:302",
        "severity": "med",
        "_ev": {"home_bg": "linear-gradient(rgba(16,38,64,.94),rgba(6,16,30,.96))", "home_border": "rgba(40,224,255,0.55)", "home_shadow": "rgba(40,224,255,0.12) 0 0 12px, inset rgba(40,224,255,0.1) 0 0 10px", "home_ff": "Chakra Petch / fs11", "sub_bg": "rgb(35,42,56)", "sub_border": "rgb(74,81,101)", "sub_shadow": "none", "sub_ff": "Arial / fs14"}
    },
    {
        "area": "比賽頁返回鈕 #tournamentview .hv-btn vs 其他子頁返回鈕",
        "expect": "與 deck/opp/map/shop 返回鈕一致：clip-path 8px 切角、border-radius 8px、font-size 14px、min-height 40px、padding 0 14px",
        "actual": "clip-path: none、border-radius 10px、font-size 16px、min-height 50px、padding 0（重用 .hv-btn 但被 #tournamentview 專屬規則改成另一套外觀）",
        "where": "#tournamentview .hv-btn index.html:441-442；對照 .dv-btn:195 / .ov-btn:232 / .mp-btn:264",
        "severity": "high",
        "_ev": {"clip": "none", "radius": "10px", "fs": "16px", "minH": "50px", "sibling_clip": "polygon(8px...)", "sibling_radius": "8px", "sibling_fs": "14px", "sibling_minH": "40px"}
    },
    {
        "area": "列表行/卡片容器（deck .dv-row / shop .sh-row / opp .ov-card / map .mp-node）",
        "expect": "同為一列式卡片容器，應統一 cut / 陰影處理",
        "actual": "3 種寫法：deck = clip 8px + inset 陰影；opp/map = clip none + 有陰影；shop = clip none + 無陰影",
        "where": "#deckview .dv-row:210,616-620（clip polygon8 + inset shadow） / #shopview .sh-row:308-310（clip none, shadow none） / #oppview .ov-card:237-239 + :657 / #mapview .mp-node:268-269",
        "severity": "med",
        "_ev": {"deck": {"clip": "polygon(8px...)", "shadow": "inset..."}, "opp": {"clip": "none", "shadow": "yes"}, "map": {"clip": "none", "shadow": "yes"}, "shop": {"clip": "none", "shadow": "none"}}
    },
    {
        "area": "按鈕字體（全站 <button> vs 首頁 hv-btn）",
        "expect": "按鈕文字用設計字體 --pt-fd（Chakra Petch / Noto Sans TC）或至少繼承 body（Microsoft JhengHei）",
        "actual": "只有 #homeview .hv-btn 明確設 font-family: var(--pt-fd)；其餘全部 <button> 無 font-family 亦無 font:inherit，fallback 到 Chrome UA 預設 Arial",
        "where": "全站 button 無 font-family:inherit（grep 無命中）；#homeview .hv-btn:583 有 var(--pt-fd)；#dv-btn/#ov-btn/#mp-btn/#sh-btn/#sh-act/.tv-act button/#tournamentview .hv-btn 實測 fontFamily = Arial",
        "severity": "med",
        "_ev": {"home_hv_btn": "Chakra Petch", "dv_btn": "Arial", "ov_btn": "Arial", "mp_btn": "Arial", "sh_btn": "Arial", "sh_act": "Arial", "tv_act": "Arial", "tourney_hv_btn": "Arial"}
    },
    {
        "area": "主要動作/CTA 按鈕（primary）font-size 與底色",
        "expect": "同屬 primary 動作鈕，字級與色票應一致",
        "actual": "字級 13/14/15/17 跳（sh-act 13、tv-act 14、mp-go 15、home primary 17）；底色 home primary 金色漸變 (#ffd24a→#ff8a1e) vs 其餘純藍 #1f4b8f",
        "where": "#homeview .hv-btn.primary:416-419 / #shopview .sh-act:315 / #tv-body .tv-act button.primary:452-454 / #mapview .mp-go:277-279",
        "severity": "low",
        "_ev": {"home_primary": {"bg": "linear-gradient(135deg,#ffd24a,#ff8a1e)", "fs": "17px"}, "sh_act": {"bg": "#1f4b8f", "fs": "13px"}, "tv_act_primary": {"bg": "#1f4b8f", "fs": "14px"}, "mp_go": {"bg": "#1f4b8f", "fs": "15px"}}
    },
]

from collections import Counter
sev = Counter(i["severity"] for i in inconsistencies)

summary = (
    "全站風格審計（7 views：home/deck/shop/tournament/battle/opp/map）實測 computed style。"
    "底層高度一致：共用 --pt-cut-s:8px 切角、#232a38 中層按鈕底、#4a5165 邊、8px/6px 圓角、"
    "卡片 #161a22、cyan #28e0ff / --pt-cyan 主色、12 種 font-size；同類元素大多對齊。"
    "主要問題集中在兩處：(1) 首頁霓虹按鈕系統與子頁平面按鈕系統並存（同一『導航按鈕』語彙兩套外觀）；"
    "(2) 比賽頁返回鈕 #tournamentview .hv-btn 重用 .hv-btn 類名卻被改成 clip:none / radius 10 / fs16 / minH50，"
    "與其餘子頁返回鈕（clip 8 / radius 8 / fs14 / minH40）明顯不同。"
    "另有列表行 cut/陰影 3 種寫法（deck/opp/map/shop 不一致）、全站 button 無 font-family 導致非首頁按鈕 fallback Arial、"
    "primary 動作鈕字級 13/14/15/17 跳及金漸變 vs 純藍。共 %d 條 inconsistencies（high %d / med %d / low %d）。"
) % (len(inconsistencies), sev.get("high",0), sev.get("med",0), sev.get("low",0))

audit = {
    "tokens": tokens,
    "elements": elements,
    "inconsistencies": inconsistencies,
    "screenshots": screenshots,
    "summary": summary,
    "_meta": {
        "source": "C:/Users/kwoky/Temp/rockman45/prototype/index.html",
        "views": ["home", "deck", "shop", "tournament", "battle", "opp", "map"],
        "style_blocks": tok["meta"]["style_blocks"],
        "unique_hex": tok["meta"]["unique_hex"],
        "unique_shadows": tok["meta"]["unique_shadows"],
        "severity_dist": dict(sev),
        "inconsistency_count": len(inconsistencies),
        "read_only": True,
    },
}
out = json.dumps(audit, ensure_ascii=False, indent=2)
open(os.path.join(OUT, "audit.json"), "w", encoding="utf-8").write(out)
print("WROTE audit.json bytes=", len(out.encode("utf-8")))
print("count=", len(inconsistencies), "dist=", dict(sev))
print("views=", list(elements.keys()))
print("shots=", len(screenshots))
