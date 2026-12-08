# 挑刺報告 — 走位升級 A（rockman45 playerAI）

審查對象：`prototype/src/game.js` L1580-1644（`moveThreat`/`pickMove`/`playerAI`）＋ L3868-3871（`__t` 掛勾 4 行）。
方法：逐行對照任務紙 diff 與現行碼，並核對 stepProjs（L1776-1831）、spawnProj（L500-512）、敵人開彈來源（L1330-1332/1345/1668/1676/3735）、`__t` 曝露方式（L3650）。純唯讀，冇改任何檔。

## 結論摘要
- **P0：0 個**（冇當機、冇壞玩法級缺陷）。
- **P1：1 個** —— wide/cannon「主動對行」戰術與「同行必避」互相打架，造成對行震盪（規格 ① 與 ② 內在衝突）。
- **P2：4 個** —— 退後優先蓋過對行；horizon 邊界近似；`__t.pickMove` 未開戰誤用會拋錯；非敵彈扣血機制（hammer/seed/meteor/vacuum）唔在威脅模型內（規格明限「只計敵彈」）。
- 數學（tIn/tOut 符號、band 邊界、已飛過、方向假設、敵彈速度）全部核對正確。

---

## 1. `moveThreat` 數學（L1582-1597）

**本項整體：查過、冇事。**

- **band 邊界（L1589/L1591）**：stepProjs L1824 敵彈判定 `p.c+0.12>=player.c-0.35 && p.c-0.12<=player.c+0.5` 線性化即 `p.c ∈ [cc-0.47, cc+0.62]`。moveThreat 入帶用 `cc+0.62`（L1589）、出帶用 `cc-0.47`（L1591），**完全吻合**。查過、冇事。
- **tIn/tOut 符號（L1589-1591）**：敵彈向左（`dir=-1`），子彈在帶右側時 `tIn=(p.c-(cc+0.62))/v > 0`、`tOut=(p.c-(cc-0.47))/v > tIn > 0`，合理；已入帶 → `tIn<0` 於 L1593 clamp 0（當刻威脅）；已過 → `tOut<0` 於 L1592 continue。符號正確。查過、冇事。
- **已飛過（L1592）**：`if (tOut < 0) continue;` 正確剔除已越過帶的子彈。查過、冇事。
- **horizon 邊界（L1590）**：`if (tIn > horizon) continue;`（等於 horizon 仍算威脅）。只在 1.2s 邊界 ±1 幀有極微差異，無實質影響。**P2（已知近似，非 bug）**。
- **敵彈方向假設（L1586-1587）**：全檔所有 `side:"e"` 的 spawn（L1330-1332 手裏劍 spd1.4、L1345 暗 spd0.5、L1668 普彈 spd1、L1676 側翼、L3735、掛勾 L3868）**一律 `dir:-1`**，冇向右或停留的敵彈 → 假設成立。查過、冇事。
- **敵彈速度（L1587）**：`v = PROJ_SPEED*(p.spd||1)`。stepProjs L1783 對敵側唔乘 `PLAYER_PROJ_MUL`（1.5 只乘 `side==="p"`），故敵彈實際速度＝`PROJ_SPEED*p.spd`，與 moveThreat 一致。spd∈{1,1.4,0.5} 均有計。查過、冇事。
- **除零/NaN（L1588）**：`if (v<=0) continue` 防除零；若某彈 `p.spd` 為 NaN → 整條被當安全（`NaN<=0` 為 false、`tIn` NaN 令所有比較 false，不入 best）。實務不可能發生（spd 全是字面常數）。**P2 觀察**。
- **同行過濾（L1586）**：`p.r !== rr` continue；敵彈 `r` 全為整數 spawn，`player.r` 亦整數，嚴格相等判斷安全。查過、冇事。
- **範圍限制（P2）**：moveThreat 只掃 `projs` 內敵彈。其他扣血機制唔在內：hammer 震波 `player.r===wr` 扣 40（L1279）、seed 踩格扣 15（L1289-1293）、meteor 距離≤1.25 扣 30（L1303-1307）、vacuum 每 500ms 扣 8（L1319-1322）、bubble push 強移 `player.c`（L1263）。規格明寫「只計敵彈」，故屬**已知限制非 bug**；但 AI 對上述技能零閃避，玩家會覺得「避彈好叻但硬食技能」。列 P2 供後續。

## 2. `pickMove` 邏輯（L1600-1620）

