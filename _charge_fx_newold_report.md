# 「集氣中」／「集氣射擊」新舊視覺對照 ＋ 刪除清單（摸底報告）

- 報告日期：2026-12-08
- 摸底對象：`prototype/src/game.js`（4,183 行 / 201,943B）、`prototype/src/style.css`（939 行 / 59,931B）、`prototype/src/index.mid.html`
- 證據基準：`_apply_fxpack.py`（24,734B，mtime 12-08 02:33）、備份 `src/game.js.bak-fxpack-20261208`（176,792B）、`src/style.css.bak-fxpack-20261208`（56,370B）
- **本報告只讀不寫遊戲檔**；行號係「2026-12-08 21:5x 現檔」狀態，實際施工請用字串錨點，唔好信行號（muzzle v4 之後行號會漂）。

---

## 0. 一句結論

「集氣中」畫面上有 **2 套**並存；「集氣射擊」有 **4 層**並存。

但唔可以一刀切「刪舊」——因為**舊嘅 `.proj.charged` 係真正飛、真正計 40 傷嘅彈體**，刪咗就冇彈；而 fxpack 新加嘅 `fxp-bolt` 只係一條 480ms 純視覺光束，唔跟彈、唔計傷。所以「淨係要新」嘅正確落法係：**刪走多餘圖層（環、脈動、槍口閃、光束、浮字），再將真彈 `.proj.charged` 換成新樣**。呢個取捨一定要喺 brief 寫死，唔可以留返畀施工者即場揀。

另外：14:21 其實已經寫好 `_brief_charge_unify_v2.md`（方案齊全，連 P0/P1 都吸收咗），但**未執行**——現檔仍然 4 層全在，`game.js:1709` 仍然 call `spawnChargeBolt`。呢份報告可以當佢嘅「現況實測版」。

---

## 1. 源頭驗證（拆解上一手三個疑點）

### 1.1 fxpack 到底改咗咩？——有，而且明文可見

`_apply_fxpack.py` grep `charge|bolt|chargeup` **唔係空**，命中如下：

| script 行 | 內容 |
|---|---|
| 73-74 | `FX_MAX` / `fxParts` 新增 `chargeup: 26` 粒子池 |
| 106 | `fxClearAll()` 內加 `fxChargeHideReady();` |
| 246-330 | 新增 `fxChargeEmit` / `fxChargeShowReady` / `fxChargeHideReady` / `fxChargeUpdate`，以及 `BOLT_MAX` / `spawnChargeBolt` |
| 368-370 | 改 `fireBuster` 嗰行：`if (useCharged) fx("集氣!")` → `{ fx("集氣!"); spawnChargeBolt(...) }`（**只加唔換**，所以舊浮字留低） |
| 378 | render loop 加 `fxChargeUpdate(Date.now())` |
| 440-448 | 新增 CSS `.fxp-bolt` / `.fxp-bolt-tl` / `.fxp-bolt-bd` |

### 1.2 備份到底有冇 `bolt` / `chargeup`？——冇，係真冇

```
style.css.bak-fxpack-20261208 : fxp-bolt / chargeup / fxCharge / fxp-cuready → 0 命中
game.js.bak-fxpack-20261208   : fxp-bolt / chargeup / fxCharge             → 0 命中
（備份只有舊嘢：L135 .cell.charge、L137-145 #chg-ring、L150 chgPulse、L247/249 建 ring、L361 更新 ring）
```

→ **上一手「grep 攬唔到」係假陰性**（大機會 grep 錯檔／錯目錄，例如搵咗 `prototype/game.js` 單檔而非 `prototype/src/game.js`，或者 pattern 帶咗 shell 問題）。以備份為準：`.fxp-bolt` 同全部 `fxCharge*` **100% 係 02:32 fxpack 新加**，唔存在「幾時偷偷入檔」。

### 1.3 點解「diff 備份 vs 現況 charge/bolt 行係空」？

因為備份係 **02:32 之前**，而現檔 `style.css` mtime 係 **10:49**（之後仲有 player-death FX 改過），`game.js` 亦被 muzzle v4（14:37）改過。用行號 diff 一定對唔上；而且 fxpack 嘅改動係「**喺檔尾 append 一大段 CSS**」＋「**中間插函數**」，`diff` 預設 context 細嘅話好易只見到大量位移而唔見實質 +/- 行。**結論：diff 方法唔可靠，以 selector／函數名 grep 為準。**

---

## 2. 新舊對照表

### 2.1 「集氣中」（chargeStart → 1.5s）

