# rockman45 — P4（世界地圖＋事件＋獎勵）偵察報告

日期：2026-12-08｜偵察者：Hermes 子代理（只讀，零改動）
對象：`C:\Users\kwoky\Temp\rockman45`
行號慣例：**以 `prototype/src/game.js`（canonical 源）為準**；括號內 `index.html:Lxxxx` = game.js 行號 +1178（manifest 記錄 game.js 由 index.html L1179 起）。HTML/CSS 分別喺 `src/index.mid.html`、`src/style.css`。

---

## 0. 最重要的結論（先講）

**P4 已經完成並驗收，唔係「未開工」。**
`PROGRESS.md` L121-126：「P4 世界地圖＋事件＋獎勵（2026-12-04 完成 ✅）… index.html 1458→1891 行… `#mapview` modal（z100）＋6 節點線性地圖＋6 預製事件（choices/eff z+s+hp）＋economy（zenny/shards/rewards 上限 50）… round-08 真 browser 13/13×2 → 挑刺 12 問題 → 11 修」。

之後 P6（任務/強化/對換）、P7a（Pet 主頁）、P8（比賽）都建喺 P4 之上，所以 P4 嘅代碼今日仍然完整在線（已實測：`src/` 五段 byte-join == 現有 `prototype/index.html`，sha 04383ab561b2 一致、274,538 bytes、無 drift）。

即係：呢一步「開 P4」嘅前提同現實唔符。真正可做嘅只有兩種，要主人揀：
- **(a) P4-v2 擴充**（現有 6 節點線性地圖 → 更大/分支地圖、更多事件、事件解決方式升級）；
- **(b) 直接跳去 P5（LLM 事件生成）**——P5 係唯一完全零代碼嘅後續階段（見 §E-1）。

以下 §A-§F 兩者都適用（現狀＋插入點＋風險）。

---

## A. 藍圖對 P4 嘅原話要求

`game_blueprint.md` 全文只有 36 行，P4 專屬段落只有一句，冇獨立章節，亦**冇事件池表／獎勵表**（獎勵數值全部係實現時自訂，非藍圖指定）。

逐點引：

| 行 | 原文 |
|---|---|
| L16 | `| 7 | 世界地圖 | 地圖事件（解決→獎勵）＋ 自由行出去探險 |` |
| L17 | `| 8 | 存檔系統 | 進度持久，開 game 返嚟唔使由零（牌組／強化／地圖／任務） |` |
| L19 | `| 10 | LLM 新事件 | 世界地圖事件由 LLM 動態生成（API 選型待定） |` |
| L27 | `- P4 世界地圖＋事件＋獎勵——探險循環（行路→事件→解決→獎勵入存檔）` |
| L28 | `- P5 LLM 事件生成——接 API 生成事件文本／結構，fallback 預製事件池` |
| L34 | `- 存檔與現有 log 共用 localStorage 機制（key 分開：rm45log / rm45save）` |
| L35 | `- 對戰核心（命中＝顯示、log 對賬）係一切系統嘅底座，任何新系統接入唔准破壞` |
| L36 | `- LLM 事件：需選型（外部 API ／ 本地模型 ／ 砂糖後台生成推檔）` |

### 「10 系統入口」逐個列名

⚠️ **藍圖全文冇「10 系統入口」呢個詞**。唯一嘅 10 項清單係 L10-19「系統清單（主人指定）」，而 `PROGRESS.md` L83 把「P4 地圖事件」標註成「（10 系統入口）」——即當時理解係「地圖＝通往 10 個系統嘅入口」。10 項原文（L10-19）：

1. **組牌頁** — deck builder，編輯牌組先入場（牌組將膨脹到 36+）
2. **Pet 主頁** — 領航員選擇／培養畫面，game 門面
3. **比賽** — tournament：賽程／對手輪次
4. **對換卡牌** — 重複卡變資源／玩家間交換
5. **任務** — quest 系統：俾目標 → 獎勵
6. **角色強化** — 攻擊力／血量／速度 ＋ 特殊技能 ＋ 強化形態
7. **世界地圖** — 地圖事件（解決→獎勵）＋ 自由行出去探險
8. **存檔系統** — 進度持久（牌組／強化／地圖／任務）
9. **多對手** — 多角色，各有 AI／技能差異
10. **LLM 新事件** — 世界地圖事件由 LLM 動態生成（API 選型待定）

