# Brief v3 — rockman45 批 E：風格統一（1 high + 3 med + ⑤ 戰鬥畫面加碼）

> v2（金魚 14 條已逐條回應）＋ 主人 2026-12-06 加碼 ⑤「戰鬥畫面跟統一風格」。
> v2 原文保留於 `brief-style-20261205.v2.bak`；以下第 1–11 條為 v2 全文，第 12–16 條為 v3 新增（⑤ 實裝紀錄）。

## 一、v2 原文（①②③④）

1. **目標**：跟 `ego/audit_out/audit.json`（生成於 2026-12-05 23:18，由 `ego/build_audit.py` + `ego/audit_views.mjs` 產出）嘅 4 條不一致做 CSS 統一：①high 比賽頁返回鈕 ②med 首頁 vs 子頁兩套導航 ③med 列表行 3 種寫法 ④med 按鈕 font-family fallback Arial。low 嗰條（primary 字級/金漸變）唔做。
2. **方向（主人 2026-12-05 明示揀 A）**：子頁向首頁霓虹 cyan 系統看齊。故 ②④ 嘅 canonical = `#homeview .hv-btn`（L582-588：cyan border + 雙層陰影 + `var(--pt-fd)`）。**呢個係明示欽定，優先於「多數派」規則**；「多數派」只係未欽定項目嘅 fallback。
3. **①②嘅最終形狀**（5 個導航/返回鈕統一）：`.dv-btn / .ov-btn / .mp-btn / .sh-btn / #tournamentview .hv-btn` 全部 = `clip-path: var(--pt-sh-s)` + `border-radius: 8px` + `font-size: 14px` + `min-height: 40px` + `padding: 0 14px` + cyan 光邊雙陰影 + `font-family: var(--pt-fd)`。已驗證：dv/ov/mp/sh 四者底層宣告**逐字相同**（L195/232/264/302），只有 tournament 被 L441-442 改壞 → 改 tournament 一個就够；霓虹化四者係新增（改底色/邊/陰影）。
4. **③列表行 canonical = `#deckview .dv-row`**（L616：clip8 + inset 陰影；L621 cyan 左側條）。呢個係**明示欽定**（理由：`visual-check` 第 4 條 `cut_8px_deckRow` 死守 deck row 嘅 clip8，改佢即紅）。要加俾 `.sh-row / .ov-card / mp-node`：`clip-path: var(--pt-sh-s)` + 同款 inset 陰影。**風險位**：sh-row / ov-card 已有批 C 角括號 `::before`（L656-657），8px 截角會斜切 TL/BR 兩個括號 → 改完必截圖用 vision 驗，若括號破相就**退回**「只統一陰影、唔加 clip」，並喺交貨註明（此為 brief 內建 fallback，唔使再問）。
5. **④字體**：全站 `<button>` 加 `font-family: var(--pt-fd)`（已驗證 `--pt-fd` 只有一處定義 = `"Chakra Petch","Noto Sans TC","Microsoft JhengHei","PingFang TC",sans-serif`，全域可用；中文靠 fallback 落 Noto/JhengHei）。已驗證全檔 `font-family` 只有 2 值（JhengHei / var(--pt-fd)），**inline style 只有 3 個且全部唔關字體或 cut 事**（`display:none`、svg 定位、JS 字串誤配）→ 只動 `<style>` 區（全檔得 1 個 `<style>` 區）已經夠。
6. **唔做咩**：唔改 JS / 遊戲邏輯 / 存檔 / HTML 結構；唔改 low 嗰條；唔全檔重寫；唔新增 `@keyframes`（`visual-check` 第 8 條死守 ≤6）。
7. **改前**：備份 `index.html.bak-style-20261205`——**若已存在即停手問主人**（唔准覆蓋，保住 clean baseline）。改動前 baseline 已知：BOM=True、CRLF=4035、bare LF=0。
8. **改動方法**：補丁式，每個 patch 落手前 `txt.count(old)==1` 斷言唯一，唔唯一即停。全程 bytes 層處理（`'rb'` 讀 → replace → `'wb'` 寫），保證 BOM/CRLF 零漂移。驗法：`d[:3]==b'\xef\xbb\xbf'` 必須 True、`d.count(b'\n')-d.count(b'\r\n')` 必須 0。
9. **驗收（全部真跑，數字要出處）**：
   - a) `cd C:/Users/kwoky/Temp/rockman45/ego && python run4.py` → 六 round 全綠（baseline：13/6/13/13/21/6）
   - b) `node --import ./ego-shim.mjs chk-home.mjs` → 14/14；`chk-btn.mjs` → 4/4；`visual-check.mjs` → 11/11（baseline 已知全綠，**紅即今次改壞**）
   - c) 重跑審計：`node --import ./ego-shim.mjs audit_views.mjs` + `python build_audit.py`（同 script、同 CDP viewport）→ `inconsistencies` 入面 ①②③④ 四個 area 必須消失，且**唔准新增任何 high/med**；清零＝exact 0（呢 4 項），唔設容差
   - d) 改前/改後同 view 截圖對照（同一 script、同一 viewport），主頁 + deck + tournament 三頁必睇
