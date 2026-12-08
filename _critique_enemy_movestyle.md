# 金魚審：_brief_enemy_movestyle.md（敵方 3 種走位性格 v1）

審查方式：只讀 brief + 讀 game.js / ego 測試現場核對，無改任何生產檔。行號已親手核。

---

## 先答指定問題：round-06 有冇斷言「敵人隨機郁」？

**冇。** 逐條核 round-06 13 條（L29/35/43/51/67/86/92/98/104/123/134/148/166）：

- 全檔冇 `Math.random`、冇「移動」、「隨機」字樣嘅斷言。
- 唯一掂敵人座標係 **#12（L166-170）**：`a12.e.c === base12.e.c && a12.e.r === base12.e.r`，語意係「開／關揀對手頁前後敵人位置不變」。呢條靠 `clearTimers()`（game.js:2223）暫停四條 interval 成立，**同走位性格本身唔衝突**。
- 但佢係一條**隱形約束**：任何新走位邏輯只要用 `setTimeout`／新 `setInterval`／rAF 而唔入 `timers[]`，開 UI 期間敵人照郁 → #12 直接紅。brief L15 只講「唔另開 interval」，冇講「一切走位必須由 `startTimers` 嗰條 `setInterval(enemyAI, moveMs)`（game.js:1922）驅動、受 `clearTimers` 管」。

**真正撞嘅係 round-07，唔係 round-06**（brief 完全冇提，見 P0-4）。

---

## P0（實裝前必補，否則會出錯／測試紅）

**P0-1｜moveThreat 參數化只加 side filter 係幾何錯誤（brief L14）**
`moveThreat` 現式（game.js:1544-1546）：
`tIn = (p.c - (cc + 0.62)) / v`、`tOut = (p.c - (cc - 0.47)) / v`
→ 呢兩條假設子彈由右向左飛（`dir=-1`）。玩家彈係 `dir:+1`（1721-1713 `spawnProj({...dir:1, side:"p"})`），入帶點係 `cc - 0.47`，公式要變 `(cc - 0.47 - p.c)/v`。只換 `p.side` 過濾會得出**負數或雙倍**時間（`tIn>horizon` 直接 continue、`tOut<0` 直接當已飛過）→ 龜型會「永遠覺得安全」或「亂避」。
**出事情況**：turtle 避彈完全失效或鬼影避，成功點 4（行為可觀察）做唔到，而 72 項可能仲綠 → 靜默錯。
**點重現**：node 起 `moveThreat` 隔離測試：玩家 c=0 射、敵 c=3 同 row，print `moveThreat(3,r,1.2,"p")`，正確值應約 (2.53-0)/8.25 ≈ 0.31s；錯版會出約 0.7s 以上或負。

**P0-2｜玩家彈速漏乘 PLAYER_PROJ_MUL（game.js:16 / 1753）**
玩家彈實際速度 = `PROJ_SPEED * spd * 1.5`（8.25）。`moveThreat` L1542 只寫 `v = PROJ_SPEED * (p.spd||1)`，即 5.5。敵方用 `"p"` 時威脅時間會長 1.5 倍 → 龜型提早 0.5 倍時間避，避完彈仲未到，跟住又企返原位。
**出事情況**：避彈「成功」但無意義，玩家命中率冇跌（成功點 4 觀察唔到差異）；更差係 turtle 變相每 tick 都判有威脅 → 不停郁，違反「保持距離」。
**點重現**：同一發彈，比較 `moveThreat` 回傳 vs 實際 `hit` 時間（`p.c` 由 `PROJ_SPEED*1.5` 推進，1753）。

**P0-3｜「同一框架加權重」但 `pickMove` 重用會污染玩家（brief L4 vs L18）**
`pickMove`（1557-1577）寫死玩家語意：L1565 `enemy.c <= 4`、L1568 `hand.indexOf("wide"/"cannon")`、L1590-1592 玩家 hold 邏輯，而**L1554 `holdTicks` 係模組級全域**。敵方若 call `pickMove` 或改佢簽名，`holdTicks` 會被打亂 → `playerAI` 持槍 3 tick 行為改變 → 違反 L18「唔掂玩家 playerAI／pickMove」同成功點 5「玩家側零變化」。
**出事情況**：round-07 #2 充能窗口／持槍時序變，玩家側靜默改咗而冇人為意。
**點重現**：實裝後 `__t.state()` 連跑 10 秒，比對玩家 `r` 變動序列同改動前備份；或直接 grep 有無第二個 call `pickMove(` 嘅位置。

