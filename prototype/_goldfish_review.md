# 金魚審查：三層佈局 brief（動手前）

審查對象：`prototype/index.html`（4056 行、UTF-8 BOM、CRLF，已核實 `file` 輸出）
證據全部來自實際檔案內容，行號對應現時版本。

---

## 1. 未寫出嚟嘅假設

**A1. 假設「System 框」已經係全站共用組件 —— 佢只存在於 `#homeview` 裡面。**
- markup：`<div id="homeview">` 由 **816** 開始，`.hv-topbar` 在 **818–827**，即三層 `<div>` 之內。
- 所有樣式都 scope 死 `#homeview`：**330**（flex/邊框漸變）、**677–679**（`position:relative` + `::before` 裝飾）。
- 後果：把 `.hv-topbar` 搬出 `#homeview`，`borderImage` 會變 `none`、`::before` 消失、`drop-shadow` 消失 —— 等於靜靜改咗設計語彙（brief 明令唔准）。
- brief 從未寫「需要新開一個 body 級 DOM 或者複製 7 份」，亦冇寫 `hv-zenny` / `hv-shards` 兩個 id（819、826）由 `renderHome()` 在 **2763** 更新 —— 複製 = 重複 id。

**A2. 假設 7 個 view 係同一種佈局 —— 實際有兩族，互相排斥。**
- 六個係全螢幕 fixed overlay，自己係 scroller：`#deckview` **186**、`#oppview` **225**、`#mapview` **256**、`#shopview` **294**、`#homeview` **323**、`#tournamentview` **433**，全部 `position:fixed; inset:0; overflow-y:auto`。
- 第七個「battle」係 `#app`（**737**），流式版面 `max-width:640px`（**23**），靠**整份 document** 捲 —— `html, body`（**21–22**）冇 `height` 亦冇 `overflow`。
- 「只有內容區可以向下捲」對 overlay 族係改 `inset`／加 sticky；對 battle 族要 `html,body{height:100%;overflow:hidden}`。兩套做法，brief 當一套。

**A3. 假設「橫欄」＝改造現有 `.hv-menu`。**
- `.hv-menu` 只在 home（**850–858**）同 tournament（**865–867**）出現，其餘 5 個 view 冇。全站橫欄必然係新 element。
- 而且 `#hv-quest` 只係 `openShop()`（**2815**），冇獨立任務頁 → 橫欄同時有「任務」同「商店」兩個掣去同一頁，active 態無法定義。brief 的「7 個 view」同橫欄清單本身對唔上。

**A4. 假設加 bar 唔會影響安全網 —— 全套腳本硬編碼選擇器同數值。**（見第 2 節，逐條）

**A5. 假設 z-index 有位。** 現時層級：`#touchbar` **99**（2379）＜ views 100/120/121 ＜ `#toast-stack` 250（719）＜ `#grain` 290（700）＜ `#pt-crt` 300（486）。新 bar 必須 ≥122，否則被任何 open 的 view 蓋住；同時 `#pt-crt`（z 300、`pointer-events:none`）會疊在 bar 之上。

**A6. 假設 server 講法同腳本一致。** brief 寫「127.0.0.1:8000」，但所有腳本打 `http://localhost:8000/`（chk-home.mjs 內 `page.goto`、chk-btn.mjs 同）。現時兩者都回 200（已 curl 實測），但若 server 只 bind 127.0.0.1 而 Windows 先解 ::1，全套會 ERR_CONNECTION_REFUSED —— 變成「假破壞」。

**A7. 假設「橫欄超闊可向右捲」驗得到。** 現有 5–6 粒掣放在 `max-width:480px`（327）容器內，1280px 視窗下 `scrollWidth` 永遠等於 `clientWidth`。驗收條件 (1) 的第三項在未灌足夠多假掣之前**無法證偽**。

---

## 2. 互相矛盾／同實際檔案結構矛盾的限制

**B1.「掣要縮短＋橫向可捲」 直接撞 `chk-home.mjs` #1 同 #2。**
- #1 斷言 `#homeview .hv-menu` 係 `display:grid`、`gridTemplateColumns` 恰好 2 欄、`#hv-battle` 係 `1/-1` —— 對應 CSS **407** `grid-template-columns: 1fr 1fr`。
- #2 斷言 `#hv-battle.offsetHeight >= 56` 且其餘 5 粒 `.hv-btn <= 44`。
- 一旦把 `.hv-menu` 改成 `flex / nowrap / overflow-x:auto`，#1 必然 fail；而「掣要縮短」只可以套用在 5 粒細掣（因為 battle 掣鎖死 ≥56），brief 冇寫呢個例外。