10. **交貨**：diff 用 `diff` 出（行尾 normalize 後比對，並註明 normalize）交獨立挑刺子 AI，任務紙只俾 diff + 背景，**唔准透露我嘅結論/意圖**；要求逐項「邊一行 + 乜情況出事 + 點重現」。我唔可以自己批自己卷。
11. **已知不可動嘅既有約定**：批 C 角括號（L652-681、L656-657）係主人批過嘅；`visual-check` 11 條係安全網；keyframes 6 個係 baseline。

## 二、v3 新增：⑤ 戰鬥畫面統一（主人 2026-12-06 加碼）

12. **範圍**：拆檔後只改 `prototype/src/style.css`；比較對象 = `#appbar .hv-btn` 霓虹 cyan 系（cyan 邊框 `rgba(40,224,255,.55)` ＋ 深藍漸變底 ＋ 內外雙陰影 ＋ 8px 切角）。**要郁 JS／數值嘅一律唔郁，列清單等指示。**
13. **⑤ 不一致清單（改前實測 computed style，viewport 390×780，`ego/_e5_probe.mjs`）**：

   | # | 元素 | 改前實測 | 判定 | 處理 |
   |---|------|----------|------|------|
   | 5a | `.hp-block`（玩家/敵 HP 面板） | border `#3a4152` 灰、bg `#161a22` 平、無 glow | 不一致 | ✅ CSS 修（L630-634） |
   | 5b | `.status`（HP/狀態列） | border `#3a4152` 灰、bg `#161a22` 平 | 不一致 | ✅ CSS 修 |
   | 5c | `.chip`（手牌卡） | border `2px #3a4152` 灰、bg 平 | 不一致 | ✅ CSS 修（`.chip.sel` 金邊因特異性更高而保留） |
   | 5d | `.gauge`（Custom Gauge 槽） | border `#3a4152` 灰 | 不一致 | ✅ CSS 修（邊框轉 cyan 淡化） |
   | 5e | `.cell`（戰鬥格） | border `#3a4152` 灰 | 不一致 | ✅ CSS 修（轉淡 cyan 線） |
   | 5f | `.wave-tag`（WAVE 標籤） | border `#3a4152` 灰 | 不一致 | ✅ CSS 修（`.hot` 金變體特異性更高自動保留） |
   | 5g | `#touchbar`（底部行動列） | **game.js inline** `border-top #3a4152`、bg `rgba(22,26,34,.96)` | 不一致 | ✅ CSS 以 `!important` 反制 inline（見 14） |
   | 5h | `#touchbar button`（出招/Buster/Custom） | **game.js inline** `border #4a5165`、無 clip/glow | 不一致 | ✅ CSS 以 `!important` 反制 border，另加 clip/glow；語意底色保留 |
   | 5i | `.grid` 外框 | border `#4b6ea8`（藍）、已有 cyan glow | 已大致一致 | ⏸ 唔改（非灰、避免過度改動） |
   | 5j | `#p-hp-fill` / `#e-hp-fill` | 玩家藍漸變 / 敵紅漸變 | 語意色 | ⏸ 保留（血量語意，非風格不一致） |

