# P4 世界地圖＋事件＋獎勵 — brief v2（2026-12-04，金魚 15 缺口全修）

【檔案】C:\Users\kwoky\Temp\rockman45\prototype\index.html（1424 行、vanilla JS、IIFE "use strict"、CRLF）

【藍圖依據】L27：「P4 世界地圖＋事件＋獎勵——探險循環（行路→事件→解決→獎勵入存檔）」。P5 先接 LLM，P4 用預製池。

【金魚 15 缺口 → 本版修法】
1. **start 唔對 id**：defaultSave `map.current:"start"` 保留——但加 `mapValidCurrent()`：`cur==="done" || MAP_NODES.some(n=>n.id===cur)`，唔 valid 且唔係 "done" → 設返 "n1"（render/restart 開頭都 call）。
2. **冇持久 HP**：defaultSave `progress` 加 `hp: PLAYER_MAX`（新欄、mergeSave 自動補、v 不變——同 opponents 先例）。restart 開局 `player.hp = clamp(s.progress.hp, 1, PLAYER_MAX)`。事件 hp eff 寫 `progress.hp`。rest 節點 heal = `progress.hp = PLAYER_MAX`。**戰鬥結束（endGame）唔寫 hp**——prototype 規則：每場戰滿血出發、事件先扣（寫明喺 help）。
3. **battle/boss 勝利回寫 map**：endGame win 分支（L572-579 區）加 `advanceMapAfterWin()`：若 `mapValidCurrent()` 且 current 節點 type∈{battle,boss} 且 cleared 未含 → push＋current=next（n6→"done"）＋saveGame。**放行：endGame 只准加呢個 call＋緊鄰幾行，其他唔郁。**
4. **boss 直接 setOpp 被解鎖校驗打回**：改設計——**battle/boss 節點前進一律開 #oppview**（唔直接 setOpp；玩家自己揀邊個對手——贏咗照 advanceMapAfterWin 推進）。成功點驗 6 改：n6 前進 → oppview 開（唔係直接 shadow 戰）。
5. **兩個 z100 modal 疊住**：battle/boss 前進 = **先閂 mapview**（remove .open、mapOpen=false）**再 openOpp**。加旗標 `var mapFromOpp = false;`——由地圖入 oppview 時設 true；`ov-back` handler：`mapFromOpp` → 開返地圖（openMap）唔 resumeBattle；否則照 closeOpp 分岔。
6. **地圖唔 pause**：`openMap()` = `clearTimers()`（同 openOpp）；`closeMap()` 分岔：gameOver → restart()、否則 → resumeBattle()（startTimers 已抽共用）。**keydown guard L867 加 `|| mapOpen`；frame L787 加 `&& !mapOpen`；restart L801 加 `mapOpen=false`＋remove mapview .open。**
7. **HUD**：掛 `.status` 區內（L186-200，唔係 L180）加 `<span id="hud-zenny">`／`<span id="hud-shards">`。抽 `updateHud()`：restart 尾 call＋每次 economy 寫檔後 call（事件完成即時刷新）。
8. **rewards 層**：寫 `s.progress.rewards`（唔係 top-level）。rewards 上限 50：push 後 `while (arr.length > 50) arr.shift();`（while 唔係 if）。
9. **eff guard**：所有 `eff.z||0`、`eff.s||0`、`eff.hp||0`；zenny/shards 下限 0（`Math.max(0, v+eff)`）；hp 上限 PLAYER_MAX（`Math.min(PLAYER_MAX, ...)`）；z+s+hp 三欄喺**一次** loadGame→改→saveGame 寫（唔分三次）。
10. **n6 完成**：current="done"（有效終態，唔 fallback）。"done" 狀態：地圖顯示「🏁 地圖完成！可重挑對手」、冇前進掣。
11. **重入/reroll**：前進掣 handler 開頭 `if (this.disabled) return;`（結果未解決前 disabled）；抽出嘅事件存 `pendingEvent` 變量（解決後清）——close/reopen 唔重抽（同節點保持同一事件直到揀咗）；雙擊冇雙 push。
12. **__t 新鉤**（L1405 forceFire 後加）：`mapCurrent()` 回傳 `{current, cleared, zenny, shards, rewardsLen}`；`setMap(id)`（load→改 current＋校驗→save→restart）；`grantEco(z,s)`（測試塞錢：load→clamp 加→save→updateHud）；`setEvent(id)`（指定 pendingEvent 喺下一次前進用——驗收指定事件）。
13. **map 校驗**：同 #1（render/restart 開頭 mapValidCurrent fallback）；cleared 含未知 id → render 時忽略（唔炸）。
14. **restart 清 mapview**：見 #6（restart 尾一齊清）。
15. **行號修正**：frame 守衛真位 L787（`if (!deckOpen && !oppOpen && !mapOpen) stepProjs(dt)`）；keydown guard 真位 L867-877。

