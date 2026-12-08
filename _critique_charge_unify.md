# 挑刺報告：集氣特效統一（淨係新）— 備份 vs 現檔

- 審核日期：2026-12-08
- 審核者：獨立挑刺（只讀生產檔，冇改過任何遊戲／測試檔）
- 審核對象：
  - `prototype/src/game.js.bak-chargeunify-20261208`（201,943B, sha256:78c9d1c5f33ad85e…）→ `prototype/src/game.js`（199,178B, 325743c37c303e67…）
  - `prototype/src/style.css.bak-chargeunify-20261208`（59,931B, 21a270ca9177906f…）→ `prototype/src/style.css`（58,865B, 8d231b8ce093bdca…）
  - build：`prototype/index.html`、`prototype/build/index.html`、`http://localhost:8000/` 實抓

## 0. 我點審（可重跑）

| 檢查 | 命令 | 結果 |
|---|---|---|
| 逐 hunk diff | `diff -u 備份 現檔` | JS **4 個 hunk（-47/+1 行）**、CSS **4 個 hunk（-30/+14 行）**，全部只掂集氣相關 |
| JS 語法 | `node --check src/game.js` | OK |
| 72 項驗收 | `cd ego && python run4.py` | **round-06 13/13、07 6/6、08 13/13、09 13/13、10 21/21、11 6/6 ＝ 72/72，FAIL=[]** |
| 舊視覺測試 | `node --import ./ego-shim.mjs ego/visual-check.mjs` | `8_no_new_keyframes: true`（規則係 `<= 6`，5 條都過） |
| 立繪 v1 測試 | `node --import ./ego-shim.mjs ego/chk_visual_v1.mjs` | **11/12，`pose_zero_new_keyframes` FAIL（n=5，斷言 `n === 6`）** → 見 P0-1 |
| CSS 語法 | `tinycss2.parse_stylesheet(style.css)` | top-level error **0**；三條 `.proj.charged*` 規則 declaration error 0 |
| 編碼 | Python 讀 bytes | game.js / style.css **無 BOM、CRLF、bareLF=0**；index.html 有 BOM＝build.py 設計（build.py:151 強制要 BOM） |
| build 一致性 | `sha256` 三方比對 | index.html ＝ build/index.html ＝ localhost:8000 實抓，全部 `df5bc082f7671c96…`、270,707B |
| 實機 computed style | ego headless（臨時探針放 %TEMP%，唔喺 repo）＋ `prototype/tools/_charge_unify_check.mjs` | 見 §2 證據表 |

## 1. 改動內容（我睇到嘅）

**game.js**
- `buildGrid()` 尾（現 game.js:245-246 前）刪走 `if (!$("chg-ring")) {…}` 建節點（A6）。
- `render()` 內刪走 `var _ring = $("chg-ring")…classList.add("on")` 每幀更新（A5）。
- 刪走 `/* 集氣炮發射 */` 註釋＋`BOLT_MAX/boltActive`＋`spawnChargeBolt()` 全函數（A2）。
- `fireBuster()`（現 game.js:1664）：`if (useCharged) { fx("集氣!"); spawnChargeBolt(...) } else fx("射擊")` → `if (!useCharged) fx("射擊")`（A1）。

**style.css**
- `.proj.charged` 色票 `#fff3a0/#ffd94a` → `#bfefff/#8fe4ff`（style.css:102）。
- `.proj.charged::after` 由只有尺寸，加樣板 `.bolt .tl` 嘅藍白漸變／clip／blur（:116-118）。
- `.proj.charged::before` 由只有金色 drop-shadow，加樣板 `.bolt .bd` 六角 clip ＋ 三層 radial/linear 藍白本體（:130-136）。
- 刪 `.cell.charge` 嘅 `chgPulse` animation、`#chg-ring` 三條規則、`@keyframes chgPulse`、`.fxp-mflash`／`.fxp-bolt` 三條（:142 起／:767 前）。

---

## P0（會壞功能／測試／靜默破壞）

### P0-1｜`chk_visual_v1.mjs` 嘅 keyframes 斷言由綠轉紅（確定性失敗）
- **邊一行**：`ego/chk_visual_v1.mjs:119-120`
  ```js
  const r = await ev(`() => { … CSSRule.KEYFRAMES_RULE … }`);
  chk("pose_zero_new_keyframes", r.n === 6, r);
  ```
  呢條斷言嘅隱含基線 6 = 5 條 `hv-*` ＋ **1 條 `chgPulse`**。今次刪咗 `@keyframes chgPulse`，現 `style.css` 只剩 5 條（style.css:452-456）。
