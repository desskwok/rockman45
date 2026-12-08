# Brief：敵方 3 種走位性格（v2 — 金魚審後修訂，P0-1~6 已裁決）

## 目標
敵方 12 隻對手由「純隨機郁」升級做 3 種走位性格，每隻歸一類；共用威脅計算框架，分類做 3 套評分權重（唔係 12 套 AI）。

## 三種性格（v2 分類）
- **rush 莽型**：前壓權重高、避彈敏感度低（威脅 ETA < 0.4s 先避，其餘照衝）→ GutsMan / AquaMan / ShadowMan / WindMan
- **turtle 龜型**：避彈敏感度高（ETA < 1.2s 即避）、候選格偏好遠離玩家（c 大者優先）→ Met / IceMan / ElecMan / WoodMan
- **rhythm 節奏型**：固定模式（上下來回）＋固定拍子，唔避彈；拍子以 moveMs 為基準 → QuickMan / FireMan / StarMan（Forte 見下）
- **Forte（最終 Boss）= rush**（金魚 P2-3：rhythm 唔避彈會令 Boss 變最易，改做最富侵略性）

## 技術做法（v2，含金魚 P0 裁決）
1. `OPPONENTS`（實為 game.js:22-36，defs 23-34）每隻加 `moveStyle: "rush"|"turtle"|"rhythm"`
2. `enemyAI()`（1617-1631）改為按 `enemy.def.moveStyle` 分支；**新建獨立 `enemyPick(dirs, style)`**（P0-3：禁止重用玩家 `pickMove`，佢寫死 `enemy.c<=4`／`hand`／全域 `holdTicks`，重用即污染玩家）
3. `moveThreat` 參數化為敵我雙向（P0-1/P0-2 數學修正）：
   - 新函式 `moveThreatSide(cc, rr, horizon, side)`：`side==="e"` 維持現行公式（敵彈 dir=-1，入帶點 `cc+0.62`）一字不動；`side==="p"` 係鏡像 —— 玩家彈 dir=+1，入帶點 `cc-0.47`、出帶 `cc+0.62`，速度要乘 `PLAYER_PROJ_MUL`（game.js:16/1753）
   - 玩家側 `moveThreat` 原 call site 全部照舊（行為零變化，驗收 5 驗證）
   - v1 威脅模型同玩家側對等簡化：只計直彈同行（wide ±1 行／homing／bomb 唔計 —— 玩家側本來都唔計，唔使更複雜）
4. 節奏型拍子計數器放 **`enemy` 對象**（1884 restart 新建），禁止放 `enemy.def`（P0-6：def 係共用常數，有 `setMetFireMs` mutate 前科，會跨場殘留）
5. 所有分支（包括 rhythm early return）結尾**必須行 `render()`**（金魚 P1：否則最多 1s 視覺滯後）
6. 新走位只准經現有 `startTimers` 嘅 `setInterval(enemyAI, moveMs)`（1922）驅動，**禁止另開 timer**（round-06 #12 隱形約束：`clearTimers()` 要夠殺）

## pushRate 裁決（金魚 P0-5「自相矛盾」）
「唔改數值」定義收窄：**唔改 def 入面任何現有數值欄位**（hp/moveMs/fireMs/pushRate/aim/dmg 一個字都唔動）。「前壓更多／保持距離」係**候選格評分規則**（行為），唔係改 pushRate —— 現有 `if (enemy.c > 3 && random < pushRate) enemy.c--` 嗰行保留做 baseline，rush 額外加分（多郁一步向前）、turtle 喺候選格入面偏向 c 大（但敵 c 現實上永不增加，只係「郁嘅時候唔好再向前」，金魚 P2-5 已知限制照寫明）

## round-07 衝突裁決（金魚 P0-4）
round-07 #1/#4 用 `setPos` 釘同行射 met，斷言 `d1===10 && d2===40`；met=turtle 一避就 flake。**v1 方案：敵方走位冷靜期 —— 開場頭 1500ms 敵方唔走位**（只維持現有 fire），之後先啟動。實裝時**必須驗：round-07 連跑 10 次全綠**先准收貨；如果 10 次入面仍然有紅，冷靜期加長到 2500ms 再驗（唔准改測試檔）。

## 限制（唔做咩）
- 唔掂玩家 `playerAI`／`pickMove`／玩家側 `moveThreat` 行為
- 唔改 def 任何現有數值、唔改命中判定 `stepProjs`、唔改 skillFx／招式
- 唔改 `ego/` 內任何測試檔同斷言
- 存檔相容：新欄位只讀 def，**禁止 persist 落 `rm45save`**（progress.opponents 只有 current/cleared，唔加嘢）

## 成功點驗
1. `node --check src/game.js` 綠
2. `run4.py` 72/72 全綠（round-06 13/13：#12 要靠「經 startTimers 驅動」成立）
3. **`round-07` 連跑 10 次全綠**（冷靜期驗證，flake=FAIL）
4. `chk_visual_v1` 維持 11/12（唯一紅＝已證 pre-existing 嗰條 `pose_shoot_200ms`）
5. 玩家側零變化：改前改後玩家走位行為一致（`moveThreat` 舊入口封裝唔變）
6. 實機 probe 三種行為差異：rush 前壓頻率 > 現況、turtle 避彈成功率可量度、rhythm 移動有固定拍子（輸出實數）
7. `__t` 探針如果要露 `moveStyle`，同步加入 `__t.roster()` 白名單（3808）

## 已知限制（照寫明，唔修）
- 敵 c 永不增加（現行只有 `c--`），turtle「保持距離」實際表現係「唔好再向前」
- v1 威脅模型唔計 wide ±1 行／homing／bomb（同玩家側對等）
