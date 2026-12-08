# Brief v1：集氣射擊外觀統一（淨係新）

## 目標（一句）
遊戲入面「集氣中」同「集氣射擊」只保留 fxpack 新效果；集氣射擊嘅**彈體外觀**改到同 `prototype/fx-gallery.html` 樣板入面嗰個集氣炮彈本體一致。

## 背景（已查證，有備份硬證據）
- 舊彈體 `.proj.charged`（26px 金菱形＋54px 金尾跡）＝**真正飛、真正計傷**嗰粒：`game.js:1597`（spawnProj `cls:"buster charged"`）、`style.css:102/115/126`
- 新 `fxp-bolt`（藍白錐形光束，`.fxp-bolt-tl` 尾＋`.fxp-bolt-bd` 六角核）＝fxpack 加嘅**獨立 480ms 動畫**：`game.js:992-1019`（spawnChargeBolt），**唔跟彈體位置** → 畫面同時有兩粒彈（一金一藍白），傷害只計金嗰粒
- 主人指示原文：「總之我要改到同特效選擇器嗰個集氣射擊一樣」＝彈體外觀要抄 fx-gallery.html 樣板嗰個集氣炮彈本體 selector 嘅屬性
- fxpack 前備份完好：`prototype/src/game.js.bak-fxpack-20261208`、`style.css.bak-fxpack-20261208`（舊 CSS 行號同現檔一致）

## 要做
1. **彈體換樣**：`.proj.charged` 嘅 CSS（連 `::before`／`::after`）改成 fx-gallery.html 集氣炮彈本體 selector 嘅屬性（形狀／色／濾鏡／尾跡）——第一步先讀樣板攞準 selector 同屬性。**機制零改**：`spawnProj`／`stepProjs`／`placeProj`／`hurtEnemy`／命中判定／傷害一律唔准動，只換外觀。
2. **刪獨立光束**：`spawnChargeBolt`（game.js:992-1019）唔再創建 `fxp-bolt`／`fxp-bolt-tl`／`fxp-bolt-bd`／`fxp-mflash`（槍口火光）——彈本體已經係嗰個樣，主人亦講過「集氣炮發射唔要有閃光，會搞慢攻擊時間」。
3. **刪舊集氣視覺**：
   - `#chg-ring` 全套三處：建 element（game.js:247-250）、per-frame 設 `--chg-pct/--chg-col`（361-369）、CSS（style.css:137-145）
   - `.cell.charge` 嘅 `animation: chgPulse`（style.css:135）＋ `@keyframes chgPulse`（150-151）——⚠️ **class 同 JS toggle（game.js:354）必須保留**，`ego/round-07.mjs:87-91` assert `.cell.charge` 數目
   - 「集氣!」浮字一句（game.js:1598 嘅 `fx("集氣!", ...)` call；`fx()` 函數本身唔准動）
4. **保留（新效果 ＋ 測試依賴）**：
   - 藍粒子向心收集 `fxChargeEmit`（944-957）＋呼叫點（371、986-988）
   - ready 核／環 `fxChargeShowReady`／`fxChargeHideReady`（959-977）＋ CSS `.fxp-cuready-*`
   - `#charge-tip` 文字（game.js:435-441、style.css:177）——`round-07.mjs:90-91` assert 內容，唔准刪
   - `.cell.charge` class 本身（只刪 animation）

## 唔做咩
- 唔改命中判定、傷害、`state()`、任何測試斷言值
- 唔改 `cellXY`（會爆 `round-06.mjs:73/91` 像素斷言）
- 唔改子彈 Y 出擊點偏移（另一單量度完成未拍板，分開做）
- 唔動 `spawnRing`／`spawnSpark`（命中效果，唔屬集氣鏈）
- 唔掂 `ego/` 下任何檔

## 成功點驗（交貨必附實際數字）
- `ego/run4.py` → 72/72 FAIL=[]
- 實機（ego-shim）：集氣中＝藍粒子＋脈動 class，**冇青色進度環**；ready＝核＋呼吸環，**冇金黃 100% 環**；發射＝**只有一粒彈（新外觀）**，冇第二條光束、冇槍口閃光
- grep 驗證歸零：`fxp-bolt` 建立點=0、`chg-ring` 建立點=0、`"集氣!"`=0、`chgPulse` animation=0；`grep -c 'fxClearAll()'` 等既有計數唔變
- build 兩步：`_rebuild.py` → `build.py`，印 `[build] gate=OK` 且 build/index/server three_way sha 一致
- 編碼：game.js/style.css **無 BOM、全 CRLF、bareLF=0**（index.html 有 BOM 保持）

## 附註
- fx-gallery.html 樣板具體 selector／屬性我未讀過——**實裝者第一步自行對照抄**，抄完要喺報告入面列出「樣板 selector → 落地 selector」對照