**B2.「橫欄全站常駐」 vs「每次限改一兩個 section」。**
最小可行改動已經係：新 bar 的 CSS + 新 markup + 6 個 view 的 offset（186/225/256/294/323/433）+ 6 個 open 路徑（1992、2481、2733、3185、3367、3610）+ 鍵盤隔離判斷（2361 的 `homeOpen||deckOpen||…`）。唔止一兩個 section。

**B3.「橫拉」提示動畫撞 `visual-check.mjs` #8。**
#8 斷言 `keyframes count <= 6`。現時剛好 **6** 個：`chgPulse` 145、`hv-scanline` 426、`hv-streammove` 427、`hv-sweep` 428、`hv-pulse` 429、`hv-float` 430。**零 headroom** —— 加任何 marquee／箭頭 pulse 就 fail。

**B4.「只有內容區可以捲」撞 `syncTbarPad()`。**
**2404–2408** 寫 `document.body.style.paddingBottom = ...`，用意係留位畀 `position:fixed;bottom:0;z-index:99` 的 `#touchbar`（2379）。body 一旦改成 `height:100vh;overflow:hidden`，呢個 body padding 對內部 scroller 完全無效 → 戰鬥畫面底部 `.help`（**777**）同 `.status`（**756**）會被 touchbar 蓋住。

**B5.「頂欄固定」 vs 各 view 已有的 sticky head。**
`#deckview .dv-head` **189**、`#oppview .ov-head` **228**、`#mapview .mp-head` **259**、`#shopview .sh-head` **297** 全部係 `position:sticky; top:0`。呢四個 head 的 sticky 基準係**佢自己的 scroller**。若在 view 外面加 fixed bar 而唔改 `top`，四個 head 會滑到 bar 底下被遮住（bar z 更高）。

**B6.「唔改邏輯」 vs nav 掣 id 唯一性。**
**2812–2816** 六個 `addEventListener` 全部用 `getElementById` 一次性綁定。若為咗「每頁都有橫欄」而複製同一段 markup 到 7 個 view（重用 `hv-map` 等 id），`getElementById` 只會拿到 DOM 第一份（在 `#homeview` 內，其他 view 開著時係隱藏的）→ 其餘 6 個 view 的橫欄係**死掣**。表面上「7 個 view 都行到」（因為係用 `__t` / 直接 `.open` 測），但用戶點落去冇反應。

---

## 3. 最易出事的一步（具體到行／選擇器）

**高危步驟：把 `.hv-topbar` 由 `#homeview` 搬出去，同時把 6 個 view 由 `inset:0` 改成 `top: var(--barH)`。**

出事次序同重現方法：

1. **樣式靜靜蒸發**（最易漏，測試唔會捉）
   `#homeview .hv-topbar` 在 **330** 同 **677–679** 全部 scoped。搬出 `#homeview` 後在 console 跑：
   `getComputedStyle(document.querySelector('.hv-topbar')).borderImageSource` → 由漸變變 `none`；
   `getComputedStyle(document.querySelector('.hv-topbar')).borderBottomWidth` → 由 `1px` 變 `0px`。
   呢個唔會令任何 `.mjs` fail（visual-check 冇測 hv-topbar），只會靜靜爛面。

2. **`chk-home.mjs` #1 即刻紅**
   只要你為咗「縮短＋橫拉」去改 `.hv-menu`（**407** 的 `display:grid; grid-template-columns: 1fr 1fr`）：
   `node ego/chk-home.mjs` → `1_grid_2col: ok=false`，`display` 變 `flex` 或 `gridTemplateColumns` 唔再係兩欄。

3. **`visual-check.mjs` #8 紅**
   若你加任何 `@keyframes` 做橫拉提示：`8_no_new_keyframes` 由 6 變 7 → fail。

4. **deck/opp/map/shop 的 head 鑽入 bar 底**
   開 `#deckview`（delegate `__t.openDeck?.()` 或撳 `#hv-deck`），把 `#deckview` 捲 200px，量
   `document.querySelector('#deckview .dv-head').getBoundingClientRect().top` → 會係負數／貼近 0 而**唔係** bar 底邊，即 head 被 bar 遮。
   （因為 **189** 的 `top:0` 係相對 scroller，唔識 bar 的高度。）