**P0-4｜round-07 用 `met`（brief 歸 turtle）做傷害靶 —— 真正衝突（brief L26 指錯對象）**
round-07:23 `__t.setOpp('met')`；#1（L40-78）同 #4（L129-151）都係 `setPos({c:4,r:s.e.r},{c:5,r:s.e.r})` 再 `fireBuster()`，靠「敵同 row + 距離 1 格」保證命中，斷言 `d1===10 && d2===40`、`rangeHit.dmg>=10 && rangeHit.eC===5`。
turtle 一避（met moveMs=900，每 tick 有約 15-20% 機會落喺「開火→命中」嘅 ~0.15s 窗口內）→ 冇 `hurtE` → d1 保持 0 → 靠 6 次重試救；#4 亦只喺命中時才設 `rangeHit`。
**出事情況**：兩條變機率性。72/72 要求 deterministic，CI 會 flake 紅；而 brief L20 講明「唔改測試斷言」→ 只能改設計（例如 turtle 只避「非貼身／遠距」彈）或加 test-only 免疫。
**點重現**：實裝後 `cd ego && for i in 1 2 3 4 5; do node --import ./ego-shim.mjs round-07.mjs | grep '"pass"'; done`，睇有冇 <6/6。
**（附）** round-08 #12（L313-314）讀 `r6-*.err`/`r7-*.err` 舊 log 檔做「回歸」，唔會即時受影響，但任何人重跑並覆寫呢啲 log 就會連鎖紅。

**P0-5｜「唔改 pushRate」同三性格設計自相矛盾（brief L19 vs L7/L8/L34）**
敵 c 由 5 開始、`COLS=6`（game.js:4），`enemyAI` 只會 `enemy.c--`（1627），**冇任何 c++ 路徑**。所以：
- 「rush 前壓權重高」＝必須提高 push 機率 → 就係改 pushRate 語意；
- 「turtle 保持距離 c 唔好細」＝唯一實現係「唔前壓」＝ pushRate 0，或新增 c++ 後退（現時根本冇）。
brief L34 自己列出呢個風險但冇裁決。實裝者只能二選一，兩邊都會改到數值行為。
**點重現**：唔使跑，讀 1626-1627 已證。要求 brief 補一句「style 乘數作用喺 push 機率（rush ×1.5 / turtle ×0 / rhythm 不變），pushRate 欄位數值本身唔改」。

**P0-6｜rhythm 拍子計數器存放位置冇寫（brief L15）**
前科：`setMetFireMs`（game.js:3843）直接 mutate 共用常數 `enemy.def.fireMs`。若照抄把 counter 放 `enemy.def`（即 `OPPONENTS[i]` 常數），會跨場殘留、跨 `setOpp` 殘留；放 `enemy` 就每次 `restart()`（1884 新建物件）自動歸零。
**出事情況**：打第二場時敵人「節奏」由中途相位開始，行為不可預期；`setMetFireMs` 呢類 clearTimers+startTimers 重排亦會令相位不一致。
**點重現**：`__t.setOpp('quick')` → 等 3 tick → `__t.setOpp('met')` → 再 `__t.setOpp('quick')`，觀察第一次移動延遲應同新開局一致。

---

## P1（會造成矛盾／返工）

**P1-1｜「每 N 拍先郁」實質改咗 moveMs 語意（違反 L19）**
`enemyAI` 由 `setInterval(enemyAI, oppDef.moveMs)` 驅動（1922）。rhythm 隔 N tick 才郁＝有效移動週期 N×moveMs。L19 寫「唔改 moveMs」字面成立、實際行為改咗。brief 應明寫「N 由 style 決定、moveMs 仍是 tick 基準」，否則審查/驗收看唔出。

**P1-2｜威脅模型只覆蓋普通直彈，wide/homing/bomb 全部漏**
`moveThreat` L1541 只 `p.r !== rr` 過濾；但命中判定（1758-1786）：
- wide：`Math.abs(enemy.r - p.r) <= 1` —— 威脅 3 行；
- homing：`p.r` 追 `enemy.r`（1774-1775），必然命中；
- bomb：`p.c >= p.targetC` 即 `bombLand`（1773），落點炸。
龜型用「同 row 過濾」會覺得 wide/homing/bomb 冇威脅 → 照企 → 被 wide 打中，玩家會覺得「AI 蠢」；反之若 brief 想 turtle 連 wide 都避，就要寫明 horizon 內 wide 3 行。
**點重現**：turtle 場手動射 wide（c 差 2、row 差 1），觀察敵有冇避。

