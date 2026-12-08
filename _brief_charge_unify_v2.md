# Brief v2：集氣射擊外觀統一（淨係新）— 已吸收金魚 A 全部 P0/P1

## 目標（一句）
遊戲入面「集氣中」同「集氣射擊」只保留 fxpack 新效果；集氣射擊**彈體外觀**改到同 `prototype/fx-gallery.html` 樣板嗰個集氣炮彈本體一致（**CSS 近似**，見 P0-1/2 嘅明確取捨）。

## 明確取捨（金魚 A P0-1 / P0-2 — 唔准即場揀）
- 樣板 `.bolt` 係 **5 層複合**（`fx-gallery.html:81-97` 定義、`:207-221` `makeBolt()` 內嵌 `tl / sl b / sl a / bd / cr`），集氣炮卡係 `makeBolt(124×30)`（`:654`）
- 遊戲 `.proj` 只有 **3 個畫位**：element 本體（`style.css:87-89`）＋ `::before`（`:92`）＋ `::after`（`:108`）
- **取捨寫死**：走 **CSS 近似**——`bd`→`.proj.charged::before`、`tl`→`.proj.charged::after`、`cr` 併入 `::before` 嘅 radial；**`.sl` 兩條速度線捨棄**（冇位，明接受）。**唔准改 `spawnProj` 塞子元素**（P0-2：改咗就撞子彈 anchor 單，且破「機制零改」）。
- **交貨必附「樣板 selector → 落地 selector 對照表」**：`.bolt .bd → .proj.charged::before`、`.bolt .tl → .proj.charged::after`、`.cr → 併入 before（理由）`、`.sl a/b → 捨棄（理由）`。逼填，唔係就當冇交代。

## 背景（備份硬證據）
- 舊彈體 `.proj.charged`（26px 金菱形＋54px 金尾跡）＝**真正飛、真正計傷**：`game.js:1597`（spawnProj `cls:"buster charged"`）、`style.css:102/115/126`
- 新 `fxp-bolt`＝獨立 480ms 動畫（`game.js:992-1019` spawnChargeBolt），**唔跟彈體** → 畫面兩粒彈
- ⚠️ 現狀描述修正（金魚 A P2-1）：**現檔 `.fxp-bolt-bd` 核心係金**（`style.css:779-781`），只有尾 `.fxp-bolt-tl`（`:776-778`）係藍；**樣板 `.bolt .bd`（gallery:86-91）先係藍白** → 要抄嘅藍白係**樣板**，唔係現檔 fxp-bolt
- fxpack 前備份：`prototype/src/game.js.bak-fxpack-20261208`、`style.css.bak-fxpack-20261208`（舊 CSS 行號同現檔一致）

## 要做

### 1. 彈體換樣（**只准寫喺 `.proj.charged` 覆寫，唔准掂 base**）
- ⚠️ **P0-4（最陰險）**：`style.css:92` 嘅 `.proj::before` 係 **buster/cannon/wide/bomb/spread/charged 全部彈種共用**，`:108` 嘅 `::after` 同理；charged 只有 `:126 .proj.charged::before { filter… }` 一條 override。**改咗 base 所有彈即刻變樣，測試唔會紅（冇測試驗外觀）、遊戲靜靜壞** → 一切新屬性必須寫喺 `.proj.charged::before` / `.proj.charged::after` / `.proj.charged`（本體）。
- **尺寸釘死（P1-3）**：**沿用現有 26×26 基準**（`style.css:102`）＋尾長 ≤54px —— **唔准抄樣板 124×30**（會橫跨兩格遮鄰格）、唔准抄 summary 88×27。比例要貼近樣板但以「唔超一格」為硬線。
- 普通攻擊 `.proj`（未集氣）**零改動**。

### 2. 刪獨立光束＋槍口火光（P1-2：連根拔）
- `game.js:1598` **整行刪**（嗰行同時有 `fx("集氣!", …)` 同 `spawnChargeBolt(…)`，只刪一半會留空呼叫）
- **成個 `spawnChargeBolt` 函數本體（992-1019）＋ `BOLT_MAX`／`boltActive` 兩個 var（991）一併刪**（全 repo 只呢一個 call，金魚 A 已 grep 證實）——唔係就留 dead code
- CSS：`.fxp-bolt`／`.fxp-bolt-tl`／`.fxp-bolt-bd`（`style.css:774-781`）＋ `.fxp-mflash`（`:771-773`）**一併刪**（P0-3：唔刪嘅話「建立點=0」驗收永遠過唔到）
- 措辭更正（P2-2）：刪閃光係**美觀決定**——flash 係純視覺 220ms，`busterUntil` 冷卻係同步設（`:1601`），**flash 根本唔 gate 出手**，唔好當效能事實