**現時實際入口（唔係 10 個，係 6＋3）**：
- `#appbar` 主頁 6 粒 `hv-btn`（`src/index.mid.html`，index.html L1067-1072）：`hv-battle` 出戰／`hv-map` 世界地圖／`hv-deck` 組牌／`hv-shop` 商店／`hv-quest` 任務／`hv-tourney` 比賽；
- `#touchbar` 戰鬥中 3 粒（⚡ / Buster / ♻）＋ 撤退鈕 `tb-retreat`；
- 任務唔係獨立 view：`hv-quest` = `openShop("quest")`（game.js L2632，任務 tab 喺商店頁內）。
藍圖第 4 項「對換卡牌」併入商店 tab（`shopExchange`）；第 10 項 LLM 完全未有入口。所以「10 系統入口」若要做成真·十宮格入口，屬新 UI 工程，藍圖冇任何規格。

---

## B. 現狀（實測）

### B-1 檔案／建置架構（重點，唔知就會改錯檔）

- `prototype/index.html`（5,364 行、274,538 bytes、CRLF、BOM=true）＝ **build 產物**，唔係手改目標。
- `prototype/src/` 五段按 `src/manifest.json` byte 原序 join 出 index.html：
  `index.head.html`(477B) + `style.css`(59,931B) + `index.mid.html`(12,158B) + `game.js`(201,943B) + `index.tail.html`(29B)；`orig_sha256=04383ab561b2…`。
- 實測 byte-join 結果 == 現有 index.html（same: True），即源／產物無 drift。
- 改法（`_ops_notes.md`）：改 src → 備份 index.html → 重算 manifest byte 偏移 → 合併寫 index.html（**wb 二進制**）→ `python build.py`（gate: 三方一致先准寫 build/）→ `python build.py --check`（three_way=True）。
- 紅線：CRLF 全檔、BOM=true、bareLF=0、`@keyframes` ≤6（已 6/6，**零 headroom**）、5 支 check 斷言唔准改。

### B-2 `#mapview` 而家係咩

- **唔係揀手頁**。揀手頁係另一個全屏層 `#oppview`（game.js L2215 起、`openOpp` L2261）。`#mapview` 係獨立 z100 全屏地圖頁。
- HTML（`src/index.mid.html` L204-213 / index.html L1153-1163）：
  ```
  <div id="mapview">
    <div class="mp-head"> 🗺️ 世界地圖 | <span id="mp-eco"> | <button id="mp-home">🏠 | <button id="mp-back">返回 </div>
    <div id="mp-list"></div>     ← 節點列表（JS 生成 .mp-node）
    <div id="mp-event"></div>    ← 事件卡（JS 生成 .mp-event + .mp-choice）
    <div id="map-msg" class="mp-msg"></div>
  ```
- CSS 喺 `src/style.css`：`#mapview`(L277-279 `position:fixed; inset:var(--ab-h) 0 0 0; z-index:100; display:none` / `.open{display:block}`)、`.mp-node`(279-284，`.cur/.cleared/.locked`)、`.mp-event`(293)、`.mp-choice`(296，min-height 44px)、`.mp-done`、`.mp-msg/.err`(312-313)。另 L646 有 canonical 按鈕樣式（`#mapview .mp-btn` 同 dv/ov/sh 共用）。

### B-3 地圖資料模型（靜態常數，只讀）

- `MAP_NODES`（game.js L53-60）：**6 節點線性鏈，`next` 單向、冇分支、冇座標**：
  `n1 港灣碼頭(event)→n2 廢工場(event)→n3 中央高架(rest)→n4 地下通道(event)→n5 數據塔(battle)→n6 終點站(boss)→"done"`。
  註解明寫「只讀常數，唔准 mutate」。
- `EVENTS`（L63-94）：**6 個預製事件**，每個 `{id, text, choices:[{label, eff:{z,s,hp}, result}]}`，全部 2 選項、eff 全 optional：
  `supply`(±80Z/-50HP)、`signal`(+3s/-30HP 或 +20Z)、`merchant`(+60Z+1s)、`virus`(+2s/-40HP)、`cache`(+40Z 或 +2s)、`survivor`(+30Z+2s/-20HP)。
  事件係 `Math.random()` 由池抽（L3130），**非按節點綁定**。
- 節點類型只有 4 種：`event` / `rest`（回滿 HP＋記 cleared）/ `battle`（→ 開揀對手）/ `boss`（同 battle，但贏咗 `counts.bosses+1`）。
- 事件解決方式＝**純文字選項 + 即時數值加減**，零戰鬥、零機率、零前置條件（藍圖未定義其他方式）。

### B-4 主要函數（P4 全套，全部在線）

