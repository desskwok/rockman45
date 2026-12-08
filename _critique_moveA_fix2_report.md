# 第二輪獨立挑刺報告 — moveA fix2（同行持槍例外）

審查員：獨立挑刺（只讀，冇改任何生產檔）
審查對象：`prototype/src/game.js`（CRLF）現行 code，逐行對過任務紙 diff，verbatim 一致（1599、1626-1641 同紙完全對得上；`build/index.html` 內 `holdTicks` 出現 5 次 = src 5 次，已出貨）

## 結論速覽

| # | 項目 | 判定 |
|---|---|---|
| 1 | `holdTicks` 生命週期會唔會卡死 | **查過、冇事**（有界 0..3）；但**跨戰鬥殘留**（P2） |
| 2 | 例外條件本身有冇漏洞 | **有 P1**：對行命中率倍增 + 註釋講嘅「彈一入窗口即失效」在 tick 粒度下唔成立 |
| 3 | 同其他分支／系統交互 | **查過、冇事**（除下面 P2 兩條） |
| 4 | 邊界（gauge／cannon／gameOver） | **查過、冇事**；`cannon 冇子彈` 係唔存在嘅狀態（P2 說明） |
| 5 | 探針掛勾有冇生產風險 | **查過、冇新增風險**；但 A3 驗唔到 P1 想驗嘅嘢（P1，測試盲區） |

---

## 1. `holdTicks` 生命週期

### 1a. 會唔會 >3 / 歸零後唔郁／卡死 — 查過、冇事

逐條路徑推過：

- 1599 宣告一次（IIFE scope），全域只喺 1626／1633／1635 三處被寫。
- 1626：`player.r !== enemy.r` → 0（先於分支，即「一離行即清」）。
- 1631-1633：只在 `holdTicks < 3` 才 `++` ⇒ 上限硬性 3。
- 1635：else 分支一律歸 0，然後即刻 1637-1640 行 `pickMove` 並賦值。
- 1639-1640：`dirs` 由 1637/1638 砌，`ROWS = 3` ⇒ `dirs.length >= 1`（任何 r 都至少有一個上下鄰格）⇒ `pickMove` 唔會返 null（1603 只在空池返 null）⇒ **必然真係郁**。
- 敵人行數值：`enemyFire` 只在 1673 讀 `player.r`，唔會寫 `player.c/r`；`enemyAI` 只改 `enemy.*`；`vacuum`（1319）會改 `player.c` 但唔改 `holdTicks`，唔會令計數失控。

⇒ 冇任何路徑可以令 `holdTicks > 3`，亦冇「歸零之後唔郁」（歸零嘅唯一入口就係 1635 嘅 else，同一個分支入面就會行 `pickMove`）。**查過、冇事。**

### 1b. P2 — 跨戰鬥殘留，新局開頭會白企最多 1 秒

- 邊一行：1599 宣告、1626/1635 只喺 `playerAI` 內清零；`restart()`（1889 `clearTimers`、1923 `player = {...}`、1931 `hand = [...]`、1950 `startTimers`）**冇清 `holdTicks`**。
- 乜情況出事：上一局喺 hold 中途結束（`holdTicks = 1` 或 `2`）→ 新局 `player = {c:0, r:1}`（1923）而 `enemy = {c:5, r:1}`（1924），**開局就已經同行**；如果新局手上又有 wide/cannon，第一個 tick 就會攞住殘值繼續 hold（例如殘值 2 → 再 hold 1 tick；殘值 3 → 即場必郁，反而冇事），令新局開頭無謂企定 0.5~1s。
- 影響：只係開局 1 秒嘅走位遲滯，冇 crash、冇失衡（`holdTicks` 有界），但屬「state 洩漏」級衛生問題。
- 重現：`__t.startBattle()` 後手動令 `holdTicks` 停在 2（例如打一場 wide 手牌、同行、無彈，等 2 個 tick 後即刻 restart）→ 新局第一 tick 位置不變（原本舊 code 第一 tick 必郁）。
- 建議（唔係我做）：`restart()` 內同 `chargeStart = 0` 一齊加 `holdTicks = 0;`，或喺 `startTimers` 前清。

### 1c. P2 — `gameOver` 期間 playerAI 仍然跑，計數繼續