### 3. 刪舊集氣視覺
- `#chg-ring` 全套三處：建 element（**247-251**，P2-5 行號更正）、per-frame 設值（**361-370**）、CSS（`style.css:137-145`）——金魚 A 已 grep 證實冇第四處
- `.cell.charge` 嘅 `animation: chgPulse`（`style.css:135`）＋ `@keyframes chgPulse`（`:150-151`）
  - ⚠️ **P1-1 講明**：**class 本身同 JS toggle（`game.js:354`）保留**（round-07:87-91 assert 數目）→ 刪 animation 待集氣格**冇黃光脈動**，視覺上剩返藍粒子＋文字——**呢個就係主人要嘅「淨係新」，唔係 bug**
- 「集氣!」浮字已喺步驟 2 整行刪走（同 `spawnChargeBolt` 同行）

### 4. 保留（新效果 ＋ 測試依賴）
- 藍粒子 `fxChargeEmit`（944-957）＋呼叫（371、986-988）
- ready 核／環 `fxChargeShowReady`／`fxChargeHideReady`（959-977）＋ `.fxp-cuready-*` CSS —— **佢哋嘅位置對位歸 muzzle anchor 單（brief v3 P1-3），本單只管刪舊、唔准改佢哋嘅座標**
- `#charge-tip` 文字（435-441、CSS:177）—— round-07 assert 內容
- `.cell.charge` class 本身
- `fx()` 函數本身（**簽名絕對唔准動**——muzzle anchor 單要加第 5 參 dy，本單先做會撞；見次序）

## 次序（金魚 B P1-7）
**muzzle anchor 單（brief v3）先行，本單後行。** 本單執行時：
- 所有定位**用精確字串錨點 replace**，**唔准信行號**（v3 會令行號漂移；count==1 斷言）
- 本單**不准改 `fx()` 签名**、不准動 `placeProj`／`spawnBreak`／`spawnSlash`

## 唔做咩
- 唔改命中判定、傷害、`state()`、任何測試斷言值
- 唔改 `cellXY`／`placeProj`／`fx()` 签名（v3 範圍）
- 唔掂 `ego/` 任何檔
- 唔掂 `.proj::before`／`::after` base 規則（`:92`／`:108`）

## 成功點驗（交貨必附實際數字）
1. `ego/run4.py` → **72/72 FAIL=[]**（round-07 係主考場）
2. 實機（ego-shim）：
   - 集氣中＝藍粒子＋`#charge-tip` 文字，**冇青色進度環、冇黃光脈動**
   - ready＝core＋halo 呼吸，**冇金黃 100% 環**
   - 發射＝**只有一粒彈（新外觀）**，冇第二條光束、冇槍口閃光、冇「集氣!」浮字
   - **普通攻擊彈外觀零變化**（同改前截圖對比）——P0-4 專項驗
3. grep 歸零（**只計 `src/game.js` 嘅建立點**＋`src/style.css` 嘅定義段）：
   - `spawnChargeBolt`／`BOLT_MAX`／`boltActive` → 0
   - `fxp-bolt`／`fxp-mflash`（JS＋CSS）→ 0
   - `"集氣!"` → 0；`chgPulse`（JS＋CSS）→ 0
   - `chg-ring`／`chgRing` → 0（JS＋CSS）
   - 既有計數不變：`grep -c 'fxClearAll()'` = 4、`hurtPlayer` 行數不變
4. **樣板 selector → 落地 selector 對照表**（見上，必附）
5. build 兩步 `gate=OK` 且 build/index/server three_way sha 一致
6. 編碼：game.js／style.css **無 BOM、全 CRLF、bareLF=0**；Python 改檔顯式 `newline=""`
7. **fps 唔在驗收範圍**（P2-3：`ego/_fps_*` 用 `'proj charged'` 合成彈做基準，本單換樣會令 draw cost 變，前後唔可比）；**彈體變闊後鼻尖會早於中心到敵——純視覺、唔影響傷害，屬預期**（P2-4）
