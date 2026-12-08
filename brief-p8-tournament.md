# Brief P8 v3 — 比賽制＋精簡 touchbar＋角色擴充（12 對手）

建立：2026-12-04（v2 金魚二審 28 缺口，v3 全部寫死；角色名單主人已批）
檔案：`C:\Users\kwoky\Temp\rockman45\prototype\index.html`（P8 前 2573 行、全 CRLF、IIFE "use strict"）
角色資料來源：MMKB `Rockman EXE 4.5 Real Operation`（原作 21 可選 NetNavi）

## A. 精簡 touchbar
1. **battleActive 生命週期**：現有 `restart()` 設 `battleActive=true`；結算 🏠／`showHome()` 設 `false`（P7a 已有呢啲函式，grep 定位確認覆蓋所有戰鬥終點：勝、負、棄賽返主頁、主頁返頁）。
2. touchbar **只喺戰鬥中顯示**（battleActive=true 先 show），平時成條 hide——所以恆常只有 3 粒。
3. 粒：保留現有 ⚡出招／Buster／♻Custom 三個元素，**程式碼刪走** 組牌／對手／地圖／商店 4 粒嘅建立＋綁定。
4. 封鎖雙層：①UI 移除 ②state guard——grep 全部開 view 入口（openDeck/openMap/openShop/openOpp/等效 show* 函式＋結算 overlay 內再入路徑），凡 `battleActive===true` 一律 return。round-10 至少驗 4 個入口真擋到。

## B. 比賽報名制
1. 三級＋**順序解鎖**：🥉初清咗先報 🥈中，🥈清咗先報 🥇高（未解鎖嘅級顯示🔒＋條件）。報名免費、一次一屆（`active` 單一 object）。
2. active 結構：`{level:"bronze|silver|gold", route:[oppId...], idx:0, won:[oppId...]}`；**won 存 oppId**。
3. 路線（固定序、逐場解鎖、12 對手全落路線）：
   - 🥉 初（3 場）：met → quick → guts
   - 🥈 中（4 場）：fire → aqua → wood → elec
   - 🥇 高（5 場）：ice → star → wind → shadow → **forte（Boss 尾場）**
4. 進度：贏第 n 場先 `idx+1`；已贏場（oppId in won）可回頭重打——只發場勝獎（靠 won 判重）、**唔准改 idx**；唔可跳場（route[idx] 之外唔准開戰）。
5. **輸**：停留該場 retry、active 保留、無罰、唔派獎。
6. **棄賽**：比賽頁有「棄賽」制→確認→`active=null`（進度作廢、已賺獎勵唔追回）。
7. 完成：派大獎＋history 記錄＋`active=null`。
8. **重複刷規則**：同一 level 可重報——場勝獎無限次（won 判重只管單屆內），但**全級清大獎每個 level 只發一次**（派發前查 history 有無同 level 條目）。
9. **migration**：boot 讀檔後 `save.tournament` 恆為合法型別——`typeof active !== "object"` 或 `route` 非 array → `active=null`；`history` 非 array → `[]`。壞 JSON fallback 走現有壞檔機制（P7a 已有 fallback 到預設值嗰條路）。

## C. 獎勵
1. 場勝：🥉 💰200／🥈 💰400+💎5／🥇 💰800+💎10+隨機卡1。大獎：🥉 💰500／🥈 💰1000+💎20／🥇 💰2000+💎50+隨機卡1。
2. **派發次序**（同一勝利 handler 內連續）：先判 `won`／history 判重 → `won.push` → 加財 → **寫檔** → 結算 overlay 只顯示（唔負責派發）。
3. **history.rewards keys 寫死**：`{z:zenny數, sh:shards數, s:場勝數, c:卡數}`。
4. zenny/shards key：grep `shardOf`／`z` 讀檔位確認現有 key（shardOf 必然讀緊某欄），用嗰個；**禁自創 key**。
5. 卡 reward：call 現有派卡函式（grep `giveCard|addCard|unlockCard`），只准 call 禁另造；卡池=現有卡片全集（未解鎖都入池、唔包比賽獎卡）；**全擁有 fallback = 轉 💰500**。

## D. 角色擴充（12 對手＝2 保留＋8 新＋2 升級；guts/shadow **原數值唔變**，只加 skillFx）
欄位全填、色用 hex：