- 邊一行：1624-1625 `playerAI()` 只 guard `!player || !enemy`，**冇 `if (gameOver) return;`**（對比 1672 `enemyFire`、1658 `enemyAI` 都有）。
- 乜情況出事：玩家死咗之後個 interval 未清（`clearTimers` 要等 restart／開框），`playerAI` 每 500ms 照跑，hold 分支照 `holdTicks++`，令 1b 嘅殘值更容易係 2/3；亦會對屍體 `render()`／`pickMove`。
- 影響：純粹加深 1b 嘅殘留（本身已有界），唔會二次傷亡。
- 重現：任何一場戰敗後 1.5s 內按 restart，觀察新局首 tick 有否企定。
- 註：呢個係既有設計（第一輪之前就冇 gameOver guard），**唔係今次 diff 引入**，但今次 diff 令它多咗一個可見後果。

---

## 2. 例外條件本身嘅漏洞

### 2a. P1 — 對行命中率倍增；「彈一入 1.2s 窗口例外即失效」在 500ms tick 粒度下唔成立

- 邊一行：1631-1632（條件）＋ 1961（`setInterval(playerAI, 500)`）＋ 1835（敵彈命中帶）＋ 1673（`aim === "playerRow"` 用 `player.r`）。
- 事實鏈：
  - 命中帶（1835）：`p.c+0.12 >= player.c-0.35 && p.c-0.12 <= player.c+0.5` ⇒ 觸發點係 `p.c = player.c + 0.62`，即 `moveThreat` 條帶完全對得上（1589-1594），呢部分**冇事**。
  - 敵彈速度 `PROJ_SPEED * spd = 5.5`（15、1587），`enemyFire` spawn 喺 `enemy.c + 0.5`（1679）。敵前壓下限係 c=3（1667 `if (enemy.c > 3 ...)`）。
  - 取最貼身：player `c=2`、enemy `c=3` → spawn `3.5`，入帶 `2.62` ⇒ 飛行 `0.88` 格 ⇒ **0.16s** 就中。玩家 `c=2`、enemy `c=4` → 0.34s。玩家 `c=1`、enemy `c=3` → 0.34s。
  - `playerAI` 每 **500ms** 才 check 一次 `moveThreat`。0.16~0.34s < 0.5s ⇒ **子彈喺兩個 tick 之間出世並且喺下一個 tick 之前已經命中，`moveThreat` 根本冇機會睇到它**。
- 乜情況出事：`aim: "playerRow"` 嘅敵人（GutsMan 24、ShadowMan 26、AquaMan 28、WindMan 33、Forte 34；本傳主線就有 GutsMan，fireMs 2000、pushRate 0.35）喺 c=3/4 開火，而玩家正 hold 喺同行 c=1/2 → 企定食 14~16 傷，而 hold 令「開火嗰刻玩家一定喺敵人行」由舊 code 嘅大約一半機會變成 **100%**。
- 對比舊行為（唔 hold）：同行分支每 tick 必郁，玩家喺敵人行嘅時間約一半，食彈期望值大約係一半；新 code 係「必中行」。所以呢個修法**將 playerRow 類敵人嘅對行傷害期望拉高大約一倍**，換嚟 1.5s 嘅穩定輸出。呢個 trade 值唔值可以拗，但任務紙嘅註釋寫住「彈一入 1.2s 窗口 moveThreat 即非 Inf，例外自動失效 → 照舊每 tick 必郁避彈」，**呢句在近距離係假嘅**——子彈可以喺窗口內出世兼喺下個 tick 前命中，例外冇機會失效。
- 重現（最簡）：
  1. `__t.startBattle()` 揀 GutsMan，`__t.setHand(["wide",null,null,null,null])`，`__t.setAuto(true)`。
  2. `__t.setPos({c:2,r:1},{c:3,r:1})`，等 `playerAI` 連續 2 個 tick（此時應該 hold，r 不變）。
  3. 等 `enemyFire` 節拍（≤2000ms）→ 敵彈由 3.5 飛到 2.62 只需 0.16s，`hp` 直接 -16；期間 `playerAI` 冇任何機會逃。
  4. 對照：同一場景但 `setPos` 前把 `hand` 清空（唔 hold）→ 同一 tick 內玩家已換行，同一發彈會「射空」（1835 條件的 `player.r === p.r` 失敗）。