| 函數 | 行 | 作用 |
|---|---|---|
| `mapNode(id)` | 2355 | 由 id 取節點 |
| `mapState(s)` | 2361 | 補欄＋清洗 `cleared`（只保留 MAP_NODES 已知 id） |
| `mapValidCurrent(s)` | 2375 | `current` 校驗：有效 id 或 `"done"` 放行，否則回 `n1` |
| `mapFixCurrent()` | 2384 | 開頁時校正並落盤 |
| `mapTypeLabel(t)` | 2417 | 類型中文標籤 |
| `updateHud()` | 2421 | 寫 `hud-zenny`/`hud-shards`/`mp-eco` |
| `renderMap()` | 3043 | 重畫節點列表＋事件卡＋訊息；`pendingEvent` 對唔上當前 event 節點即清 |
| `mapAdvance()` | 3122 | event→抽事件；rest→回血+推進；battle/boss→關地圖開 `openOpp()` 並記 `mapBattleNode` |
| `mapChoose(ci)` | 3159 | 結算選項：eco（`Math.max(0,…)`）＋`progress.hp` clamp 1..maxHpOf＋`rewards.push`(上限 50)＋`cleared`＋`counts.events+1`＋`current=next`＋一次 `saveGame` |
| `openMap()` | 3188 | `battleActive` 擋（testForceView 例外）＋四 view 互斥＋`hideHome`＋`markPause`＋`clearTimers`＋`mapFixCurrent`＋`renderMap`＋`staggerIn` |
| `closeMap()` | 3205 | 收頁；`!battleActive` → `showHome()`，否則 `restart()`／`resumeBattle()` |
| `advanceMapAfterWin()` | 3216 | 只喺 `mapBattleNode` 存在時推進：boss 加 `counts.bosses`、push cleared、`mapcleared+1`、`current=next`、`saveGame`、清 `mapBattleNode` |
| 勝利接駁 | 1371-1376 | `result==="win"` 先 `counts.wins+1`，再 `if (!tm) advanceMapAfterWin()`；`lose` → 清 `mapBattleNode`＋`progress.hp=maxHp`（防 1HP 卡死） |

### B-5 `progress.map` 讀／寫點（全套）

讀：`renderMap` 3044-3046、`mapAdvance` 3123、`mapChoose` 3163、`advanceMapAfterWin` 3218、`__t.mapCurrent` 3755、`mapFixCurrent` 2389。
寫：`mapChoose` 3178-3182（cleared/current/rewards/eco/hp 一次寫）、`mapAdvance` rest 3139-3143、`advanceMapAfterWin` 3224-3227、`__t.setMap` 3765-3770。
`progress.hp` 亦由 P6 商店／P4 事件／戰鬥敗北（1376）讀寫。

### B-6 「事件／獎勵」類代碼現存範圍（grep 結果）

- 事件：`EVENTS`(63)、`pendingEvent`(143)、`mapAdvance`/`mapChoose`/`renderMap`、`__t.setEvent`(3840)。
- 任務（P6，已存在）：`QUESTS`(109-116，6 條，type=wins/events/mapcleared/bosses)、`ensureQuests`(2723)、`shopClaim`、`counts{ wins, events, bosses, mapcleared }`。
- 對換（P6）：`EXCHANGE`(119)、`shopExchange`；強化（P6）：`SHOP`(122-126)、`shopUpgrade`。
- 經濟：`economy{zenny, shards}`、`ecoVal`(2412)、`updateHud`、`grantEco`(3832)、`addEco` 類寫入 1483-1506（比賽獎）、2931-2984（任務/換卡）、3170（事件）。
- **LLM／網絡事件：零代碼**。全檔只有一個 `fetch("src/characters.json")`(471)，冇任何 API key／endpoint／fallback 事件池切換邏輯。

---

## C. 存檔 schema 現況 vs P4 需要

`SAVE_V = 1`、`SAVE_KEY="rm45save"`（game.js L3518-3519）。

