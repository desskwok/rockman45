# Brief — 修 15_star_meteor 隕石 0 傷（批 D）

1. 目標：round-10 `15_star_meteor` 要求 `st2.d >= 30`（命中減 30 HP），實測間歇 d=0 → 修到「預警後必中」。
2. 根因（已實測）：index.html L1710-1718 隕石落點係「預警當刻玩家位置」，delay 1000ms；玩家由 playerAI 每 500ms 自動移（同 row 必行，L1996-2004），1 秒內可移 2 格 → impact 時 `d > 1.25` → 唔扣血。
3. 輔證：預警只係浮字 `fx("⚠ 隕石")`（L1713），**冇地面標記**；玩家亦無法控制移動（源頭 0 個方向鍵 handler）→ 玩家根本冇得避、亦預判唔到，0 傷純粹係白做。
4. 改法：impact 分支將落點改為 impact 當刻玩家位置（`s.meteor.c = player.c; s.meteor.r = player.r;`），boom 同傷害同步落玩家當刻格 → 必中 30。
5. 唔做咩：唔改傷害數值(30)、唔改預警時間(1000ms)、唔加地面標記 UI、唔改 hammer/種子等其他 skillFx、唔改測試斷言（round-10 係 spec）。
6. 限制：BOM + CRLF 必須保留；只動一個 section（L1710-1718）；補丁式唔全檔重寫。
7. 備份：index.html.bak-corner（今日 19:39，同現行檔一致）已存在。
8. 成功點驗：① 新增重現測試 `_chk_meteor.mjs`（複製 step15 序列 ×10 次，全綠）② round-10 21/21 ③ 四重安全網全綠（run4 / chk-home / chk-btn / visual-check）。
9. 風險：meteor 變成必中（每 6s 30 傷）——balance 變動，主人已批准「修」；若嫌太強可後加地面標記+可避，屬新功能唔係本次範圍。
10. 交貨：diff 派獨立挑刺子 AI 覆核（逐項「邊一行+乜情況出事+點重現」）。
