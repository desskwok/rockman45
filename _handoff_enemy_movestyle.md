# 交接：rockman45 敵方 3 種走位性格實裝（斷點接力）

> 寫於 2026-12-09（主人要求重開電腦）。任務：按 `_brief_enemy_movestyle.md`（v2 契約）改 `prototype/src/game.js`，完成 7 項驗收。

## ✅ 已完成（已驗證）

**1. 程式已實裝並通過語法／編碼檢查**
- 備份：`prototype/src/game.js.bak-movestyle-20261209`
- 應用腳本：`_apply_movestyle.py`（可重跑，全部 rep 有 count==1 斷言）
- `node --check game.js` → **NODE_OK**
- 編碼：BOM=False、CRLF=4190、bareLF=0、lone_CR=0（完全保持 CRLF 無損）

**2. 改動內容（全部照 brief v2）**
- `OPPONENTS` 12 隻各加 `moveStyle`：
  - rush = guts / aqua / shadow / wind / **forte**
  - turtle = met / ice / elec / wood
  - rhythm = quick / fire / star
- `moveThreatSide(cc,rr,horizon,side)`：side="e" 原公式一字不動；side="p" 鏡像（入帶 cc-0.47、出帶 cc+0.62、速度 ×PLAYER_PROJ_MUL）
- `moveThreat` 改為封裝 `moveThreatSide(...,"e")` → 玩家側 call site 零變化
- 新建獨立 `enemyPick(dirs, style)`（冇重用 `pickMove`，冇污染玩家）
- `enemyAI()` 按 `enemy.def.moveStyle` 分支；所有分支結尾行 `render()`；rhythm early-return 都有 render
- 節奏拍子計數器放 **`enemy` 對象**（`enemy.rhythmDir`），冇放 `enemy.def`
- 冷靜期：`enemy.moveAt = Date.now()+1500`（enemy 物件建立時設），enemyAI 開頭檢查，round-07 衝突裁決
- 只經現有 `setInterval(enemyAI, oppDef.moveMs)` 驅動，**冇另開 timer**
- `__t.roster()` 白名單已加 `moveStyle`
- baseline `pushRate` 前壓行保留（做候選格之一）

**3. 已收嘅驗收證據**
- `run4.py` **72/72 全綠**：round-06 13/13、round-07 6/6、round-08 13/13、round-09 13/13、round-10 21/21、round-11 6/6
- `round-07` 單跑 **6/6 綠**（詳見 `ego/_ms_r07_f2.out`，d1=10 d2=40 全中）
- `round-06 #12_resume` 綠（冷靜期冇破壞 resume 簽名）

## ⏳ 未完成（接手要做）

**A. round-07 連跑 10 次全綠（flake=FAIL）** —— 阻塞中，非代碼問題
- 症狀：CDP/browser 抖 —— `Inspected target navigated or closed`、run 挂住 100-124s timeout、`stdin is not a tty`（背景冇 tty）
- 已知原因（事實卡）：多個子AI／多個 shim 搶同一 CDP page 9222 → PARSE FAIL flake
- 現場有大量殘留 chrome（28/11 起）＋今日 00:55/00:57 嘅 node，**重開機後會清走** → 重開後應順暢
- 做法：`cd C:/Users/kwoky/Temp/rockman45/ego && python run4.py` 先確認；再逐個 `node --import ./ego-shim.mjs round-07.mjs` 跑 10 次（**必須前台有 tty**，唔好 background），用 `_ms_flake_run.py`（已寫，retry 逻辑齊）或手動收集。10 個 `"pass":6,"total":6` 先算過
- 如果 10 次有紅 → 按 brief 把冷靜期 1500ms 加到 **2500ms**（改 `game.js` 內 `Date.now() + 1500` → `+ 2500`，唔准改測試檔），再驗 10 次

**B. chk_visual_v1 維持 11/12**
- `cd ego && node --import ./ego-shim.mjs chk_visual_v1.mjs`（唯一紅應係 pre-existing `pose_shoot_200ms`）

**C. 實機 probe 三種行為差異（交實數）**
- 已寫好 `ego/_ms_probe.mjs`（新檔，未跑）：量向前移動次數、row change 間隔（rhythm 固定拍子）、威脅試驗 8 次 hit/leftRow
- 跑：`node --import ./ego-shim.mjs _ms_probe.mjs`（**前台 tty**），輸出 JSON
- 注意：probe 內 `setOpp` 冷靜期後才開始量；如 hang 同上係 CDP 抖

**D. 玩家側零變化驗證（驗收 5）**
- 已由 run4 全綠間接證；如要硬證，可對比改前後 `moveThreat` 舊入口輸出（備份檔 `game.js.bak-movestyle-20261209` 有舊版）

**E. 交貨前挑刺（記憶庫硬規則）**
- 改生產嘢要 spawn 獨立「挑刺」子AI 審 diff（任務紙只俾 diff＋背景，唔准透露我嘅結論）。報告繁體中文，逐項「邊一行＋乜情況會出事＋點重現」分 P0/P1/P2

## 檔案清單
- `prototype/src/game.js`（已改）、`prototype/src/game.js.bak-movestyle-20261209`（改前備份）
- `_apply_movestyle.py`（實裝腳本，可重跑／可還原思路）
- `ego/_ms_probe.mjs`、`ego/_ms_flake_run.py`（驗收工具，新檔）
- `ego/_ms_r07_f2.out`（round-07 6/6 證據）、`ego/_ms_r07_f1.out`（infra crash 樣本）
- `_brief_enemy_movestyle.md`（契約）

## 快速重開後第一步
```
cd C:/Users/kwoky/Temp/rockman45/prototype/src && node --check game.js   # 應 NODE_OK
cd ../../ego && python run4.py                                          # 應 72/72
```