現有 `defaultSave()`（L3521-3548）：
```
v, created, updated,
profile{name},
collection{ owned{cannon:5,…,barrier:4}, deck[], regular:"" },
navi{ active:"rockman", roster{ rockman{exp,level,stats{atk,hp,spd},forms[]} } },
progress{
  hp,
  map{ current:"start", cleared:[] },
  quests{ active:[], done:[] },
  counts{ wins, events, bosses, mapcleared },
  rewards[],                            ← P4 事件獎勵紀錄，上限 50
  opponents{ current:"met", cleared:[] }
},
tournament{ active:null, history:[] },
economy{ zenny:0, shards:0 }
```
載入契約（勿改）：`loadGame` 純讀唔回寫；`v<SAVE_V` 或字串 v → `mergeSave` 後 stamp 做 SAVE_V；`v>SAVE_V` **原樣照讀唔 merge**；同版本殘缺照 merge 補欄；`saveGame` 非 plain object → false；`__proto__/constructor/prototype` 全層過濾。`finishLoad`(3625-3640) 另有 `progress.hp` 校正、`migrateTournament`、`regular` 白名單清洗、`ensureQuests`。

P4 現有欄位已足夠支撐「行路→事件→解決→獎勵入存檔」。**只有做 P4-v2 才需要加欄**，建議：
- `progress.map.visited[]`（區分「去過」同「清咗」；而家 cleared 兼任兩者）
- `progress.map.pos`（若做 2D/分支圖：`{x,y}` 或節點圖 id，取代單向 `current`）
- `progress.map.seed`（若事件要「同一節點固定同一事件」或可重現；現時每次 `Math.random()`）
- `progress.events[]`（已完成事件 id 紀錄，防重複刷同一獎勵；而家用 `cleared` 節點擋）
- `progress.stats`（累計：行路步數、事件成功/失敗數——若要任務掛鈎）
- 建議 **`SAVE_V` 升 2**（唯一一次升版要點）：`defaultSave` 加新欄＋`finishLoad` 加一次性 migration（舊檔 `map.current` 沿用、`visited` 由 `cleared` 回填）。**唔升版亦可**（`mergeSave` 會自動補缺欄，同版本殘缺檔照 merge）——P3/P4/P6 全部選擇「v 保持 1、靠 merge 補」嘅慣例；除非新欄語意同舊欄衝突，否則跟慣例唔升版更安全（避免 `v>SAVE_V` 舊 build 讀新檔時「原樣照讀」缺欄 → undefined 炸）。**呢個要主人決策。**

---

## D. 插入點（P4-v2 實作位置建議）

| 要做嘅事 | 放邊 |
|---|---|
| 新節點／分支圖 | `MAP_NODES`（game.js L53-60）改資料；`mapAdvance`(3122) 由 `node.next` 單向改為讀 `node.nexts[]` 或依 `progress.map.pos` |
| 新事件 | `EVENTS`（L63-94）加項目；若要「節點固定事件」加 `node.eventId`，改 `mapAdvance` L3129-3131 抽事件邏輯（現時 `Math.random()` 全池抽） |
| 新事件解決方式（戰鬥/機率/條件） | `mapChoose`(3159) 加 `ch.battle` / `ch.chance` / `ch.req` 分支；戰鬥式要喺 `mapAdvance` 記 `mapBattleNode` 之餘再記 `pendingMapChoice`，並喺 1375 `advanceMapAfterWin` 之後接返事件結算 |
| 新獎勵種類（卡／強化/道具） | `mapChoose` 3174-3176 附近；卡用現成 `addCard(id,n)`（L3831 有 `__t` 版，內部函數同名） |
| UI 改動 | HTML 喺 `src/index.mid.html` L204-213；樣式喺 `src/style.css` L277-315＋L646（canonical 按鈕） |
| HUD | `updateHud`(2421) 已處理 zenny/shards/mp-eco |
| 測試鉤 | `window.__t`(3667 起)：現有 `mapCurrent`(3755)、`setMap`(3763)、`grantEco`(3832)、`setEvent`(3840)、`openMap`(3775) |
| 落盤 | 一律 `saveGame(s)` 一次寫齊（`mapChoose` 已係範式） |

必須掂到／必須理解嘅現有函數：`openMap`/`closeMap`/`dropViewForNav`(2610)/`restart`(1879，L1883 保留 `mapBattleNode`、L1962 還原)/`showHome`(2510)/`markPause`(1980)/`clearTimers`(1566)/`resumeBattle`(1993)/`syncViewHomes`(2442)/`syncTouchbar`/`advanceMapAfterWin`(3216)。

---

## E. 缺口／未定義（要主人決定）