【設計（其餘照 v1）】
- **MAP_NODES** 只讀 6 節點：n1 港灣碼頭(event)、n2 廢工場(event)、n3 中央高架(rest)、n4 地下通道(event)、n5 數據塔(battle)、n6 終點站(boss)。
- **EVENTS** 只讀 6 個：`{id,text,choices:[{label,eff:{z?,s?,hp?},result}]}`（eff 全 optional，guard #9）。抽法 `EVENTS[Math.floor(Math.random()*EVENTS.length)]`（唔避免重複——prototype）。
- **#mapview** modal（fixed z100、.open 慣例，掛 oppview 後 L238 與 script L240 之間）：節點清單（current 高亮＋前進、cleared ✓、鎖 🔒）＋事件卡區＋`#map-msg`（錯誤紅字，慣例 #ov-msg）＋「返回」（closeMap 分岔）。
- **touchbar 第 6 粒「地圖」**（mkBtn append；6 粒 flex:1）。
- **前進行為**：event → 抽事件顯示卡；rest → 即 heal＋cleared＋next＋提示；battle/boss → #5 開 oppview。
- **事件解決**：揀 choice → 一次 saveGame（eff＋rewards.push＋cleared.push＋current=next 全套）→ updateHud → 顯示 result 句＋「✓」→ 可返回。
- **help 文案**：加一行「🗺️ 地圖：前進探險，事件選擇得獎勵；每場戰滿血出發，事件會扣血」。

【唔准改】對戰核心（frame 主邏輯、stepProjs、fireSelected、renderHand、buildDeck）、#deckview/#oppview 行為（除 ov-back 加 mapFromOpp 分岔）、log 事件既有欄、存檔既有 key 語意（map/economy/rewards/hp 係現有或新補欄）、SAVE_V、OPPONENTS/MAP_NODES/EVENTS 只讀、L439 p-hp-fill。**endGame 只准加 #3 指定 call。**

【成功點驗】（真 browser；靠 __t 新鉤確定性執行）
1. 清檔開局：地圖頁 6 節點、n1 current（start→n1 fallback 生效）、其餘鎖
2. n1 前進 → 事件卡（文案＋≥2 選擇）→ 用 setEvent 指定事件揀一項 → 結果句、n1 cleared、HUD zenny/shards 即時變（唔 reload）
3. eff 負 hp → progress.hp 跌（reload 後 restart 開局帶傷）；grantEco(-9999,0) → zenny=0（下限）
4. n3 rest → 直接 cleared＋提示＋前進 n4（冇事件卡）
5. n5 battle → 先閂地圖再開 oppview（唔疊層）→ ov-back 返地圖（mapFromOpp）→ 再前進上場對戰起、keydown/R 正常、冇洩漏
6. n6 前進 → oppview 開（唔直接 shadow 戰）
7. 打贏 n5 對手（killEnemy→win）→ reload → map.current 已推進（advanceMapAfterWin 生效）
8. 連續推進 n1→n2 後 reload：map/economy/rewards 全持久；rewards 寫 progress.rewards
9. rewards 上限：grantEco 之外用鉤塞 55 條（或迴圈 push）→ length=50（while 生效）
10. n6 全清後 current="done"、顯示完成、reload 不回落 start、唔重刷獎勵
11. 重入：事件卡開住再開地圖（close/reopen）→ 同一事件唔 reroll；雙擊前進冇雙 push
12. 回歸：round-06 13 項重跑全 PASS（P3 功能不受影響）
13. 零 console error（__errs=0、setInterval 內）