- 備註：傷害量 16 vs 玩家上限 1000（5、2402）⇒ **唔係 P0**（唔會一擊致死），但屬「修 bug 引入新嘅穩定失血」，兼且同註釋所述相反，屬 P1。
- 可考慮嘅收窄（僅建議）：加距離閘（例如 `player.c <= enemy.c - 2.25`，即 0.5s 飛行距離以上）或對 `enemy.def.aim === "playerRow"` 時縮到 1 tick。

### 2b. P2 — hold 長度 1.5s 恰好等於 `CHARGE_MS` 1500ms，第一個 hold 週期永遠食唔到滿氣大彈

- 邊一行：1632 `holdTicks < 3`（3×500 = 1500ms）＋ 11 `CHARGE_MS = 1500` ＋ 7 `AUTO_MS = 700` ＋ 1701 `useCharged = ready && (!_auto || rowMatch)`。
- 乜情況出事：入行嗰刻充能未滿 → hold 內兩發 autoFire 落在 ~0.7s、~1.4s，兩發都 `ready === false` ⇒ 得 10 傷普彈；到 1.5s 充能剛剛好滿，但同一刻 `holdTicks` 到 3 被踢出敵人行 ⇒ 40 傷大彈要等**下一個** hold 週期才射得出（好處係 `busterUntil`/`chargeStart` 有保留，1698/1708 唔會白蝕）。
- 影響：P1 修嘅收益由「1.5s 內一發 40 傷」退化成「兩發 10 傷」，要 2 個週期（約 4~6s）才兌現一次大彈。唔係 bug，係調參數（hold 3 tick vs CHARGE 1500ms）撞正。
- 重現：`__t.setAuto(true)`、開局即 `setPos` 同行、`setHand(["wide",...])`，用 devtools 觀察 `projs` 內 `cls`：頭 1.5s 只會見到 `"buster"`，見唔到 `"buster charged"`。

### 2c. 查過、冇事嘅部分（item 2 其餘）

- `moveThreat` 假 Infinity？**冇**：
  - 只計 `p.side === "e"`（1586），自己彈唔會誤判為威脅 ✓。
  - `p.r !== rr` 用嚴格相等；敵彈 `r` 由 `enemyFire`/`spawnProj` 比整數，`placeProj`（574-577）只寫 DOM style，**唔會**改 `p.r` 成小數 ⇒ 唔會有「行數對唔上而漏判」✓。
  - `spd` 有乘入（1587-1588）⇒ ShadowMan 隱身三連彈 `spd 1.4`（1330-1332）都算得到 ✓。
  - `v <= 0` 有 guard ✓。
  - 覆蓋範圍：敵 spawn 最遠 5.5 格、5.5 格/s ⇒ 最長 1.0s < horizon 1.2s ⇒ **所有飛行中敵彈都一定入到窗口**，冇「遠彈漏判」✓（近彈漏判見 2a，唔關 horizon 事）。
- 撞／近戰：`enemyAI` 前壓下限 c=3（1667），玩家 c ≤ 2 ⇒ **冇接觸傷害機制**，hold 唔會俾敵人撞 ✓。
- 隕石（1296-1309）：落點係 impact 當刻玩家位置（1303），`d` 必為 0 ⇒ 必中 30 傷——即係「郁唔郁都中」，hold **冇加劇** ✓（但順帶一提：`moveThreat` 完全唔識隕石，AI 對它零反應，屬既有問題）。
- 種子（1281-1292）：隨機格，企中即 -傷並消耗；AI 本來就唔避，hold 冇改變性質 ✓。
- 吸風（1310-1324）：會直接改 `player.c`（1319），hold 期間「企穩」會被外力搬走 —— 唔會壞，但代表 hold 嘅「企穩」前提唔係絕對；屬觀察，唔算 bug。

---

## 3. 例外同其他分支／系統嘅交互

### 3a. 查過、冇事