| # | 圖層 | 新/舊 | 代碼位置（現檔） | 觸發 | 實際視覺 | 去留 |
|---|---|---|---|---|---|---|
| 1 | `.cell.charge` + `@keyframes chgPulse` | **舊** | CSS `135`、`150-151`；JS toggle `356` | 每幀 `Date.now()-chargeStart < CHARGE_MS` | 玩家格金色內陰影 0.45s 脈動 | **刪 animation**，`class` 本體保留（測試要） |
| 2 | `#chg-ring` conic-gradient 進度環 | **舊** | CSS `137-145`；建節點 JS `247-251`；每幀更新 JS `363-371` | 每幀 | 青色圓環顯示充能 %，滿氣轉金 | **整套刪** |
| 3 | `fxChargeEmit` 藍粒子（`chargeup` 池，上限 26，每 95ms 一粒，加速吸入） | **新** | JS `1001-1015`，call site `373` / `1046`；CSS `.fxp-orb` `762` | 充能中每 95ms | 藍白小球由外吸入玩家格 | **保留** |
| 4 | `fxChargeShowReady` 核心＋光環（core 0.5 格、halo 1.5 倍，760ms 無限呼吸） | **新** | JS `1017-1037`；CSS `.fxp-cuready-core` `763-766`、`.fxp-cuready-halo` `767-770` | 充能 ≥1.5s | 金白光核＋擴散環呼吸 | **保留** |
| 5 | `#charge-tip` 文字（「⚡充能中…」／「⚡集氣完成（Z=40 傷）」／「⚡集氣完成·冷卻中」） | **舊（UI）但測試依賴** | HTML `index.mid.html:40`；CSS `177`；JS `439-444` | 每幀 | HUD 下方黃字 | **保留**（round-07 斷言文字） |
| 6 | `"集氣!"` 黃色浮字 | **舊** | JS `1709` | 每次集氣發射 | 「集氣!」彈出跳字 | **刪**（同 `spawnChargeBolt` 同一行） |

### 2.2 「集氣射擊」（useCharged 發射嗰一下）

| # | 圖層 | 新/舊 | 代碼位置（現檔） | 生命週期 | 實際視覺 | 去留 |
|---|---|---|---|---|---|---|
| 7 | `.proj.charged`（26×26 金菱形本體＋54px 金色尾跡，`--pc:#fff3a0 --tc:#ffd94a`） | **舊外觀，但係真彈** | CSS `102` / `115` / `126`；JS `1708` `spawnProj({cls:"buster charged"})` | 同普通彈一樣飛到命中 | 真正計 40 傷嗰粒彈 | **唔可以刪**；要「新」就換皮（見 §4-D1） |
| 8 | `.fxp-mflash` 槍口閃光 | **fxpack 新** | JS `1058-1062`；CSS `771-773` | 220ms，250ms 後移除 | 30px 白色爆閃 | **刪**（brief v2 P1-2 已定） |
| 9 | `.fxp-bolt` 光束（`tl` 藍尾＋`bd` 金尖） | **fxpack 新** | JS `1050-1082`（`spawnChargeBolt`）；CSS `774-781` | 480ms 獨立 WAAPI 動畫，500ms 自清 | 由炮口橫飛出畫面嘅光束 | **刪**（佢唔跟彈 → 畫面「兩粒彈」） |
| 10 | `"集氣!"` 浮字 | **舊** | JS `1709` | ~600ms | 黃字 | **刪** |
| 11 | 普通射擊 `"射擊"` 浮字 | 舊（**範圍外**） | JS `1710` `else fx("射擊"…)` | — | — | 不動（唔在本次範圍） |

### 2.3 一句总结兩者關係

```
集氣中：  [舊] 格黃脈動  +  [舊] 青色%環  +  [新] 藍粒子   → 3 層疊住
儲滿：    [舊] 100%金環（永不消失，見 §3 ⚠️）  +  [新] core/halo 呼吸
發射：    [舊] 真彈 .proj.charged  +  [新] 槍口閃  +  [新] 光束  +  [舊] "集氣!" 字  → 4 層疊住
```

---

## 3. 實測發現（順手捉到嘅嘢，施工前要知）

1. **⚠️ `#chg-ring` 嘅 `.on` class 永遠唔會移除。**
   `game.js:371` 每幀 `_ring.classList.add("on")`，全檔（grep `chg-ring`）只有 3 處：建節點（247/249）、每幀更新（363-371），**冇任何 `remove("on")` 或 toggle**。
   → 結果：**由開局第一幀起，玩家格永遠掛住一個環**；`chargeStart=0` 時 pct=0，只見到 `.13` 透明度嘅暗青軌道圈（CSS `142` 嘅 `rgba(53,214,255,.13)`）。呢個係舊環「視覺污染」嘅根源，亦解釋咗點解主人覺得「新舊疊住」特別礙眼。刪環會順手修埋呢個 bug。