| id | 級 | hp | moveMs | fireMs | pushRate | aim | dmg | skillFx（中文技名寫 skill 欄） |
|---|---|---|---|---|---|---|---|---|
| met | 🥉 | 800 | 900 | 1800 | 0.2 | random | 10 | 無 |
| quick | 🥉 | 1000 | 500 | 1000 | 0.1 | random | 8 | 無 |
| guts | 🥉 | 1400 | 1100 | 2000 | 0.35 | playerRow | 16 | `hammer`：每5s蓄1s（行提示）→玩家所在行直線震波40傷 |
| fire | 🥈 | 1100 | 900 | 1600 | 0.25 | random | 12 | `bigshot`：每第3發（由開場計）出火柱彈 1.5倍傷、橙紅大彈 |
| aqua | 🥈 | 1200 | 1000 | 1700 | **0.5** | playerRow | 14 | `push`：普通彈推力0.5（強推） |
| wood | 🥈 | 1300 | 1300 | 2000 | 0.3 | random | 10 | `seed`：每5s場上放種子（存在8s、最多3粒），玩家踏入該格扣15 |
| elec | 🥈 | 1100 | 900 | 1400 | 0.2 | random | 10 | `stun`：命中25%麻痺玩家1.2s（唔可移動/出招） |
| ice | 🥇 | 1200 | 900 | 1600 | 0.25 | random | 12 | `slow`：命中玩家減速60%持續2s |
| star | 🥇 | 1000 | 800 | 1200 | 0.2 | random | 10 | `meteor`：每6s玩家附近1格預警圈（半徑1格、1s）→落下30傷（半徑1.25格） |
| wind | 🥇 | 1200 | 1000 | 1500 | 0.4 | playerRow | 12 | `vacuum`：每8s吸風2s（玩家被推向隨機牆）+風傷8/0.5s |
| shadow | 🥇 | 1200 | 700 | 1400 | 0.3 | playerRow | 14 | `invisible`：每6s隱身1.5s（敵方不受傷＝玩家彈穿過、畫面透明、照移動），出隱即手裏劍3×8 |
| forte | 🥇Boss | 2000 | 800 | 1800 | 0.3 | playerRow | 16 | `darkness`：每12s全場8顆慢速彈幕（上3/中2/下3行均佈、慢速） |

- 配色 hex：fire #ff6a00、aqua #1e88e5、wood #2e7d32、elec #fdd835、ice #81d4fa、star #ffd700、wind #26c6da、forte #b71c1c（shadow/guts/quick/met 用現有）。
- **skillFx 規則**：計時由 `restart()` 開場起算、每次開戰 reset；「每第N發」由開場發射計數；met/quick 冇 skillFx——戰鬥迴圈一律 `if (opp.skillFx && ...)` guard，唔准無條件讀。
- `skill` 欄=純顯示標籤；行為只由 `skillFx` 驅動（行為枚舉=skillFx 值）。
- **准改戰鬥迴圈／主程式 JS＋touchbar 建立段；四 view（deck/opp/map/shop）HTML 同核心運作禁改**；結算 overlay 准加獎勵顯示行。

## E. 測試（五份全綠）
1. round-06~09 harness＝ego-shim node（`cd ego && timeout 120 node --import ./ego-shim.mjs round-0X.mjs`）。四份斷言/期望值/pass 計數零改，僅准 setup/恢復行調整。
2. **唯一點名例外**：若有斷言讀死 touchbar 粒數（7粒），准改期望為 3 粒——除此之外期望值一律零改。
3. `OPPONENTS` 係 IIFE 內部：准喺現有 `__t` test API 加 getter（如 `__t.roster()`）供測試讀，屬 test-only 設定。
4. 新增 `round-10.mjs`（照 06-09 格式，用 `__t`）：報名→路線顯示→贏1場獎勵入袋→重打同場唔重派→逐場解鎖→輸局（用 `__t` 殺玩家 API，冇就准加 test-only `killPlayer`）進度唔失→完成初級：大獎＋history＋active=null→棄賽路徑→戰鬥中 touchbar=3 粒＋≥4 個入口被 guard 擋→12 id 全在 `__t.roster()`→≥6 個 skillFx 實測生效一次。
5. 五份一次過跑：`run_all.sh` 擴到五份；全綠收貨。

## F. 格式/限制
CRLF 保持、0 bare LF、`node --check` 過、IIFE "use strict"；唔改 P6 任務/強化/對換邏輯；唔改存檔已有欄位語義（tournament 係唯一新結構）。

## 成功點驗
1. 戰鬥中 touchbar=3 粒、非戰鬥整條 hidden；≥4 入口 state guard 實測。
2. 主頁→比賽→解鎖級→路線→開戰全鏈路 browser 行通；棄賽可用。
3. 獎勵數目逐項啱、重打唔重派、大獎每級限一次、history 落檔。
4. 12 角色齊＋欄位如表、≥6 skillFx 生效、met/quick 冇 skillFx 唔炸。
5. round-06~10 五份全綠＋node --check＋0 bare LF。