5. **重複 id 導致死掣**
   任何複製 markup 的寫法：`document.querySelectorAll('#hv-map').length > 1` 即中招；在 `#deckview` open 狀態下 `document.getElementById('hv-map').click()` 會觸發**隱藏中**那一份。

6. **戰鬥底部被蓋**
   改 body overflow 後 `__t.startBattle()`，量 `document.querySelector('.help').getBoundingClientRect().bottom` vs `document.getElementById('touchbar').getBoundingClientRect().top` → bottom 會大過 top（重疊）。

**次高危：驗收條件 (1) 第三項（橫欄超闊可橫拉）在現有 5–6 粒掣下永遠 `scrollWidth === clientWidth`，等於「證明唔到有做」。落手前要決定用假掣定放大 viewport 去驗，否則交貨時呢條無法 pass。**

---

## 4. 漏咗嘅更簡單做法

**C1（最推薦）：用 sticky，唔用 fixed。**
四個 view 已經有 `position:sticky; top:0` 的 head（**189 / 228 / 259 / 297**），證明呢個 pattern 在這個 codebase 行得通。把「System 框 + 短橫欄」放進**每個 view 自己的 scroller 頂部**，`position:sticky; top:0; z-index:2`：
- 唔需要新 global DOM、唔需要改 `inset`、唔需要重算 z-index、唔需要 `html,body` overflow；
- 「捲動內容區時頂欄視窗座標不變」自動成立（sticky 就是為此而生），驗收條件 (1) 前半直接過；
- 每個 view 一次 patch，符合「一兩個 section」限制；
- 零新 keyframe，`visual-check` #8 安全。
代價：7 份 markup（但可以每份用簡化版，唔搬 `hv-zenny` 那兩個 id，避免 A1/B6）。

**C2：真係要一條 global bar 的話，用 `position:fixed` + 每個 view 改 `padding-top` 而唔改 `inset`。**
`inset:0` 保留，只加 `padding-top: var(--barH)`，六個 view 各一行，唔會牽動 sticky 基準，亦唔會令 `#overlay`（**176**，`position:absolute;inset:0`）的 containing block 改變。比改 `top:` 少一半回歸面。

**C3：橫拉提示用 mask，唔用動畫。**
`overflow-x:auto; scrollbar-width:none` + `mask-image: linear-gradient(90deg,#000 85%,transparent)`，右邊漸隱已經足夠暗示「仲有嘢」。`mask-image` 唔會計入 `@keyframes` 數量，#8 安全；亦唔會新增 `transition`（`visual-check` 對 static glow 有 #6 斷言）。

**C4：唔好搬 `.hv-topbar`，另開 `<div id="sysbar">`。**
原 `.hv-topbar` 留在 `#homeview`（保住 **330**、**677–679** 的樣式同 `renderHome()` 2763 的 id 更新），新 bar 只放「PET SYSTEM + 幣」，但幣的顯示要經新 id（例如 `sys-zenny`）由同一支 render 函式更新兩處。`visual-check` #2/#3 對 `#homeview .hv-card` / `.hv-btn` 的斷言完全不受影響。

**C5：battle 唔好加入「只有內容區可捲」的改造，分兩期交。**
`#grid-wrap` 的座標 cache（**1352–1369**，`buildCellXYCache` 記「相對 #grid-wrap」）本身唔怕 document 捲，戰鬥維持現狀零風險；第一期只對 6 個 overlay view 做 sticky 頂欄。驗收條件 (1) 的「頂欄固定＋內容區可捲」在 view 內已可完整實測，唔需要碰 `#app` 同 `syncTbarPad()`（2404）。呢個分期 brief 完全冇提，但係風險最低的一刀。

---

## 落手前必須補寫落 brief 的三句

1. System 框係**新 element**（`#sysbar`），唔搬 `#homeview .hv-topbar`；幣值 id 唔可以重複。
2. `.hv-menu` 同 `#hv-battle` 的 grid／高度**唔准改**（`chk-home.mjs` #1/#2 鎖死）；「縮短」只套用 5 粒細掣。
3. 全站**零新增 `@keyframes`**（`visual-check.mjs` #8 上限剛好 6）；橫拉提示只准用 `mask-image`。