2. **滿氣後格脈動會停，但環唔會。**
   `toggle("charge", …<CHARGE_MS)` 到 1.5s 變 false，黃光停；但環已 `.on`，仲會變金色 100%（`--chg-col:#ffd94a`）——同新嘅 core/halo **完全重疊**成「金環＋金光核」。

3. **`spawnChargeBolt` 只有一個 call site。**
   `grep -c spawnChargeBolt game.js` = 2（1 個定義 `1051`、1 個呼叫 `1709`）。刪函數唔會漏 call。

4. **測試紅線（重要，唔好誤刪）**
   - `ego/round-07.mjs:87-91` 斷言 `#charge-tip` 文字（「充能中」／「集氣完成」）＋ `document.querySelectorAll('.cell.charge').length >= 1 / === 0`。
     → **`#charge-tip` 同 `.cell.charge` class 必須保留**；只可以刪 CSS animation，唔可以刪 class toggle。
   - `ego/visual-check.mjs:83` 係 `keyframes.count <= 6`（**唔係 ==6**）。刪 `@keyframes chgPulse` 會變 5，**仍然 pass**；`prototype/_layout_report.json` 嗰句「count=6」係歷史記錄，唔係斷言，唔使跟。

5. **編碼**：`game.js` / `style.css` 全 CRLF、無 BOM。用 Python 改檔要 `open(..., newline="")` 並且寫入 `\r\n`，唔好留 bare LF。

---

## 4. 刪除／保留清單（施工用）

### A. 純刪（安全，唔影響機制）

| # | 檔案 | 位置（現檔行號，僅參考） | 內容 | 注意 |
|---|---|---|---|---|
| A1 | game.js | `1709` | 整行 `if (useCharged) { fx("集氣!", …); spawnChargeBolt(player.c, player.r); }` | **整行刪**，唔好只刪一半（會留空 call / 語法錯） |
| A2 | game.js | `1049-1082`（註釋 `1049` + `BOLT_MAX`/`boltActive` `1050` + 函數 `1051-1082`） | `spawnChargeBolt` 全套 | 刪完 grep `spawnChargeBolt` = 0 |
| A3 | style.css | `774-781` | `.fxp-bolt` / `.fxp-bolt-tl` / `.fxp-bolt-bd` | 三條一齊刪 |
| A4 | style.css | `771-773` | `.fxp-mflash` | — |
| A5 | game.js | `363-371` | `var _ring = $("chg-ring"); … classList.add("on")` 整段 | 連 `if (_ring) {…}` 一齊刪 |
| A6 | game.js | `247-251` | `if (!$("chg-ring")) { … appendChild(ring) }` | 刪完 `#chg-ring` 唔會再被建 |
| A7 | style.css | `136-145` | `#chg-ring` / `#chg-ring.on` / `#chg-ring::after`（連 `136` 註釋） | — |
| A8 | style.css | `135` | `.cell.charge { animation: chgPulse … }` | **只刪 animation 宣告**；`.cell.charge` 呢個 selector 本身冇其他屬性，可以整條刪（class 由 JS 加，冇 CSS 一樣存在） |
| A9 | style.css | `150-151` | `@keyframes chgPulse` | visual-check `<=6` 仍然 pass（變 5） |

> A8/A9 效果：集氣格**冇黃光脈動**，只剩藍粒子＋ready 光核＋HUD 文字——呢個就係主人講嘅「淨係新」，唔係 bug。

### B. 必須保留（測試／機制依賴）

| 項目 | 位置 | 原因 |
|---|---|---|
| `.cell.charge` class toggle | game.js `356` | round-07 `chargeCells` 斷言 |
| `#charge-tip`（HTML＋CSS＋JS 更新） | mid.html `40`、CSS `177`、JS `439-444` | round-07 `tip` 文字斷言 |
| `fxChargeEmit` / `fxChargeShowReady` / `fxChargeHideReady` / `fxChargeUpdate` | JS `1001-1048` | 新視覺本體 |
| `fxChargeUpdate` call site | JS `373`（render loop）、`858`（`fxClearAll`） | 冇咗就成個新視覺唔郁 |
| `.fxp-cuready-core` / `.fxp-cuready-halo` / `.fxp-orb` | CSS `762-770` | 新視覺樣式 |
| `.proj.charged` | CSS `102/115/126`、JS `1708` | **真正計傷彈體**，刪咗冇彈 |
| `chargeup` 粒子池 | JS `825-826`、`873`/`903-905` `collect` 分支 | 新粒子動畫 |

### C. 施工陷阱（P0/P1）