- **乜情況會出事**：任何人跑 `chk_visual_v1.mjs` 或 `ego/_acc2.sh`（第 8 行有跑呢支）就會見到 FAIL。`run4.py` 72 項／`run_checks.py` 唔包呢支，所以表面「全綠」但 repo 有一支已 commit 嘅驗收腳本紅咗；下次有人做視覺回歸會以為係新改動搞爛。
- **點重現**（我實跑過）：
  ```
  cd ego && node --import ./ego-shim.mjs chk_visual_v1.mjs | grep keyframes
  # FAIL pose_zero_new_keyframes :: {"n":5,"names":["hv-scanline","hv-streammove","hv-sweep","hv-pulse","hv-float"]}
  ```
- **建議**：基線改 5（或改成 `<= 原基線` 寫法）＋註釋寫明「chgPulse 已於集氣統一一併刪除」。注意 brief 明令「唔掂 ego/」，所以呢一步要主人批；唔批就應該喺 brief 嘅「已知影響」度白紙黑字寫低呢支會紅，唔好留低一個無聲紅燈。

> 註：呢項係「測試紅」，唔係「遊戲壞」。若驗收定義只認 `run4` 72 項，佢就降級做 P1；但 `_acc2.sh` 有跑，我按你哋 P0 定義（會壞測試）放 P0。

---

## P1（可見問題／風險）

### P1-1｜`.proj.charged` 嘅 `--pc`／`--tc` 已經係死變數，下次改色會「改咗冇反應」
- **邊一行**：`style.css:102` 仍然寫 `--pc: #bfefff; --tc: #8fe4ff;`，但兩個 consumer 都已被覆寫：
  - `--pc` 原本只餵 base `.proj::before` 嘅 `background: radial-gradient(…), var(--pc)` 同 `filter: drop-shadow(0 0 6px var(--pc))`（style.css:92-95）→ `.proj.charged::before`（:130-136）已**整條 `background` 同 `filter` 重寫**，冇一個 `var(--pc)`。
  - `--tc` 原本只餵 base `.proj::after` 嘅 `background … var(--tc)` 同 `filter: drop-shadow(… var(--tc))`（:108-113）→ `.proj.charged::after`（:116-118）亦整條覆寫，filter 換成 `blur(.7px)`。
- **乜情況會出事**：下一個想調集氣彈顏色嘅人，好自然改 `style.css:102` 兩個 var，畫面**零變化**，然後以為 CSS 冇 reload／cache 問題，浪費時間；更差係有人以為改咗 var 就等於改咗所有集氣視覺（粒子／core／tail 其實全部硬編碼色）。
- **點重現**：devtools 改 `--tc` 做 `red`，`getComputedStyle($('.proj.charged'),'::after').filter` 仍然係 `blur(0.7px)`、background 仍然係硬編碼 `rgba(30,140,255,…)`。我實測 computed style 亦確認 ::before/::after 唔含 var。
- **建議**：一係刪走兩個 var（連註釋講明「顏色硬編碼喺 ::before/::after」），一係喺 ::before/::after 真正用返 `var(--pc)`／`var(--tc)`，唔好留一個「似可以改」嘅假接口。

---

## P2（風格／保養）

### P2-1｜`.proj.charged::after` 重複宣告 base 已有嘅 `transform: translateY(-50%)`
`style.css:116` 同 base `:109` 一模一樣，屬冗餘；將來 base 改 transform 時會出現「charged 唔跟」嘅隱形分叉。可刪。

### P2-2｜拖尾註釋「54px 硬上限，唔超一格」同實際尺寸唔符
`style.css:115` 註釋 + `:116` `width:54px`、`right: calc(100% - 6px)`。彈體 26px，拖尾由彈體左邊再伸出 48px，總視覺寬 ≈ **74px**；而 `--cell: clamp(48px, …, 80px)`（style.css:2），窄 mon（48px 格）時條尾會蓋過隔籬格成 26px。
- 影響：純視覺、`pointer-events:none`、唔影響命中；而且改前 base `.proj::after` 本身已經 58px（更長），所以**唔係回歸**，只係註釋講大咗。
- 重現：viewport 縮到 cell=48px，集氣彈貼近格邊時目視尾跡跨格。
- 建議：改註釋做「54px，窄 mon 會略壓鄰格（同 base 拖尾同級）」。

