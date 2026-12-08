# Brief v2：rockman45 實裝 6 個已揀選戰鬥效果入真遊戲（金魚審後修訂版）

## 目標
將 prototype/fx-gallery.html 中用戶已揀選嘅 6 個效果實裝入遊戲（prototype/src/ → build.py 合併出 build/index.html）：
1. **smooth（格跳改平滑移動）** — 只改 render 層：cellXY 嘅 `Math.round(r)/Math.round(c)` 改做保留小數嘅平滑定位；**狀態層 player.c/r、敵人 AI、傷害判定一律唔郁**（狀態照舊，純繪製平滑）
2. **spark（命中火花）** — 攻擊命中時（hurtEnemy 命中分支）爆火花：光條＋碎片，參考 fx-gallery 第 2 卡 spark（最新版，檔內卡名 `<h2>2. 命中火花</h2>` 附近）
3. **boom（死亡爆炸）** — 現有 spawnBreak 改良為光條＋不規則碎片（參考第 3 卡 boom）；呼叫點同擊破流程唔變
4. **charge（集氣炮發射）** — useCharged 發射時錐形大彈＋槍口對位（參考第 9 卡 charge；遊戲格仔幾何縮放，實裝者先量格仔實際 px）
5. **chargeup（集氣儲氣過程）** — 現有 chargeStart/CHARGE_MS 機制上加視覺：按住集氣期間圓形粒子徑向收集入玩家格中心；**儲滿（ready）後停喺儲滿態保持，等玩家發射先清**（真遊戲唔自動循環、唔改計時/輸入邏輯，只加視覺層）
6. **heal（回血）** — 玩家 hp 增加時（hpDiff>0 嗰個 render/更新點）加粒子上升＋光環（參考第 13 卡 heal）

## 限制
- 補丁式修改：搵段換段，**每批 1-2 個效果／section（section = 一個 function 或一個明確註解分隔區塊）**，禁全檔重寫；game.js 現況 3757 行（行號僅供定位參考，以內容 grep 為準）
- 編碼：**跟各檔現狀**（每檔原本係 LF 就保持 LF、原本 CRLF 就 CRLF、有 BOM 就保留）；改完逐檔驗證冇混入反向行尾
- 只准改 prototype/src/ 內檔（game.js、style.css、index.*.html、manifest.json 如需）；CSS 加喺 style.css
- 改完必跑 `python prototype/build.py`（三方 sha：build/index.html vs prototype/index.html vs server root http://localhost:8000/ 對應檔）
- **不准改 prototype/fx-gallery.html**（已驗收參考）
- 不准動遊戲邏輯：傷害數值、判定、存檔、輸入處理、charge 計時（CHARGE_MS/chargeStart 只可讀唔可改）
- 樣板座標系 ≠ 遊戲座標系：所有粒子對位先量遊戲格仔實際 px 再縮放，六個效果用同一縮放基準

## 唔做咩
- 唔做斬擊(8)、投擲(11)、地形(12)、護罩(14)、閃白(4)、傷害數字(5)、震動(6)、暗角(7)（用戶冇揀；卡編號 = order 陣列位置：smooth1/spark2/boom3/flash4/dmgnum5/shake6/vig7/slash8/charge9/chargeup10/throw11/terrain12/heal13/shield14）
- 唔改遊戲規則/數值/存檔
- 唔做新聲音配方：現有 sfx 只有 boom/hit/phit/shield，集氣/回血**唔加新音**（沿用現有或唔出聲）

## 成功點驗（可量度）
1. `python prototype/build.py` → 三方 sha 一致、gate=OK
2. 抽 build/index.html 嘅 `<script>` → `node --check` rc=0
3. 安全網：`node ego/_fix2_ckpt/chk-btn.mjs`、`node ego/_fix2_ckpt/chk-home.mjs` 通過（如指令有出入以 ego/ 目錄實際 .mjs 為準）＋ run4 仗數測試（ego/ 下 run4 相關 script，實裝者先搵出實際入口）全綠
4. 平滑可驗：cellXY 輸出含小數（grep 證明唔再 Math.round 到整數格）；狀態層 player.c 賦值行 grep 無改動 diff
5. 火花/爆炸：spawnBreak/spark 有粒子數＋回收上限（參考 BRK_MAX=40 模式，每效果各自上限常數，超限 drop 最舊）
6. 集氣：按住集氣鍵期間見粒子收集；儲滿後 gauge 保持 100%＋儲滿視覺保持（直到發射）；發射後視覺清空、再集過
7. 回血：hp 增加嗰幀見到上升粒子＋光環
8. 重播/長玩 60s 粒子唔累積（有上限＋retire 回收）

## 驗收方式
- 實裝者交 diff 摘要＋每項驗收嘅 grep/cmd 證據
- 交貨後由獨立挑刺子 AI 審 diff（我方不自審）