1. **P0｜A1 同 A2 必須同一批做。** 只刪函數唔刪 call → `ReferenceError`，`fireBuster` 每次集氣射擊都會拋錯，整局卡死。反之只刪 call 唔刪函數 → dead code，grep 驗收過唔到。
2. **P0｜唔准郁 `.proj::before` / `.proj::after` base（CSS `92` / `108`）。** 佢哋係 buster/cannon/wide/bomb/spread/charged **全部彈種共用**，改咗所有彈即刻變樣，而測試唔會紅（冇測試驗外觀），會靜靜壞。
3. **P1｜`fx()` 簽名唔准動。** muzzle anchor 單（v3/v4）已經加咗第 5 參 `dy`；`fxChargeShowReady` 亦已用 `playerFxDY()` 對位。今次只刪 call，唔好順手改簽名。
4. **P1｜行號會漂。** 全部用**精確字串錨點** replace，每條 assert `count == 1`。
5. **P2｜`#chg-ring` 永不 remove（§3-1）** 刪環時一併消失，唔使另外修，但 fact 要寫落報告，免得日後有人以為係新 bug。
6. **P2｜`.proj.charged` 尾跡 54px**：換皮時唔好跟樣板 124×30（會橫跨兩格遮鄰格），硬性「唔超一格」。

### D. 要主人／brief 拍板嘅決策題（唔准施工者即場揀）

- **D1｜「集氣射擊」嘅『新』究竟係邊個？**
  - 方案甲（brief v2 已定）：刪 `fxp-bolt` 光束，將真彈 `.proj.charged` **換皮**成 fx-gallery 樣板嘅藍白錐形彈（`.bolt .bd → .proj.charged::before`、`.tl → ::after`、`.cr` 併入 `::before`、`.sl` 兩條速度線捨棄）。→ 畫面只有一粒彈，係新樣。
  - 方案乙：保留 `fxp-bolt`，刪 `.proj.charged` 嘅舊樣式改成透明／細點。→ **唔建議**，因為 `fxp-bolt` 唔跟彈、唔計傷，命中時光束同彈體位置會脫節。
  - 影響：如果只做 §4-A（純刪）而唔做換皮，「集氣射擊」會變成**純舊金彈**，新視覺冇咗——同主人要求相反。

- **D2｜`#charge-tip` 黃字算唔算「舊視覺」？** 佢係舊 UI，但 round-07 斷言死。要刪就要同步改 `ego/round-07.mjs` 嘅 assertion（屬測試改動，要另開單）。

- **D3｜「集氣!」浮字刪唔刪？** brief v2 定咗刪（同 A1 同一行，順手）。如果主人想保留提示感，就要將 A1 改成只刪 `spawnChargeBolt(...)` 保留 `fx("集氣!")`——但咁就仲有一層舊視覺。

---

## 5. 交付後驗收（實際指令 ＋ 期望值）

```bash
cd C:/Users/kwoky/Temp/rockman45/prototype/src

# 1) 新加圖層歸零
grep -c "spawnChargeBolt" game.js        # 期望 0
grep -c "BOLT_MAX" game.js               # 期望 0
grep -c "fxp-bolt" style.css             # 期望 0
grep -c "fxp-mflash" style.css           # 期望 0
grep -c "chg-ring" game.js style.css     # 期望 0 / 0
grep -c "chgPulse" style.css             # 期望 0
grep -c '"集氣!"' game.js                # 期望 0（若 D3 揀保留則為 1）

# 2) 新視覺仍在
grep -c "fxChargeUpdate" game.js         # 期望 >= 2（定義 + call）
grep -c "fxp-cuready" style.css          # 期望 >= 2

# 3) 舊 class 未破壞（測試命脈）
grep -c '\.cell\.charge' style.css       # 可為 0（得 animation 一條）
grep -c 'classList.toggle("charge"' game.js   # 期望 1
grep -c 'id="charge-tip"' index.mid.html # 期望 1

# 4) 測試
python ego/run4.py                       # 期望 72/72 FAIL=[]
node ego/visual-check.mjs                # keyframes.count <= 6（刪 chgPulse 後 = 5，pass）

# 5) 編碼
file game.js style.css                   # 期望 CRLF，無 BOM；bare LF = 0
```

---

## 6. 附：本次範圍外但相鄰（避免施工者誤觸）

- `fx()` 浮字系統（`game.js:586`）本身係共用，`"射擊"` / 傷害數字都用佢 → 只刪 call，唔好改函數。
- `spawnHeal` / `spawnMuzzle`（已死碼，`656` 有註釋）／ `.slash` 全部屬其他 FX 單，唔在本次範圍。
- `style.css` 尾段 fxpack 大 block 內仲有 `spark`/`boom`/`heal`/`ring` 類，刪 `.fxp-bolt*` 時**只刪呢三條**，唔好連 `fxp-ring` / `fxp-orb` 一齊清。