**P1-3｜12 隻分類冇交代 tourneyOnly 邊界（brief L7-9）**
自由對戰只用 4 隻（met/guts/quick/shadow），其餘 8 隻 `tourneyOnly:true`（23-34）。brief 只列名字，冇講：
- 4 隻自由對戰分到 turtle/rush/rhythm 各 1-2 隻 → 新手場（met=turtle）立即變最難；
- 比賽 bronze 係 met/quick/guts（39），剛好三種性格各一 → 難度曲線會被重排。
**點重現**：讀 39-41 對照 brief L7-9。

**P1-4｜冇 test-only 鉤，成功點 4 不可重現（brief L28）**
`__t.roster()`（3808-3811）係白名單，加 `moveStyle` 要改生產檔嘅 debug 鉤（唔算改測試檔，但 brief 冇提）。L28「實機 probe 三種性格各射一輪」冇客觀門檻（「前壓次數」「避彈成功率」點量？樣本幾多？），無法驗收，亦冇 `__t.setMoveStyle` 令將來測試可 pin 行為。
**點重現**：睇 3804-3812，`moveStyle` 唔會出現在 roster 輸出。

**P1-5｜存檔相容：brief 零字，但兩個前科要防（brief 全文無提）**
`progress.opponents` 只有 `{current, cleared}`（3497），`saveGame` 係白名單複製＋`loadGame` `mergeSave(defaultSave, obj)`（3534-3550）。正確做法＝`moveStyle` 只放 code 常數、唔入存檔。
風險：若照 `setMetFireMs` 前科去 persist／mutate，round-06 #1（L22-29）用舊 v1 存檔做 migration 斷言，任何新**必要**欄位缺 default 就會 `s1.errs !== 0` 或 `cur` 走樣 → 直接紅。
**點重現**：round-06 #1 已係現成回歸；另加：舊 save → reload → 開比賽 → 敵人性格仍在。

**P1-6｜rhythm 提前 return 會唔會漏 `render()`（1628）**
現 `enemyAI` 尾必定 `render()`。若 rhythm 在「唔係郁嘅拍」early return，敵人 DOM 位置要等 gauge timer（1924-1928，每秒）才刷 → 視覺上位置滯後最多 1s。`chk_visual_v1` 係快照式檢查，未必捉到，但實機睇落似 lag。
**點重現**：rhythm 場連續截圖 1s × 5，比對敵人 `.cell` 位置更新時機。

---

## P2（清晰度）

- **P2-1** brief L12 寫「OPPONENTS 22-40」；實際陣列 22-36、12 條 def 喺 23-34。唔影響實作，但審查對行號會撞板。
- **P2-2** L27「chk_visual_v1 維持 11/12（唯一紅＝已證 pre-existing 嗰條）」冇寫係邊條 check，接手人無法自行判斷綠定紅。應寫死 check 名（`ego/chk_visual_v1.mjs` 係 `results` 陣列、`pass/results.length`，L229-231）。
- **P2-3** L9 rhythm 包 `Forte`（boss，hp 2000、fireMs 1800）：規律移動＝送分，boss 會變最易。brief 冇寫補償（例如 Forte 用 rush 或 rhythm 週期較短）。
- **P2-4** L4「候選格評分加權重」同 L14「moveThreat 參數化」之間，冇寫**邊個函式**做加權（新 `enemyPick`？改 `pickMove`？）。P0-3 已講唔可以改 `pickMove`，brief 應明講「新增獨立 `enemyPick`，唔重用 `pickMove`」。
- **P2-5** 冇寫「敵方 c 永不增加」呢個既有事實，令 turtle 設計（L8）讀落似可向後退，實裝者可能誤加 c++（會直接撞 round-07 #4 `eC===5`）。

---

## 總結

**No —— 唔可以直接落手實裝。** 必補：① `moveThreat` 對 `dir=+1` 嘅帶位公式同 `PLAYER_PROJ_MUL`（P0-1/2）；② 明確講清 turtle 避彈同 round-07 #1/#4（met 為靶、斷言 `eC===5`）點共存（P0-4）；③ 裁決 pushRate 矛盾（P0-5）；④ 拍子 counter 放 `enemy` 而唔係 `enemy.def`（P0-6）；⑤ 講明用獨立 `enemyPick` 唔碰 `pickMove`/`holdTicks`（P0-3）。