- **渲染**：`render()` 在 1654，喺 if/else 之外 ⇒ hold 期間照 2Hz render，唔會視覺凍結 ✓。
- **集氣 gauge**：1964-1968 自己一條 1000ms interval，同玩家有冇郁完全無關 ✓。
- **autoFire**：1853-1857 由 rAF `frame()` 驅動，同 `playerAI` 解耦；`fireBuster` 1701 用 `rowMatch` 決定射唔射滿氣大彈 —— 即係 hold 正正係「餵」呢個 branch，設計對得上 ✓。
- **卡牌／`selected`**：`fireSelected`（1715-1720）只查 `selected`／`hand`／`chipUntil`，同玩家位置無關 ✓。
- **暫停**：開框路徑全部 `clearTimers()`（2056、2263、2513、3008、3190、3442）⇒ modal 期間 `playerAI` 唔會跑，唔存在「彈停咗但 AI 照 hold」嘅假安全 ✓。
- **`dirs`/`cand` 殘留**：hold 分支唔用 1627 嘅 `dirs`／`cand`，兩者係每個 tick 重新 `var` ⇒ 冇跨 tick 污染 ✓。
- **同格禁止**：同行分支（1637-1640）冇 1649 嘅「唔准踩敵格」guard，但玩家 c ≤ 2、敵人 c ≥ 3 ⇒ 物理上踩唔到 ✓（既有寫法，唔係今次引入）。

### 3b. P2 — 敵人隱身期間 hold 純粹白燒

- 邊一行：1697 `if (_auto && invisUntil > Date.now()) return false;` ＋ 1325-1337（ShadowMan 隱身 1.5s 一輪）。
- 乜情況出事：敵人隱身 1.5s 內 autoFire 一律 `return false`，但 1631 嘅 hold 條件只睇手牌／威脅，照 hold 3 tick ⇒ 企足 1.5s 零輸出，之後照樣被踢出行。純浪費，唔會壞。
- 重現：ShadowMan 場，等 `__t.state()` 見到隱身（`invisUntil` 生效）同時手上 wide、同行、無彈 → r 連續 3 tick 不變但 `projs` 冇新增玩家彈。

### 3c. P2 — 敵人中途換行，hold 收益蒸發但唔會補償

- 邊一行：1626（`player.r !== enemy.r` → 清 0）＋ 1642（30%~90% 行動率閘）。
- 乜情況出事：Met `moveMs 900`，1.5s hold 橫跨 ~1.67 次敵人移動 ⇒ 敵人一半機會中途換行；換行後下一個 tick 只會入 1642 嘅 `Math.random() < 0.3` branch，**30% 機會企定乜都唔做**。即係「為對行而企」變成「企完敵人走咗，自己又企多一兩個 tick」。
- 影響：節奏拖慢，唔係錯誤；但 A3 探針（70ms pin）正正遮蓋咗呢個情況（見 5b）。
- 重現：Met 場，wide 手牌、同行、無彈，pin 敵人唔做，改用真實節拍：hold 第 1~2 tick 內敵人 `enemyAI` 換行 → 位置 trace 會見到「r 不變（hold 中斷）→ 之後 1~2 tick 仍然唔郁」。

---

## 4. 邊界情況

### 4a. 查過、冇事

- **hand 持 wide 但 gauge 唔夠**：hold 條件（1631-1632）同 gauge／`CHARGE_MS` 完全無關，hold 照發生，射嘅係 10 傷普彈 —— 冇錯誤，只係收益細（同 2b 一齊睇）。
- **cannon 冇子彈**：**唔存在呢個狀態**。`cannon` 係 `kind: "shot"` 嘅卡（98），冇 ammo 概念；`fireSelected`（1720-1725）只查 `hand[selected]`，射完就 `hand[selected] = null` ⇒ 手上有 cannon 就代表仲有一發。所以 `1631` 用 `indexOf("cannon")` 做條件唔會出現「持住但射唔到」嘅鬼狀態 ✓。
- **AI 自己唔會出卡**：`fireSelected` 只由 touchbar／鍵盤／`__t` 呼（2007、2025、2145）⇒ hold 對 wide/cannon 嘅實際作用係「等人撳卡時行數對得上」，唔會出現 AI 誤用卡 ✓。
- **gameOver 期間 hold**：見 1c（殘留加深，唔會 crash、唔會二次傷害，`hurtPlayer` 1221 有 guard）。
- **overlay 期間 hold**：timers 已清（見 3a）✓。
- **`hand` 未初始化**：1931 喺 `restart()` 內同 `player` 同一個同步區塊設定，而 `playerAI` 1625 有 `!player` guard ⇒ `hand.indexOf` 唔會撞到 undefined ✓。