1. **P5 係零代碼，且藍圖要求「API 選型」（L36）未定**：外部 API／本地模型／砂糖後台推檔。呢個係唯一真正空白嘅階段。
2. **「10 系統入口」冇規格**：係指地圖做 hub 十宮格？定只係「10 個系統」清單？藍圖冇寫，現時 UI 係 6 粒 appbar ＋ 3 粒 touchbar。
3. **事件解決方式**：藍圖只寫「解決→獎勵」，冇講係選項／戰鬥／小遊戲。現實現＝純 2 選項即時加減。要唔要「事件觸發戰鬥」（用現成對戰底座）？
4. **地圖形狀**：6 節點單向線性（n1→n6→done）＝一次性，清完只剩「重挑對手」。要唔要分支／可重複刷／多張地圖？
5. **獎勵數值全部係實現自訂**（+80Z、+3 碎片、rewards 上限 50），藍圖零數字；要唔要平衡表？
6. **`rewards[]` 用途未定義**：現時只係 append 紀錄（UI 冇任何地方顯示），算唔算「獎勵入存檔」已達標？
7. **事件可重複性**：`cleared` 擋同節點重刷，但 6 個事件池係共用；同一 event 可喺唔同節點重複出。要唔要「每事件只出一次」（需新欄）？
8. **`rest` 節點**（n3 回滿血）藍圖冇提，係實現時加；要唔要保留／加「回血要付 Z」？
9. **HP 帶傷設計**：事件扣血係寫入 `progress.hp` 持久（輸咗才回滿），藍圖冇講；玩家可能 1HP 卡死（已用 `Math.max(1,…)` 同敗北回滿兜底）。要唔要保留？
10. **`mapFromOpp` 迷宮**：地圖→揀對手→返回會 `openMap()` 而非 resume 舊局；`mapBattleNode` 喺 `restart`/`dropViewForNav`/`showHome` 有多處清／保留，擴充時極易漏。

---

## F. 風險（唔准破壞 P0-P3／已驗收嘢）

- **P0-P3 對戰核心**：`restart()` L1879-1962 有 3 處 `mapBattleNode` 的保留/還原（L1883 `keepMapNode`、L1962 還原、L2323/2665 清）。任何改動令標記洩漏 → 自由對戰贏仗會誤推進地圖（P4 挑刺 #1「勝利亂推進」正是此 bug）。**改 `restart` 前必讀 L1879-1965 全段。**
- **`mapChoose` 一次寫齊**：3170-3182 將 eco/rewards/cleared/current/hp 一次 `saveGame`。若拆成多次寫，中途失敗會出現「扣咗血但冇推進」半狀態。
- **`renderMap` 事件卡守衛**（3048-3051）：`pendingEvent` 對唔上當前節點即清。若加「事件狀態機」，此守衛會靜靜清走狀態 → 軟鎖（P4 挑刺「事件卡軟鎖」）。
- **四 view 互斥**（`openMap` 3191、`openOpp` 2264、`openDeck`/`openShop` 同款）＋`battleActive` 擋（3190）＋`dropViewForNav`(2610)；新入口若繞過 → 兩個 z100 疊層、戰鬥中刷地圖（P4 已修過）。
- **`@keyframes` 已 6/6 零 headroom**：新動畫必須先合併舊 keyframes，否則 visual-check 第 8 條紅。
- **CRLF／BOM／binary build**：src 全 CRLF，python 必須 `rb/wb`；text-mode 會洗成 LF（2026-12-06 出過事故）。`build.py` gate 要求 build 輸出 == root index.html 才准寫，所以次序一定係「先更新 index.html，再 build」。
- **`mergeSave` + `v>SAVE_V` 契約**：升 SAVE_V 會令舊 build 讀新檔時「原樣照讀唔 merge」→ 缺新欄；亦令新 build 讀舊檔要 stamp。要升就一次過做齊 migration＋測試。
- **`eval`-free 風格**：全檔 vanilla ES5 風格（`var`、IIFE、`"use strict"`），新 code 要跟，否則 minify/`node --check` 風格斷裂。
- **測試 flake**：CDP 兩單並行會互搶 page（round-09/10 PARSE FAIL），測試要串行；`EGO_CDP_PORT=9222`（9333 壞）。
- **備份檔唔准掂**：`index.html.bak-*`、`src/*.bak-*` 一律唔改。

---

## G. 建議下一步（俾主人揀）

1. 若目標係「P4 收貨」→ **已經收咗**（2026-12-04，round-08 13/13×2＋挑刺 11 修）。只需喺瀏覽器開 `localhost:8000` 撳「世界地圖」實測確認。
2. 若目標係「P4 加強」→ 先用 §E 的 10 條問主人（尤其 E-3 事件是否觸發戰鬥、E-4 地圖形狀），再寫 brief。
3. 若目標係推進度 → **P5 LLM 事件**（藍圖 L28/L36）係唯一零代碼區，但要先定 API 選型。