**分支次序/回傳完整性：查過、冇事。但戰術有一項 P1 衝突。**

- **分支次序（L1607-1619）**：`safe` 非空 → 先試退後/對行 → 否則 safe 均匀抽；`safe` 空 → `late` 取最遲被撞 → 均匀抽。次序無矛盾、無死路。查過、冇事。
- **tac 空/非空（L1608-1614）**：`tac` 只在 `safe` 非空時累積；`if (tac.length) safe = tac;` 否則沿用整個 `safe`。空 tac 會退回全 safe，正確。查過、冇事。
- **late fallback 會否 null/空（L1617-1619）**：`safe.length===0` ⇒ 所有 dirs 的 eta 皆有限（tIn 已 clamp ≥0）；`bestEta` 由 `-1` 起取 max，必命中至少一個 ⇒ `late` 必非空 ⇒ 回傳非 null。**冇可能回 null/空陣**。查過、冇事。
- **mutate 輸入（L1604）**：就地寫 `dirs[i].eta`。playerAI 每次都 `dirs=[]` 重新建陣（L1624/1632），掛勾 `pickMove` 先 clone（L3870），外部陣列唔會被污染。查過、冇事。
- **P1 — wide/cannon「對行」與「同行必避」互打致震盪（L1611-1613 撞 L1625）**：
  - 邊一行：`pickMove` L1612 將候選移到 `safe[i].r === enemy.r`（主動對行）；但下一 tick `playerAI` L1625 見 `player.r === enemy.r` 即入「同行必避」分支，L1627-1630 必移走（免閘、每 tick 必郁）。
  - 乜情況出事：手上有 `wide`/`cannon`、玩家與敵唔同行、敵 `c<=4`、且冇「退後 tac」時。玩家會移去 `enemy.r` 行後，下一 tick 即刻被同行必避拉走 → `player.r` 在 `enemy.r` 與相鄰行之間 ping-pong，**永遠企唔穩對行**。cannon／集氣普攻需**精確同行**（替換分支 L1816 `enemy.r===p.r`；集氣亦只對同行 L1689-1690）才中，故對行戰術基本無效。
  - 點重現：`__t.clearTimers()` 停 AI → 手動設 `hand` 含 `"wide"`、`enemy.c=4`、令 `player.r !== enemy.r` → 恢復/手動反覆跑 `playerAI`，觀察 `player.r` 於兩行間來回、唔停留。寬散 wide 只需 ±1 行（L1793 `Math.abs(enemy.r-p.r)<=1`）故影響較細，但 cannon／集氣對行明顯失效。
  - 判定：屬規格 ①（同行必避）與 ②（wide/cannon 對行）**內在衝突**；實現如實照做但兩者互抵。非實作筆誤，但係設計級 P1，建議二選一（例：對行當 tick 改為「穩住對行、下一 tick 先避」，或同行分支在有 wide/cannon 時容許停留一 tick）。
- **P2 — 退後優先蓋過對行（L1608-1614）**：退後 tac 非空時，L1611 的 `!tac.length` 令對行分支完全跳過。即敵前壓（`enemy.c<=4`）時即使有 wide/cannon 都只顧退後、唔對行。規格 ② 兩者並列但冇明定優先，實現取「退後優先」。可接受，記錄供確認。
- **P2 — retreat 只認橫向左（L1609）**：`safe[i].c < player.c` 只命中 `c-1`（橫向退），縱向候選 `c===player.c` 不符。`player.c===0` 時退後 tac 恆空 → 正常 fallback。合理，冇事。

## 3. `playerAI` 整合（L1622-1644）

**整體：查過、冇事（行為差異皆屬預期升級）。**