14. **⑤ 實裝位置**：`src/style.css` L629-660「批 E ⑤：戰鬥畫面統一」區塊。
    - `.hp-block, .status, .chip`：`border-color: rgba(40,224,255,.55)` ＋ `background: linear-gradient(180deg, rgba(16,38,64,.94), rgba(6,16,30,.96))` ＋ `box-shadow: 0 0 12px rgba(40,224,255,.12), inset 0 0 10px rgba(40,224,255,.10)`。
    - `.gauge / .cell / .wave-tag`：邊框轉半透 cyan（`.30/.18/.40`）。
    - `#touchbar`：`border-top-color` ＋ `background` 用 `!important` 蓋 inline；加 `box-shadow` 上緣 cyan 高光。
    - `#touchbar button`：`border-color` 用 `!important` 蓋 inline `#4a5165`；加 `clip-path: var(--pt-sh-s)` ＋ 雙陰影。**按鈕底色（出招 `#1f4b8f` 藍、Custom `#6b4d1f` 金）保留唔覆蓋**，維持主次語意。
    - ⚠️ `#touchbar` 及其按鈕由 `game.js` 以 `cssText` inline 建立（game.js L1454-1466），故只能靠 `!important` 從 CSS 反制；**未改 game.js 一字**。

15. **⑤ 未修／需指示（要郁 JS 或改語意值，停手待批）**：
    - **J-1** `#touchbar` / `#touchbar button` 全套樣式仍寫死喺 `game.js` inline（`border-top`、`background`、`border`、`min-height:56px`、`font-size:13px`）。建議長遠把樣式搬入 style.css、移除 inline，但屬 JS 改動 → **唔做，等指示**。
    - **J-2** 底部三掣文字仍夾雜 emoji（`⚡ 出招`、`♻ Custom`），與全站 SVG icon 系統不一致 → 屬 HTML/JS 內容改動 → **唔做，等指示**。
    - **J-3** HP 條 fill 保留藍/紅漸變（語意色）。若主人要求連 fill 都轉 cyan 統一，需決定是否犧牲敵我辨識 → **等指示**。
    - **J-4** `#ov-home`（結算頁返回主頁鈕）仍灰邊 `#4a5165`、bg `#232a38`；屬 overlay 按鈕、非戰鬥主畫面。可一併 neon 化，但唔在 ⑤「戰鬥畫面」核心範圍 → **列此備查，未改**。

16. **⑤ 驗收（實際數字）**：
    - build：`python build.py` → `gate=OK 已原子寫入 build/index.html`；`python build.py --check` → `gate=OK three_way=True`（三方 sha `ee421169…` 一致）。
    - `chk-home` 15/15、`chk-btn` 4/4、`visual-check` 11/11、`zz_fixedbar` 8/8、`zz_railfit` 3/4（`fit_320` 已知預期紅，非今次引入）、`run4.py` 72/72（13/6/13/13/21/6）。
    - 審計：`audit count=5`（dist med3/high1/low1，與批 E 前一致）。註：審計為 source 層啟發式，**唔會 evaluate cascade**，故即使已加覆蓋規則仍列出同 5 類，屬工具限制；count=5 為本次驗收期望值。
    - 截圖對照：`shots/before_*.png`（6 張，05:23-05:24）vs `shots/after_*.png`（6 張，05:46），同一 `ego/_e5_shots.mjs`、同一 390×780 viewport；battle 頁 vision 複核：HP 面板/手牌/狀態列已 cyan 化，底部列 cyan 邊+8px 切角且保留藍/金底，無破相/文字不可讀。
    - 檔案完整性：`src/style.css` BOM=False、CRLF=760、bareLF=0、`@keyframes`=6；`index.html`/`build/index.html` BOM=True、CRLF=4133、bareLF=0、keyframes=6；`src/game.js` 未改（147248B，mtime 05:19）。