### P2-3｜`.cell.charge` 變成零 CSS 嘅純測試鉤，但註釋只寫喺 CSS 側
`game.js:351` 每幀 `pcell.classList.toggle("charge", …)`，而 `.cell.charge` 喺 CSS 已經冇任何 declaration（只剩 style.css:142-143 嘅註釋）。如果有人日後「清死 class」順手刪埋 JS 嗰行，`round-07 2_充能提示`（`ego/round-07.mjs:87-91`，斷言 `chargeCells >= 1`）即紅。
- 建議：喺 `game.js:351` 嗰行加一句「// 唔好刪：round-07 斷言靠呢個 class（視覺已交 fxpack）」，兩邊都有路牌。

### P2-4｜舊實作仲有兩份殘留（唔影響 build，但會誤導）
- `prototype/_oldspeed.html:130-145, 1241-1345`：完整舊 `#chg-ring`＋`chgPulse`＋每幀更新。唔喺 `src/manifest.json`（grep `_oldspeed` = 0）、唔入 build，屬歷史快照。
- `ego/_crack_probe.mjs:27`、`ego/_crack_v2.mjs:23`：仍然 `document.querySelector(".fxp-mflash")`、`.fxp-bolt`，而家永遠 `null`。呢兩支唔喺 `run_checks.py` 清單，但如果有人攞嚟做「點解冇槍口光」嘅診斷，會得出「元素不存在＝bug」嘅錯誤結論。
- 建議：至少喺 `_crack_*.mjs` 頂加一行「已失效：fxp-bolt/mflash 於 20261208 集氣統一刪除」。

### P2-5｜改動者自建嘅 `prototype/tools/_charge_unify_check.mjs` 唔驗傷害，容易誤讀
我實跑佢，`chargedShot` 出 `hpBefore:800 → hpAfter:800`（因為佢冇 setPos，射唔中行）。佢只係「視覺探針」，但欄位名叫 `hpBefore/hpAfter`，好易被當成「命中已驗」。真正嘅 10/40 傷害係 `round-07 1_兩級傷害` 驗（已綠）。
- 建議：刪走或標明 hp 欄位無意義，避免交出「假證據」。

### P2-6｜集氣彈同普通彈色相太近，區分靠尺寸／形狀
普通 `.proj.buster` = `#8ff6ff`（12px 菱形）、集氣 = `#bfefff/#8fe4ff`（26px 六角箭＋拖尾）、spread = `#9ef0ff`。三者都係青藍系，細 mon 上「邊粒係 40 傷大彈」主要靠大細分。
- 呢個係 brief 指定「對齊 fx-gallery 樣板」嘅必然結果，唔算 bug；但如果實機覺得唔夠搶眼，建議加強 `::before` 白核比例或加一圈 cyan 內光，而**唔好**掂 base。
- 我冇真瀏覽器截圖（此環境 browser backend 唔可用），像素級觀感未 100% 目視過，只做到 computed style 驗證；建議人手開一次頁面確認。

### P2-7｜::after 疊喺 ::before 之上，尾接位有機會見一條亮邊
charged 尾嘅右端色 `#f4feff`（近白），而彈體左端係 `rgba(20,90,200,0)`（全透明），兩者重疊 6px 且 `::after` 後繪。理論上尾嘅最亮端會補喺彈體最透嘅位置，可能出現「白色插水」感。
- 純觀感、唔影響任何邏輯；改前（金色尾疊金色身）冇呢個對比，所以屬今次新視覺要目視一次嘅位。如果難睇，將 `::after` 漸變末端調做 `rgba(244,254,255,.55)` 或用 `clip-path` 收窄重疊區。

---

## 2. 查過並證實安全（唔使改）

