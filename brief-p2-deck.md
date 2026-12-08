# Brief v2 — P2 組牌頁（17 缺口全修；金魚審過，照呢份做，唔好再自由發揮）

## 目標
`C:\Users\kwoky\Temp\rockman45\prototype\index.html`（856 行、單檔 vanilla JS、IIFE `"use strict"`、CRLF）加組牌頁。

## 常數（單一真相）
- `DECK_SIZE = 36`（寫死常數——P6 加卡時改呢個，PROGRESS 已記錄）
- 卡池 `CHIP_DEFS`（L160-169）8 款；每款上限＝`collection.owned[id]`（**同款最多 owned 張**，重複唔係無上限）
- owned 異常防禦：讀存檔時每款 clamp 到整數 0-99；**owned 總和 < 36 → 顯示「⚠擁有數不足 36」＋儲存恒 disabled**（防禦態，唔好靜默改目標）

## View 切換（#deckview）
- **新元素**：`#deckview` 直插 `document.body`、`position:fixed; inset:0; z-index:100; display:none`（蓋住 tbar z-99、overlay、一切）；開＝`display:block`、關＝`none`
- **入口**：`#touchbar`（L695-708）用 `mkBtn` 慣例加「組牌」鈕；**返回鈕喺 #deckview 入面**（「返回對戰」）
- **開組牌頁時 pause 對戰**：清 `playerAI/enemyAI/enemyFire/gauge` 四個 interval（restart L671-678 建嗰啲）；`frame()` rAF 照跑（render 隱藏無害）
- **返回＝`restart()`**：新局＋新 deck 生效（改牌唔會即時換手牌——返回先開新局，呢個係唯一語意，冇「繼續舊局」）
- **鍵盤隔離**：L681-692 keydown handler 開頭加 `if (deckOpen) return;`（R/1-5/X/Z/C 全部忽略，直到返回）
- gameOver（#overlay 顯示）期間：組牌頁照開得（z-100 蓋住一切），返回 restart 即新局

## 編輯 UI（#deckview 內）
- 8 款各一列：款名＋info＋「擁有 owned」＋「－」當前張數「＋」；加減即時改頁內草稿
- 頂部：`總數 N/36`（N≠36 紅字）＋「儲存」按鈕
- **儲存鈕釘死 disabled 規則**：`N !== 36` → `disabled` ＋ 旁邊紅字「需 36 張（現 N）」；N===36 先 enabled（唔做 click 擋）
- **草稿生命週期**：入頁＝由 `loadGame()` 載入（冇草稿就用存檔 deck）；改動只喺頁內；**返回＝丟棄未儲存草稿**（冇持久化草稿、冇 beforeunload 提示——prototype 接受）

## 存檔連線（次序釘死）
- **boot（L850-852）**改為：`ensureDeck(); buildGrid(); restart();`
  `ensureDeck()`：`try { if (localStorage.getItem(SAVE_KEY) === null) { 由 owned 生成 36 張預設 deck（每款＝owned 全用，正好 36）； saveGame(loadGame() 帶新 deck) } } catch(e){}` —— **只有 getItem===null（真新玩家）先寫**；**corrupt 檔唔喺度蓋**（loadGame 純讀回 default，buildDeck 會 fallback，corrupt 檔原封不動）
- **儲存流程**：草稿 36 張 → `s = loadGame(); s.collection.deck = 草稿; if (!saveGame(s)) { 顯示「⚠儲存失敗（storage 滿/被擋）」紅字； 唔關頁 } else { 清錯誤提示 }`
- **多 tab race**：已知限制，唔處理（PROGRESS 記錄）

## buildDeck 接入（L180-191 改）
- `buildDeck()`：`try { s = loadGame(); d = s.collection.deck; } catch → d = null`
- **有效 deck 判定**：`Array.isArray(d) && d.length === DECK_SIZE && d.every(x => typeof x === "string" && CHIP_DEFS[x])`
- 有效 → return `d.slice()`（洗牌照舊）；**無效（空/壞/長度錯/未知 id）→ return 現有 32 張隨機 fallback**（L184-189 舊邏輯保留做 fallback——**唔係死碼**：ensureDeck 只喺新玩家寫，壞檔/手改檔靠呢個保底）
- **驗證過濾**：唔做逐張過濾——要麼整副有效、要麼整副 fallback（避免「35 張奇怪組合」狀態）

## 限制（硬）
- 對戰核心零破壞：`glogEv`/`rm45log`、命中、frame loop、AI 邏輯、renderHand 慣例唔准郁（renderHand 遇未知 id 唔會再有——buildDeck 已保證）
- 組牌頁期間唔准改任何對戰變量（player/enemy/hand/hp/selected…）
- CSS 跟慣例：`--panel/--line` 面板、`.chip` 慣例、選中金 `#ffd94a`、按鈕 `mkBtn` 同款 inline cssText
- CRLF 保持；`node --check` 抽 script 必過；唔准改存檔 schema；`window.__t` 現有鉤子唔郁（**可加** `__t.deckOpen()` 方便測試）
- 已知限制（PROGRESS 記錄）：多 tab race、草稿唔持久、返回必 restart（當前戰局放棄）

## 成功點驗
**實作子 AI 做**：node --check、CRLF、grep 錨點（deckOpen 隔離/ensureDeck/DECK_SIZE/disabled 規則）＋**一個 node shim 模擬**：buildDeck 對 5 種輸入（有效36/空/32張/36未知id/36但含非string）→ 有效返副、其餘返 fallback 32。
**我喺真 browser 驗**：①首開→localStorage 有 36 deck、第一局手牌來自佢 ②加減邊界（cannon 5→＋擋、recover 5→－→31 disabled、補36 enabled）③儲存→reload 保留 ④組36 homing 擋（owned=4）⑤開組牌頁→AI 停（HP 不跌）→返回→restart 新局＋新牌生效 ⑥組牌頁撳 R/X/1-5 無反應 ⑦壞 deck（poke 未知 id）→fallback 32 唔炸、__errs=0 ⑧儲存失敗（mock throw）→紅字提示 ⑨未儲存離開→再入頁=存檔原值 ⑩回歸：pv 8/8、開局四新卡、零 error