---

## 5. 測試掛勾／探針

### 5a. 查過、冇事（冇新增生產風險）

- 今次 diff **冇**加任何 `__t` 出口（`holdTicks` 冇暴露，grep 全檔只有 5 處、全部喺 `playerAI` 內）⇒ 生產 surface 冇擴大。
- 70ms pin loop 住喺 `ego/_moveA_probe.mjs`（109-124），係外部腳本，唔會入 `build/index.html` ✓。
- 既有 `window.__t`（3661）本身就係無條件暴露（`setPos` 3698、`setHand` 3693、`spawnE` 3879、`moveThreat` 3880、`pickMove` 3881）——呢個係上一輪 moveA 已出貨嘅測試面，任何人都可以在 console 改位置／手牌。屬既有風險，唔係今次引入；如果想收窄，可以喺 build 時換走 `__t`，但唔關呢個 diff 事。

### 5b. P1（測試盲區）— A3 驗唔到 P1 真正想驗嘅嘢，而且會靜靜地放過 2a

- 邊一行：`ego/_moveA_probe.mjs` 109（`__t.setAuto(false)`）、119-127（只 chk 位置，冇 chk hp）、108-118（70ms pin 死敵人 `(5,1)`）。
- 乜情況出事（三個獨立盲區）：
  1. **`setAuto(false)`**（109）⇒ autoFire 全程熄 ⇒ 「俾 autoFire 開到炮」呢個**唯一目的**完全冇驗過；就算 hold 有效但射唔出，A3 一樣綠。
  2. **只 chk `r`**（126-127）⇒ hold 期間食彈完全唔會 fail。實測 2a 嘅場景（GutsMan c=3、player c=2）即使 `hp` 被扣 16，A3 都照 PASS。
  3. **70ms pin**（111-118）⇒ 敵人永遠 `(5,1)`、永遠唔會換行、永遠唔會前壓到 c=3 ⇒ 2a（貼身）同 3c（中途換行）兩個最現實嘅情況都被 pin 抹平。
- 而且 A3 起手冇重設 `holdTicks`（`startBattle()` 唔清，見 1b），如果將來把 A3 搬去做第二輪（或前面加一段同行 hold 嘅測試），殘值 1/2 會令 `holdS[0].r === 1` 直接 fail —— **測試自身有 order 依賴**。
- 重現：把 `_moveA_probe.mjs` 109 行嘅 `setAuto(false)` 改成 `setAuto(true)`，並喺 126 前加一行 `chk(holdS.every(s => s.hp === hp0), ...)`，再對 GutsMan 跑 → 大機會即刻紅（視 enemyFire 相位）。
- 建議（唔係我做）：A3 加 (i) `setAuto(true)` 版本、(ii) hp 不變斷言、(iii) 一個「敵 c=3 + playerRow」貼身案例。

---

## 總評

- 唔見 P0：`holdTicks` 有界、`hand` 唔會 undefined、冇 crash 路徑、玩家 HP 1000 而單發 10~16 傷，唔會一擊致死。
- 一個真 P1（2a）：修 P1（企唔穩開炮）嘅代價係對 `aim: "playerRow"` 敵人嘅對行命中率大約翻倍，而任務紙註釋對「1.2s 窗口」嘅安全保證在 500ms tick + 0.16s 貼身彈速下講得過滿。
- 一個 P1（5b）係驗證方法論：A3 關咗 autoFire、只量位置、又 pin 死敵人，等於驗「有企定」但冇驗「企定有冇用」同「企定有冇蝕」。
- 其餘 P2：跨戰鬥殘留、gameOver 唔 guard、hold 1.5s == CHARGE_MS 1500ms 撞期、隱身白燒、敵人換行收益蒸發、A3 對 `holdTicks` 有 order 依賴。
- 已核實生產檔**冇被本審查改動**（本報告之外零寫入）。