- **同行分支（L1625-1630）**：dirs 只 up/down（改 r 唔改 c）。ROWS=3 下同行必有 ≥1 個 dir（L1627-1628 至少一邊成立），pickMove 必非空 ⇒ **每 tick 必郁，豁免行動率閘維持**。此分支 pickMove 的退後（c 不變）與對行（r 變≠enemy.r，因同行 enemy.r 即當前 r）tac 恆空 → 只走 safe/late 抽 = 「優先安全行」。符合規格。查過、冇事。
- **行動率閘（L1631）**：`Math.random() < Math.min(0.9, 0.3*spdMul(loadGame()))` 與 OLD 逐字相同，未動。查過、冇事。
- **enemy 格守衛（L1638）**：保留；但 AI 橫向最多到 `c=2`（`c<2` 才 c+1），而 `enemy.c` 最低 3（enemyAI 前壓下限，L1656 `enemy.c>3`），故 `cand.c===enemy.c` **永不成立**，守衛冗餘但無害。查過、冇事。（Skill push 可把 `player.c` 推到 >2，L1263 `Math.min(COLS-1,player.c+1)`；唯 dirs 生成仍只涵 `c-1` 與縱向，唔會撞敵格，安全。）
- **render()（L1643）**：每 tick 照 call，與 OLD 一致。查過、冇事。
- **回歸**：方向池、閘、enemy 格守衛、render 全保留。唯一行為差異＝同行由「純隨機」變「避彈優先」、非同行由「純隨機」變「避彈＋戰術」→ 皆為本次升級目標。查過、冇事。
- **P2 — pickMove 開頭空陣判斷（L1601）**：`if (!dirs.length) return null;`；playerAI 兩分支 dirs 恆非空（見上），故 cand 恆非 null，行為穩定，無「呆企」風險。查過、冇事。

## 4. 掛勾 4 行（L3868-3871）

**生產風險：查過、冇事（除 1 個測試誤用 P2）。**

- `window.__t` 係全檔常駐（L3650），**唔係** debug-only gating；但屬既有設計，早已有大量改狀態掛勾（`setPlayerHp` L3866、`forceEnemyFire` L3867、`killPlayer` L3677、`hurtPlayer` L3678）。新增 4 個同級：
  - `spawnE`（L3868）：會 `spawnProj` 注入敵彈（改狀態）。玩家除非自行開 devtools console 呼叫，正常操作碰唔到；與 `forceEnemyFire` 同級，**唔構成新風險**。
  - `moveThreat`（L3869）：純讀計算。
  - `pickMove`（L3870）：先 clone 輸入再改 clone，唔污染呼叫方陣列。
  - `clearTimers`（L3871）：清 4 個 interval；對應既有 `clearTimers`（L1566-1570），行為一致。
- **P2 — `__t.pickMove` 未開戰誤用會拋錯**：`pickMove` 內部讀 `enemy.c`/`player.c`/`hand`，但冇 null 守衛。主頁時 `enemy===null`（L2068 設 null）。若 dirs 非空且 `projs` 空（全 safe）→ 入 `if(safe.length)` 讀 `enemy.c` → **TypeError**。
  - 點重現：主頁 console 執行 `__t.pickMove([{c:0,r:0}])` → 拋 `Cannot read properties of null (reading 'c')`。
  - 影響：僅測試誤用；`__t.moveThreat`（純掃 projs）同 `clearTimers` 無此問題。玩家正常流程觸發唔到。列 P2。

## 5. 規格 vs 實現

| 規格 | 實現 | 判定 |
|---|---|---|
| ① 1.2s 前瞻避敵彈 | `HZ=1.2`（L1602）、只計 `side==="e"`（L1586） | ✓ |
| ②a 敵 c≤4 前壓→池內優先退後(c 更細) | L1608-1610 `enemy.c<=4` → `c<player.c` | ✓ |
| ②b 有 wide/cannon→池內優先去 enemy.r 行 | L1611-1613 | ✓（但有 P1 震盪、P2 被退後優先蓋過） |
| ③ 全威脅→最早被撞最遲 | L1617-1619 `late` 取 max eta | ✓ |
| ④ 都冇→均勻抽 | L1615 `safe[random]` | ✓ |
| 同行必避維持免閘、up/down 經同一挑選（優先安全行） | L1625-1630 + pickMove | ✓ |
| 30%×spd 行動率閘維持 | L1631 原封不動 | ✓ |

**偏差總結**：無實質功能偏差；唯一張力係 ①「同行必避」與 ②b「wide/cannon 對行」在同一 tick 上互相抵銷（見 P1）。另 wide/cannon 對行在退後 tac 非空時被略過（P2，規格未明定優先，屬容許解讀）。

---

## 分級索引
- **P0**：無。
- **P1**：pickMove 對行 vs playerAI 同行必避 震盪（L1611-1613 ↔ L1625-1630）。
- **P2**：
  1. 退後 tac 優先、蓋過 wide/cannon 對行（L1608-1614）。
  2. horizon 1.2s 邊界近似（L1590，設計取捨）。
  3. `__t.pickMove` 未開戰誤用拋 TypeError（L3870）。
  4. 非敵彈扣血機制（hammer/seed/meteor/vacuum）不在威脅模型（規格明限「只計敵彈」）。