| 項目 | 我點證實 |
|---|---|
| **base `.proj::before`／`::after` 零改動（P0-4 最陰險嗰項）** | diff 內兩個 hunk 嘅 `+/-` 行全部係 `.proj.charged*` selector；base 規則一行都冇喺 diff 出現。再實機讀 computed style：普通 `.proj.buster` 仍然 12px、`clip-path: polygon(0 50%, 32% 0, 100% 50%, 32% 100%)`、尾 58px、原 radial 漸變、原 `drop-shadow(#8ff6ff)`——同改前一致。 |
| **其他彈種（cannon/wide/bomb/spread/homing/enemy）** | 佢哋嘅 selector 冇喺 diff 出現；`.proj.bomb::after/.wide::after {width:46px}` 位置喺 charged 之後但 selector 唔重疊（specificity 亦唔會撞）。 |
| **刪咗嘅函數有冇斷鏈 call site** | `grep -n "spawnChargeBolt\|BOLT_MAX\|boltActive\|chg-ring\|chgPulse\|fxp-bolt\|fxp-mflash\|\"集氣!\"" src/` = **0**（只喺 `*.bak-*` 舊備份同 `_oldspeed.html` 有）。`node --check` 綠、`run4` 72/72 綠，雙重證。 |
| **`fx()` 簽名／call site** | `function fx(text, c, r, color, dy)`（game.js:571）冇改；現存 4 參數 call（game.js:1664）參數對位正確。刪走嘅只係一個 4 參數 call，冇留半行。 |
| **`#chg-ring` 孤兒節點** | `index.mid.html` 冇靜態 `chg-ring`（只有 `charge-tip`，line 40）；`buildGrid()` 只喺 boot 跑一次（game.js:4132），刪咗建節點後全 repo 冇任何 `chg-ring` 引用。 |
| **重開局／暫停／切頁** | `chargeStart` 由 `pauseAt` 補時（game.js:1942 `chargeStart += d`）、重開局清零（:2040/:2606/:2624）全部冇掂。`fxChargeUpdate`（:1023-1033）本身已 handle `deckOpen/oppOpen/mapOpen/shopOpen/rtOpen` → hide ready。**順帶修好**舊 ring 喺非戰鬥頁唔會 remove `.on` 嘅殘留問題（舊 code 冇任何地方移走 `on` class）。 |
| **每幀成本** | 刪走每幀 `$("chg-ring")` DOM 查詢＋3 個 style 寫入，純減少工作；`lastCC` 清 class 邏輯保留，round-07 靠嘅 `.cell.charge` 照樣 toggle（實測 mid-charge `chargeCells:1`、ready `0`）。 |
| **CSS 語法／屬性合法** | tinycss2 0 error；`radial-gradient(58% 42% at 62% 50%, …)` 屬合法 ellipse 半徑語法；實機 computed `backgroundImage`／`clipPath`／`filter` 全部 parse 成功（見 P1-1 證據）。 |
| **build 三處一致** | `cmp index.html build/index.html` 相同；sha256 同 localhost:8000 實抓都係 `df5bc082…`、270,707B；`index.html` mtime 22:16 遲過 src 22:07，唔係舊 build。 |
| **編碼** | game.js / style.css 無 BOM、全 CRLF、bareLF=0；Python 改檔用 `newline=""`（`_edit_charge_unify.py` 有寫明）。 |
| **grep 歸零驗收** | `spawnChargeBolt`／`BOLT_MAX`／`boltActive`／`fxp-bolt`／`fxp-mflash`／`"集氣!"`／`chgPulse`／`chg-ring` 喺 `src/game.js`＋`src/style.css` 全部 0；`grep -c 'fxClearAll()'` 仍然 4（同 brief 要求一致）。 |

---

## 總結

改動本體乾淨：4+4 個 hunk 全部只掂集氣專屬 selector，共用 base 規則實測零變化，死碼刪得徹底、冇斷鏈，`run4` 72/72 全綠、build 三方一致、編碼正確；剩低嘅都係保養級（死 CSS 變數、冗餘 transform、註釋同實寸唔符、舊快照殘留）。

唯一阻擋係 **`ego/chk_visual_v1.mjs:120` 嘅 `n === 6` 基線被今次刪 `chgPulse` 打成 5，確定性 FAIL（`_acc2.sh` 有跑）**——代碼冇問題，但唔可以留住一個無聲紅燈，要主人批一句「改基線 6→5 / 或宣告退役呢支」先算收貨。

**總結：REQUEST_CHANGES**（唯一條件＝同步 `chk_visual_v1` 嘅 keyframes 基線；除此之外代碼可收）。
